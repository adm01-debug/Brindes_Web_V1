import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Catálogo da página da empresa, PAGINADO.
 *
 * Antes a rota buscava todos os produtos publicados da empresa sem `limit`:
 * uma empresa com 300 itens entregava 300 produtos (com faixas de preço e
 * imagens embutidas) em cada visita, e o contador acima da grade mostrava
 * `products.length` — ou seja, o tamanho do que foi baixado, não o total.
 *
 * O molde é o de `facetProductsQO`: `count: "exact"` + `range`, com os filtros
 * de visibilidade no SERVIDOR para que contagem e páginas reflitam exatamente
 * o conjunto publicado.
 */
export const COMPANY_PAGE_SIZE = 24;

export type CompanyProduct = {
  id: string;
  name: string;
  price: number | null;
  price_on_request: boolean;
  short_description: string | null;
  promo_price: number | null;
  is_clearance: boolean;
  is_unusual: boolean;
  video_url: string | null;
  price_tiers: { min_qty: number; max_qty: number | null; unit_price: number }[] | null;
  company: {
    id: string;
    slug: string;
    name: string;
    status: string;
    plan: string | null;
    featured_until: string | null;
  } | null;
  images: { url: string; sort_order: number }[] | null;
};

export type CompanyProductsPage = {
  items: CompanyProduct[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export const companyProductsQO = (companyId: string, page = 1) =>
  queryOptions({
    queryKey: ["company-products", companyId, page],
    staleTime: 60_000,
    queryFn: async (): Promise<CompanyProductsPage> => {
      const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
      const from = (safePage - 1) * COMPANY_PAGE_SIZE;
      const to = from + COMPANY_PAGE_SIZE - 1;

      const { data, error, count } = await supabase
        .from("products")
        .select(
          `id, name, price, price_on_request, short_description,
           promo_price, is_clearance, is_unusual, video_url,
           price_tiers:product_price_tiers(min_qty, max_qty, unit_price),
           company:companies!inner(id, slug, name, status, plan, featured_until),
           images:product_images(url, alt_text, sort_order)`,
          { count: "exact" },
        )
        .eq("company_id", companyId)
        .eq("is_active", true)
        .eq("moderation_status", "approved")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .range(from, to);

      const pageCount = Math.max(1, Math.ceil((count ?? 0) / COMPANY_PAGE_SIZE));

      // PGRST103: página além do fim. Não é falha — a UI mostra "sem produtos
      // nesta página" e o link de voltar.
      if (error && error.code === "PGRST103") {
        return {
          items: [],
          total: count ?? 0,
          page: safePage,
          pageSize: COMPANY_PAGE_SIZE,
          pageCount,
        };
      }
      if (error) throw error;

      return {
        items: (data ?? []) as unknown as CompanyProduct[],
        total: count ?? 0,
        page: safePage,
        pageSize: COMPANY_PAGE_SIZE,
        pageCount,
      };
    },
  });
