import { createFileRoute } from "@tanstack/react-router";
import { embedText, productEmbeddingContent } from "@/lib/embeddings";

/**
 * Reindexação dos embeddings do catálogo.
 *
 * A busca vetorial (`match_products`) só funciona sobre linhas de
 * `product_embeddings`. Sem alguém escrevendo ali, a tabela fica vazia e a
 * busca semântica devolve nada — foi o estado da feature original dentro deste
 * repositório. Este endpoint é o escritor: varre os produtos ativos, calcula o
 * texto indexado, compara com o `content` já gravado e regrava só o que mudou.
 *
 * Incremental de propósito: chamar em loop (cron) é barato, porque produto sem
 * alteração não é reprocessado.
 *
 * Proteção: exige `x-embeddings-secret` igual a `EMBEDDINGS_HOOK_SECRET`
 * (comparação em tempo constante). Sem o segredo configurado, o endpoint
 * responde 503 em vez de ficar aberto — escrever no banco de produção não pode
 * ser anônimo. Roda sob `/api/public/*`, que não passa pelo gate de auth do
 * site publicado.
 */
const CORS = {
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

function comparaSegredo(recebido: string, esperado: string): boolean {
  if (recebido.length !== esperado.length) return false;
  let diff = 0;
  for (let i = 0; i < esperado.length; i += 1) {
    diff |= recebido.charCodeAt(i) ^ esperado.charCodeAt(i);
  }
  return diff === 0;
}

/** Quantos produtos processar por chamada, para não estourar o tempo da função. */
const LOTE = 100;

export const Route = createFileRoute("/api/public/hooks/embeddings")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const esperado = process.env.EMBEDDINGS_HOOK_SECRET;
        if (!esperado) {
          return new Response(
            JSON.stringify({ error: "EMBEDDINGS_HOOK_SECRET não configurado" }),
            { status: 503, headers: { "Content-Type": "application/json", ...CORS } },
          );
        }

        const recebido = request.headers.get("x-embeddings-secret") ?? "";
        if (!comparaSegredo(recebido, esperado)) {
          return new Response(JSON.stringify({ error: "não autorizado" }), {
            status: 401,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        }

        // Escrita administrativa: o RLS público permite LER o catálogo, mas não
        // gravar em `product_embeddings`. O segredo acima é o gate de acesso; se
        // estiver errado, o handler já saiu com 401. Import dinâmico porque este
        // módulo é empacotado junto da rota (padrão de client.server.ts).
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: produtos, error: produtosError } = await supabaseAdmin
          .from("products")
          .select("id, name, short_description, description, material, categories(name)")
          .is("deleted_at", null)
          .order("updated_at", { ascending: false })
          .limit(LOTE);

        if (produtosError) {
          return new Response(JSON.stringify({ error: produtosError.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        }

        const ids = (produtos ?? []).map((p) => p.id);
        if (ids.length === 0) {
          return new Response(JSON.stringify({ indexed: 0, skipped: 0, total: 0 }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        }

        const { data: existentes } = await supabaseAdmin
          .from("product_embeddings")
          .select("product_id, content")
          .in("product_id", ids);

        const textoGravado = new Map((existentes ?? []).map((e) => [e.product_id, e.content]));

        const linhas: Array<{ product_id: string; content: string; embedding: string }> = [];
        let skipped = 0;

        for (const produto of produtos ?? []) {
          const categoria = produto.categories as unknown as { name: string } | null;
          const content = productEmbeddingContent({
            name: produto.name,
            short_description: produto.short_description,
            description: produto.description,
            material: produto.material,
            category_name: categoria?.name ?? null,
          });

          if (textoGravado.get(produto.id) === content) {
            skipped += 1;
            continue;
          }

          linhas.push({
            product_id: produto.id,
            content,
            embedding: JSON.stringify(embedText(content)),
          });
        }

        if (linhas.length > 0) {
          const { error: upsertError } = await supabaseAdmin
            .from("product_embeddings")
            .upsert(linhas, { onConflict: "product_id" });

          if (upsertError) {
            return new Response(JSON.stringify({ error: upsertError.message }), {
              status: 500,
              headers: { "Content-Type": "application/json", ...CORS },
            });
          }
        }

        return new Response(
          JSON.stringify({ indexed: linhas.length, skipped, total: produtos?.length ?? 0 }),
          { status: 200, headers: { "Content-Type": "application/json", ...CORS } },
        );
      },
    },
  },
});
