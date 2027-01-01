import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCT_CARD_FIELDS, aplicarFiltroPublico } from "@/lib/product-queries";
import type { Product } from "@/components/product-card";
import { SITE_URL } from "@/lib/site-url";

/**
 * Vitrines paginadas (E168): `/ofertas`, `/inusitados` e `/categoria/$slug`.
 *
 * As três cortavam a lista em 48 ou 96 itens com `.limit()`. Produto além do
 * corte existia, estava publicado e não aparecia em lugar nenhum — nem para o
 * visitante, nem para o buscador. O molde é o de `companyProductsQO`:
 * `count: "exact"` + `range` e desempate por `id`, para que a página 2 não
 * repita nem pule item.
 */

/** Itens por página. 24 = 6 fileiras de 4 na grade. */
export const VITRINE_PAGE_SIZE = 24;

/** Página pedida na URL, saneada (1-based). */
export function paginaDaVitrine(page: number | undefined): number {
  return typeof page === "number" && Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
}

/** Intervalo inclusivo `[from, to]` de `.range()` para a página (1-based). */
export function vitrineRange(page: number, pageSize: number = VITRINE_PAGE_SIZE) {
  const from = (paginaDaVitrine(page) - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

/** Total de páginas: zero itens é uma página vazia, nunca zero páginas. */
export function vitrinePageCount(total: number, pageSize: number = VITRINE_PAGE_SIZE) {
  if (!Number.isFinite(total) || total <= 0) return 1;
  return Math.ceil(total / pageSize);
}

/** Filtro da vitrine aplicado ANTES de contar e paginar. */
export type VitrineFiltro =
  { tipo: "ou"; expr: string } | { tipo: "eq"; coluna: string; valor: unknown };

/** Uma página de vitrine: itens, total publicado e quantas páginas existem. */
export type VitrinePage = {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export const vitrineQO = (params: { chave: string; page?: number; filtro?: VitrineFiltro }) => {
  const page = paginaDaVitrine(params.page);
  const filtro = params.filtro ?? null;
  return queryOptions({
    queryKey: ["showcase", params.chave, page],
    // Catálogo público muda pouco: 5 min evita refetch a cada hover.
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<VitrinePage> => {
      const { from, to } = vitrineRange(page);
      const base = supabase.from("products").select(PRODUCT_CARD_FIELDS, { count: "exact" });
      const comFiltro =
        filtro === null
          ? base
          : filtro.tipo === "ou"
            ? base.or(filtro.expr)
            : base.eq(filtro.coluna as never, filtro.valor as never);
      // Ordem total: só por data, produtos criados no mesmo instante trocavam de
      // página entre consultas — repetindo um e sumindo com outro.
      const ordenada = comFiltro
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      const { data, error, count } = await aplicarFiltroPublico(ordenada.range(from, to));
      const pageCount = vitrinePageCount(count ?? 0);
      // PGRST103: página além do fim. Não é falha — vira página vazia com o
      // link de voltar; o total continua o real para o head sair certo.
      if (error && error.code === "PGRST103") {
        return { items: [], total: count ?? 0, page, pageSize: VITRINE_PAGE_SIZE, pageCount };
      }
      if (error) throw error;
      return {
        items: data ?? [],
        total: count ?? 0,
        page,
        pageSize: VITRINE_PAGE_SIZE,
        pageCount,
      };
    },
  });
};

/**
 * Endereços da vitrine por página: canonical na própria página e `prev`/`next`
 * só quando existem. Página 1 sem `?page=1` (um endereço por conteúdo). Página
 * além do fim aponta o canonical para a página 1 — é o que o buscador deve
 * guardar de uma URL vazia de paginação.
 */
export function vitrineLinks(params: {
  path: string;
  title: string;
  description: string;
  page?: number;
  pageCount?: number;
}) {
  const page = paginaDaVitrine(params.page);
  const pageCount = Math.max(1, params.pageCount ?? 1);
  const base = `${SITE_URL}${params.path}`;
  const canonical = page > pageCount ? base : page > 1 ? `${base}?page=${page}` : base;
  const links: { rel: string; href: string }[] = [{ rel: "canonical", href: canonical }];
  if (page > 1) links.push({ rel: "prev", href: page === 2 ? base : `${base}?page=${page - 1}` });
  if (page < pageCount) links.push({ rel: "next", href: `${base}?page=${page + 1}` });
  return {
    title: page > 1 ? `${params.title} — Página ${page}` : params.title,
    description: params.description,
    url: page > 1 ? `${base}?page=${page}` : base,
    links,
  };
}

/** `meta` completo (Open Graph e Twitter) para o head das vitrines paginadas. */
export function vitrinePageSeo(params: {
  path: string;
  title: string;
  description: string;
  page?: number;
  pageCount?: number;
}) {
  const { title, description, url, links } = vitrineLinks(params);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links,
  };
}
