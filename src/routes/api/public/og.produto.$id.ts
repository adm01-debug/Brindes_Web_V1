import { createFileRoute } from "@tanstack/react-router";
import { withRetry } from "@/lib/fetch-retry";
import { isUuid } from "@/lib/uuid";

// O fallback era um SVG, que Facebook, LinkedIn, WhatsApp e X recusam em
// `og:image`. Redirecionar para `/og-default.png` entrega PNG 1200x630 válido
// em vez de nada, e mantém a resposta cacheável.
function placeholderResponse(request: Request): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL("/og-default.png", request.url).toString(),
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function sha1Hex(bytes: Uint8Array): Promise<string> {
  const buf = bytes.slice().buffer as ArrayBuffer;
  const hash = await crypto.subtle.digest("SHA-1", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const Route = createFileRoute("/api/public/og/produto/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        // Sem UUID válido a consulta abaixo erra por 22P02 e ainda paga o
        // retry; o placeholder já é a resposta certa.
        if (!isUuid(params.id)) return placeholderResponse(request);
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          const img = await withRetry(
            async () => {
              const { data, error } = await supabaseAdmin
                .from("product_images")
                .select("url, product:products!inner(id, is_active, deleted_at, moderation_status)")
                .eq("product_id", params.id)
                // Ordenar em vez de exigir `is_primary = true`: cobre também
                // linha legada sem primária (anteriores à migration que passou
                // a garantir uma), e usa idx_product_images_primary_lookup.
                .order("is_primary", { ascending: false })
                .order("sort_order", { ascending: true })
                .limit(1)
                .maybeSingle();
              if (error) throw error;
              return data;
            },
            { retries: 1, timeoutMs: 3_000, totalBudgetMs: 6_000, label: "og.produto.select" },
          );

          const path = (img as { url?: string } | null)?.url ?? null;
          const prod = (
            img as {
              product?: {
                is_active: boolean;
                deleted_at: string | null;
                moderation_status: string;
              };
            } | null
          )?.product;

          // O fallback que existia aqui era código morto: buscava só `url`,
          // sem o embed de `products`, então `prod` continuava undefined e a
          // guarda abaixo caía no placeholder de qualquer forma. Com a consulta
          // já ordenada acima, ele também deixou de ser necessário.
          if (
            !path ||
            !prod ||
            !prod.is_active ||
            prod.deleted_at ||
            prod.moderation_status !== "approved"
          ) {
            return placeholderResponse(request);
          }

          const file = await withRetry(
            async () => {
              const { data, error } = await supabaseAdmin.storage
                .from("product-images")
                .download(path!);
              if (error || !data) throw error ?? new Error("no file");
              return data;
            },
            { retries: 2, timeoutMs: 4_000, totalBudgetMs: 9_000, label: "og.produto.download" },
          );

          const bytes = new Uint8Array(await file.arrayBuffer());
          const type = file.type || "image/jpeg";
          const etag = `"${await sha1Hex(bytes)}"`;
          const inm = request.headers.get("if-none-match");
          if (inm && inm === etag) {
            return new Response(null, {
              status: 304,
              headers: {
                ETag: etag,
                "Cache-Control":
                  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
                "X-Robots-Tag": "noindex",
              },
            });
          }
          return new Response(bytes, {
            status: 200,
            headers: {
              "Content-Type": type,
              "Cache-Control":
                "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
              "X-Content-Type-Options": "nosniff",
              "X-Robots-Tag": "noindex",
              ETag: etag,
            },
          });
        } catch {
          return placeholderResponse(request);
        }
      },
    },
  },
});
