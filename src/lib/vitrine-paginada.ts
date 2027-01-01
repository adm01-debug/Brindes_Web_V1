import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCT_CARD_FIELDS, aplicarFiltroPublico } from "@/lib/product-queries";

/**
 * Vitrines de página única (E168): `/ofertas`, `/inusitados` e
 * `/categoria/$slug`.
 *
 * As três cortavam a lista em 48 ou 96 itens com `.limit()`. Produto além do
 * corte existia, estava publicado e não aparecia em lugar nenhum — nem para o
 * visitante, nem para o buscador. Aqui ficam o tamanho de página e o preparo da
 * consulta paginada, no molde de `companyProductsQO`: `count: "exact"` +
 * `range` e desempate por `id`, para que a página 2 não repita nem pule item.
 */

/** Itens por página. 24 = 6 fileiras de 4 na grade grande. */
export const VITRINE_PAGE_SIZE = 24;

/** Intervalo inclusivo `[from, to]` de `.range()` para a página (1-based). */
export function vitrineRange(page: number, pageSize: number = VITRINE_PAGE_SIZE) {
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  const from = (safePage - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

/** Total de páginas: zero itens é uma página vazia, nunca zero páginas. */
export function vitrinePageCount(total: number, pageSize: number = VITRINE_PAGE_SIZE) {
  if (!Number.isFinite(total) || total <= 0) return 1;
  return Math.ceil(total / pageSize);
}

/** O mínimo de uma consulta do supabase-js que dá para ordenar, contar e paginar. */
type ConsultaPaginavel = {
  order: (
    coluna: string,
    opcoes?: { ascending?: boolean; nullsFirst?: boolean },
  ) => ConsultaPaginavel;
};

/**
 * Ordena (`created_at` desc + `id` desc), conta o total e recorta a página.
 * A ordem é total: só por data, produtos criados no mesmo instante trocavam de
 * página entre uma consulta e outra, repetindo item e sumindo com outro.
 */
export function ordenarVitrine<Q extends ConsultaPaginavel>(consulta: Q): ConsultaPaginavel {
  return consulta
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
}

/** Uma página de vitrine: itens, total publicado e quantas páginas existem. */
export type VitrinePage<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

/** Filtro da vitrine aplicado ANTES de contar e paginar. */
export type VitrineFiltro =
  | { tipo: "ou"; expr: string }
  | { tipo: "eq"; coluna: string; valor: unknown };

export function vitrineQO<T>(params: { chave: string; page?: number; filtro?: VitrineFiltro }) {
  const page =
    Number.isFinite(params.page) && (params.page ?? 0) > 0 ? Math.floor(params.page!) : 1;
  const filtro = params.filtro ?? null;
  return queryOptions({
    queryKey: ["showcase", params.chave, page],
    // Catálogo público muda pouco: 5 min evita refetch a cada hover.
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<VitrinePage<T>> => {
      const { from, to } = vitrineRange(page);
      const base = supabase.from("products").select(PRODUCT_CARD_FIELDS, { count: "exact" });
      const comFiltro =
        filtro === null
          ? base
          : filtro.tipo === "ou"
            ? base.or(filtro.expr)
            : base.eq(filtro.coluna, filtro.valor as never);
      const consulta = ordenarVitrine(comFiltro) as unknown as {
        range: (a: number, b: number) => typeof comFiltro;
      };
      const { data, error, count } = await aplicarFiltroPublico(consulta.range(from, to));
      const pageCount = vitrinePageCount(count ?? 0);
      // PGRST103: página além do fim. Não é falha — vira página vazia com o link de voltar.
      if (error && error.code === "PGRST103") {
        return { items: [], total: count ?? 0, page, pageSize: VITRINE_PAGE_SIZE, pageCount };
      }
      if (error) throw error;
      return {
        items: (data ?? []) as T[],
        total: count ?? 0,
        page,
        pageSize: VITRINE_PAGE_SIZE,
        pageCount,
      };
    },
  });
}
