import { createServerFn } from "@tanstack/react-start";
import { z } from "@/lib/zod";
import { supabase } from "@/integrations/supabase/client";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { embedText, productEmbeddingContent } from "@/lib/embeddings";

const SearchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  limit: z.number().int().min(1).max(50).optional().default(10),
});

const ReindexSchema = z.object({
  productIds: z.array(z.string().uuid()).max(500).optional(),
});

export type SemanticSearchResult = {
  id: string;
  name: string;
  slug: string | null;
  shortDescription: string | null;
  image: string | null;
  price: number | null;
  priceOnRequest: boolean;
  companySlug: string;
  companyName: string;
};

/**
 * Busca semântica de produtos.
 *
 * Antes este arquivo se chamava "semantic" e chamava a RPC **textual**
 * `search_products` — a mesma de `/buscar`. O vetor nunca era usado, porque
 * `product_embeddings` nunca era preenchida. Agora o texto da consulta é
 * convertido em vetor (`embedText`) e resolvido por `match_products` (cosseno
 * sobre o índice HNSW); os IDs voltam e são hidratados com a MESMA RPC
 * `search_products`, já usada pela busca pública. Isso é de propósito: os
 * invariantes de visibilidade (produto ativo e aprovado, empresa aprovada) e a
 * imagem primária em um round-trip continuam valendo, e nenhuma query montada
 * à mão pode furar o RLS.
 */
export const semanticSearchProducts = createServerFn({ method: "GET" })
  .validator((data) => SearchSchema.parse(data))
  .handler(async ({ data }): Promise<SemanticSearchResult[]> => {
    const { data: matches, error: matchError } = await supabase.rpc("match_products", {
      query_embedding: embedText(data.query) as unknown as string,
      match_threshold: 0.01,
      match_count: data.limit,
    });

    if (matchError) {
      console.error("[SemanticSearch] Falha na RPC match_products:", matchError.message);
      throw new Error("Falha na busca semântica");
    }

    const productIds = (matches ?? []).map((m) => m.product_id);
    if (productIds.length === 0) return [];

    /*
     * Hidrata com a RPC pública: garante os mesmos filtros de visibilidade
     * (produto aprovado, empresa aprovada) que a busca textual aplica — nenhum
     * vetor pode expor produto que a `/buscar` esconderia.
     *
     * O recorte vai NA RPC, por `_ids`. Antes esta chamada pedia a página 1 e
     * cruzava o resultado com os ids depois — e a RPC limita `_page_size` a 60,
     * então só eram encontrados os ids que por acaso estivessem entre os 60
     * primeiros produtos do catálogo inteiro. Com 12 produtos na base isso
     * passava despercebido; a partir do 61º a busca semântica passaria a
     * devolver menos resultados do que encontrou, e depois nenhum, sem erro.
     */
    const { data: rows, error } = await supabase.rpc("search_products", {
      _q: undefined as unknown as string,
      _sort: "relevance",
      _page: 1,
      _page_size: Math.min(Math.max(productIds.length, 1), 60),
      _ids: productIds,
    });

    if (error) {
      console.error("[SemanticSearch] Falha na RPC search_products:", error.message);
      throw new Error("Falha na busca semântica");
    }

    const wanted = new Set(productIds);
    const byId = new Map((rows ?? []).filter((r) => wanted.has(r.id)).map((r) => [r.id, r]));

    // Preserva a ordem de similaridade devolvida pelo vetor.
    return productIds
      .map((id) => byId.get(id))
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug ?? null,
        shortDescription: item.short_description ?? null,
        image: item.primary_image_url ?? null,
        price: item.promo_price ?? item.price ?? null,
        priceOnRequest: Boolean(item.price_on_request),
        companySlug: item.company_slug,
        companyName: item.company_name,
      }));
  });

export type ReindexResult = {
  indexed: number;
  skipped: number;
  failed: number;
};

/**
 * (Re)gera os embeddings. Sem isto a tabela fica vazia e a busca vetorial não
 * devolve nada — foi exatamente o que aconteceu com a feature original.
 *
 * Incremental por padrão: só reprocessa produto cujo texto mudou (comparado com
 * o `content` gravado). `productIds` limita a um lote, útil para um produto
 * recém-editado.
 *
 * Escrever em `product_embeddings` não é para `anon`: a RLS só libera SELECT, e
 * o cliente desta função é o anônimo do bundle. Por isso roda com o cliente
 * service_role, e o gate de acesso é `requireSupabaseAuth` + checagem de
 * `admin` — o mesmo par que o endpoint de cron
 * (`/api/public/hooks/embeddings`) troca por um segredo.
 */
export const reindexProductEmbeddings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => ReindexSchema.parse(data ?? {}))
  .handler(async ({ data, context }): Promise<ReindexResult> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso negado");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let query = supabaseAdmin
      .from("products")
      .select("id, name, short_description, description, material, categories(name)")
      .is("deleted_at", null);

    if (data.productIds?.length) query = query.in("id", data.productIds);

    const { data: products, error } = await query;
    if (error) throw new Error(`Falha ao listar produtos: ${error.message}`);

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("product_embeddings")
      .select("product_id, content");
    // Sem esta checagem, uma falha de leitura virava mapa vazio: todo produto
    // parecia desatualizado, era reindexado do zero e o custo/tempo estourava
    // sem nenhum sinal de que a causa era a leitura.
    if (existingError)
      throw new Error(`Falha ao ler embeddings existentes: ${existingError.message}`);

    const contentByProduct = new Map((existing ?? []).map((e) => [e.product_id, e.content]));

    const rows: Array<{
      product_id: string;
      content: string;
      embedding: string;
    }> = [];
    let skipped = 0;

    for (const product of products ?? []) {
      const category = product.categories as unknown as { name: string } | null;
      const content = productEmbeddingContent({
        name: product.name,
        short_description: product.short_description,
        description: product.description,
        material: product.material,
        category_name: category?.name ?? null,
      });

      if (contentByProduct.get(product.id) === content) {
        skipped += 1;
        continue;
      }

      rows.push({
        product_id: product.id,
        content,
        embedding: JSON.stringify(embedText(content)),
      });
    }

    if (rows.length === 0) return { indexed: 0, skipped, failed: 0 };

    const { error: upsertError } = await supabaseAdmin
      .from("product_embeddings")
      .upsert(rows, { onConflict: "product_id" });

    if (upsertError) throw new Error(`Falha ao gravar embeddings: ${upsertError.message}`);

    return { indexed: rows.length, skipped, failed: 0 };
  });
