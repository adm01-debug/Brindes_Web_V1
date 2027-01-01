import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FacetTerm } from "@/lib/facets";
import { PRODUCT_PRICE_TIERS_FIELDS, aplicarFiltroPublico } from "@/lib/product-queries";

export type FacetAxis = {
  id: string;
  slug: string;
  name: string;
  seo_title: string | null;
  seo_description: string | null;
};

export type FacetListedProduct = {
  id: string;
  name: string;
  price: number | null;
  price_on_request: boolean;
  short_description: string | null;
  promo_price: number | null;
  is_clearance: boolean | null;
  is_unusual: boolean | null;
  video_url: string | null;
  min_order_quantity: number | null;
  price_tiers: { min_qty: number; max_qty: number | null; unit_price: number }[] | null;
  company: {
    id: string;
    slug: string;
    name: string;
    plan?: string | null;
    featured_until?: string | null;
  } | null;
  images: { url: string; sort_order: number }[] | null;
};

/** Eixo + todos os seus termos ativos — alimenta as páginas de hub. */
export const facetAxisQO = (axisSlug: string) =>
  queryOptions({
    queryKey: ["facet-axis", axisSlug],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<{ axis: FacetAxis; terms: FacetTerm[] } | null> => {
      const { data: axis, error: axisError } = await supabase
        .from("facet_axes")
        .select("id, slug, name, seo_title, seo_description")
        .eq("slug", axisSlug)
        .eq("is_active", true)
        .maybeSingle();
      if (axisError) throw axisError;
      if (!axis) return null;

      const { data: terms, error: termsError } = await supabase
        .from("facet_terms")
        .select("id, slug, name, icon, cover_url, description, seo_title, seo_description")
        .eq("axis_id", axis.id)
        .eq("is_active", true)
        .order("sort_order")
        .order("name");
      if (termsError) throw termsError;

      return { axis: axis, terms: terms ?? [] };
    },
  });

/** Um termo específico dentro de um eixo — alimenta a rota de listagem. */
export const facetTermQO = (axisSlug: string, termSlug: string) =>
  queryOptions({
    queryKey: ["facet-term", axisSlug, termSlug],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<{ axis: FacetAxis; term: FacetTerm } | null> => {
      const { data: axis, error: axisError } = await supabase
        .from("facet_axes")
        .select("id, slug, name, seo_title, seo_description")
        .eq("slug", axisSlug)
        .eq("is_active", true)
        .maybeSingle();
      if (axisError) throw axisError;
      if (!axis) return null;

      const { data: term, error: termError } = await supabase
        .from("facet_terms")
        .select("id, slug, name, icon, cover_url, description, seo_title, seo_description")
        .eq("axis_id", axis.id)
        .eq("slug", termSlug)
        .eq("is_active", true)
        .maybeSingle();
      if (termError) throw termError;
      if (!term) return null;

      return { axis: axis, term: term };
    },
  });

/**
 * Produtos ligados a um termo. A política RLS de `product_facets` já esconde
 * ligações de produtos não publicados, mas os filtros são repetidos aqui para
 * que a query também funcione quando o leitor for o dono da empresa.
 */
export const FACET_PAGE_SIZE = 24;

export type FacetProductsPage = {
  items: FacetListedProduct[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export const facetProductsQO = (termId: string, page = 1) =>
  queryOptions({
    queryKey: ["facet-products", termId, page],
    // Catálogo público muda pouco: 5 min evita refetch a cada hover.
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<FacetProductsPage> => {
      const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
      const from = (safePage - 1) * FACET_PAGE_SIZE;
      const to = from + FACET_PAGE_SIZE - 1;

      // SSOT: mesma regra do cartão, num lugar só (E154/E155); conferida abaixo.
      const consulta = supabase
        .from("product_facets")
        .select(
          `product:products!inner(
            id, name, price, price_on_request, short_description,
            promo_price, is_clearance, is_unusual, video_url, min_order_quantity,
            is_active, deleted_at, moderation_status,
            ${PRODUCT_PRICE_TIERS_FIELDS},
            company:companies!inner(id, slug, name, status, plan, featured_until),
            images:product_images(url, alt_text, sort_order)
          )`,
          { count: "exact" },
        )
        .eq("term_id", termId)
        // Filtros de publicação aplicados ANTES de `.order`/`.range`, e no
        // recurso embutido (`product.`), para que `count` e `range` reflitam
        // exatamente o conjunto publicado (paginação correta).
        .eq("product.is_active", true)
        .is("product.deleted_at", null)
        .eq("product.moderation_status", "approved")
        .eq("product.company.status", "approved")
        // Ordem total: só pelo nome, produtos homônimos podiam trocar de
        // página entre uma consulta e outra (repetido numa, sumindo na outra).
        .order("name", { referencedTable: "product", ascending: true })
        .order("product_id", { referencedTable: "product_facets", ascending: true })
        .range(from, to);
      const { data, error, count } = await aplicarFiltroPublico(consulta, "product.");
      // PGRST103: página além do fim da lista. Não é falha — devolvemos uma
      // página vazia para que a UI mostre o estado "sem produtos nesta página".
      if (error && error.code === "PGRST103") {
        return {
          items: [],
          total: count ?? 0,
          page: safePage,
          pageSize: FACET_PAGE_SIZE,
          pageCount: Math.max(1, Math.ceil((count ?? 0) / FACET_PAGE_SIZE)),
        };
      }
      if (error) throw error;

      const items = (data ?? [])
        .map(
          (row) =>
            (row as { product: unknown }).product as
              | (FacetListedProduct & {
                  is_active: boolean;
                  deleted_at: string | null;
                  moderation_status: string;
                  company: (FacetListedProduct["company"] & { status: string }) | null;
                })
              | null,
        )
        // Rede de segurança: se o PostgREST ignorar algum filtro embutido,
        // o produto ainda assim não vaza para a vitrine.
        .filter(
          (p): p is NonNullable<typeof p> =>
            !!p &&
            p.is_active &&
            !p.deleted_at &&
            p.moderation_status === "approved" &&
            p.company?.status === "approved",
        ) as FacetListedProduct[];

      const total = count ?? items.length;
      return {
        items,
        total,
        page: safePage,
        pageSize: FACET_PAGE_SIZE,
        pageCount: Math.max(1, Math.ceil(total / FACET_PAGE_SIZE)),
      };
    },
  });

export type FacetTermCount = {
  term_id: string;
  term_slug: string;
  axis_slug: string;
  products_count: number;
};

/**
 * Contagem de produtos publicados por termo de faceta.
 * Alimenta os selos "N produtos" nos hubs e nos filtros da busca.
 */
export const facetCountsQO = (axisSlug?: string) =>
  queryOptions({
    queryKey: ["facet-term-counts", axisSlug ?? "all"],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Record<string, number>> => {
      const { data, error } = await supabase.rpc("facet_term_counts", {
        _axis_slug: axisSlug ?? undefined,
      });
      // Contadores são enfeite: falha não pode derrubar a página.
      if (error) return {};
      return Object.fromEntries(
        ((data ?? []) as FacetTermCount[]).map((r) => [r.term_slug, Number(r.products_count)]),
      );
    },
  });
