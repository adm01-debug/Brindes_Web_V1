import { createFileRoute } from "@tanstack/react-router";
import { z } from "@/lib/zod";
import { withRetry } from "@/lib/fetch-retry";
import { getClientIp } from "@/lib/client-ip";
import { hashIp } from "@/lib/ip-hash";

/**
 * Registro de visualização de produto — a única porta de escrita.
 *
 * Antes o navegador inseria direto em `product_views` com a chave publicável.
 * O `anon` não tem `INSERT` nessa tabela (grant só para `authenticated`), então
 * o `.insert()` do browser falhava em todas as páginas e o erro era engolido
 * por um `.then(() => {}, () => {})`: o contador `products.views_count` ficou
 * congelado e a vitrine "mais vistos" ordenava por número inventado.
 *
 * Além de não gravar, o cliente não podia informar um identificador do
 * visitante confiável — e `product_views_dedupe` só descarta linha quando
 * `ip_hash` está preenchido. Sem ele a função era inerte e quem abrisse a
 * página dez vezes contava dez.
 *
 * Aqui o IP sai do request (headers escritos pelo proxy, nunca pelo cliente),
 * vira hash com salt e nunca é gravado em claro. O dedupe do banco passa a
 * valer: mesmo visitante, mesmo produto, dentro de 1 hora = uma visualização.
 */

const schema = z.object({
  product_id: z.string().uuid(),
});

const HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

// Uma página aberta em 20 abas pelo mesmo visitante é uma visualização; o
// balde por IP evita que a rota vire amplificador de escrita.
const RATE_MAX = 20;
const RATE_WINDOW_MS = 60_000;
const MAX_BUCKETS = 5_000;
const buckets = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const fresh = (buckets.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX) {
    buckets.set(key, fresh);
    return true;
  }
  fresh.push(now);
  buckets.set(key, fresh);
  if (buckets.size > MAX_BUCKETS) {
    const cutoff = now - RATE_WINDOW_MS;
    for (const [k, v] of buckets) {
      const kept = v.filter((t) => t > cutoff);
      if (kept.length === 0) buckets.delete(k);
      else buckets.set(k, kept);
      if (buckets.size <= MAX_BUCKETS) break;
    }
  }
  return false;
}

export const Route = createFileRoute("/api/public/hooks/product-view")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: HEADERS }),
      POST: async ({ request }) => {
        try {
          const ip = getClientIp(request);
          if (rateLimited(ip)) {
            return new Response(JSON.stringify({ error: "rate_limited" }), {
              status: 429,
              headers: { ...HEADERS, "Retry-After": "60" },
            });
          }

          const parsed = schema.safeParse(await request.json());
          if (!parsed.success) {
            return new Response(JSON.stringify({ error: "invalid" }), {
              status: 400,
              headers: HEADERS,
            });
          }

          const ipHash = await hashIp(ip);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await withRetry(
            async () => {
              const { error } = await supabaseAdmin
                .from("product_views")
                .insert({ product_id: parsed.data.product_id, ip_hash: ipHash });
              if (error) throw error;
            },
            { retries: 1, timeoutMs: 2_500, totalBudgetMs: 5_000, label: "product-view.insert" },
          );
          return new Response(null, { status: 204, headers: HEADERS });
        } catch (error: unknown) {
          // 204 mantém o beacon do navegador silencioso, mas o log é o que
          // transforma "contador parado" em problema visível.
          console.error("[product-view] falha ao registrar visualização:", error);
          return new Response(null, { status: 204, headers: HEADERS });
        }
      },
    },
  },
});
