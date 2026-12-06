import { queryOptions, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Consultas de `/buscar` em `queryOptions`, para que o loader da rota possa
 * pré-carregar o resultado no servidor.
 *
 * Antes disto a página era indexável (canonical, sem `noindex`) mas o HTML saía
 * com "Buscando…": nenhum buscador via os produtos. A consulta é parametrizada
 * pelos MESMOS filtros que a URL carrega; qualquer divergência entre as duas
 * listas faria o loader e o componente usarem chaves de cache diferentes, e o
 * React Query refaria a chamada no cliente — perdendo o ganho do SSR.
 */

export const SEARCH_PAGE_SIZE = 24;

export type SearchRpcRow = {
  id: string;
  name: string;
  slug: string | null;
  short_description: string | null;
  price: number | null;
  price_on_request: boolean;
  currency: string;
  views_count: number;
  created_at: string;
  company_id: string;
  company_slug: string;
  company_name: string;
  category_slug: string | null;
  category_name: string | null;
  primary_image_url: string | null;
  promo_price: number | null;
  is_clearance: boolean | null;
  is_unusual: boolean | null;
  video_url: string | null;
  total_count: number;
};

/** Filtros já normalizados (sem `undefined`) que entram na RPC e na queryKey. */
export type SearchParams = {
  q: string;
  categoria: string;
  ordenar: string;
  min: number;
  max: number;
  material: string;
  cor: string;
  moq: number;
  prazo: number;
  uf: string;
  video: boolean;
  facetas: string;
  page: number;
};

export const searchProductsQO = (params: SearchParams) =>
  queryOptions({
    queryKey: [
      "search-products-rpc",
      params.q,
      params.categoria,
      params.ordenar,
      params.min,
      params.max,
      params.material,
      params.cor,
      params.moq,
      params.prazo,
      params.uf,
      params.video,
      params.facetas,
      params.page,
    ],
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: async (): Promise<SearchRpcRow[]> => {
      // Mesma redução que a RPC espera: string vazia/zero vira `undefined` para
      // o parâmetro não ser aplicado como filtro.
      const { data, error } = await supabase.rpc("search_products", {
        _q: params.q || undefined,
        _category_slug: params.categoria || undefined,
        _price_min: params.min > 0 ? params.min : undefined,
        _price_max: params.max > 0 ? params.max : undefined,
        _sort: params.ordenar,
        _page: params.page,
        _page_size: SEARCH_PAGE_SIZE,
        _material: params.material || undefined,
        _color: params.cor || undefined,
        _max_moq: params.moq > 0 ? params.moq : undefined,
        _max_days: params.prazo > 0 ? params.prazo : undefined,
        _state: params.uf || undefined,
        _has_video: params.video ? true : undefined,
        _facets: params.facetas ? params.facetas.split(",").filter(Boolean) : undefined,
      });
      if (error) throw error;
      return (data ?? []) as SearchRpcRow[];
    },
  });

/** Sugestões mostradas quando a busca não devolve nenhum produto. */
export const searchEmptySuggestionsQO = (term: string) =>
  queryOptions({
    queryKey: ["search-empty-suggestions", term],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("suggest_search_terms", {
        _q: term.trim(),
        _limit: 6,
      });
      if (error) return [];
      return data ?? [];
    },
  });