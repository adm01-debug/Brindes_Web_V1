/**
 * Regras de paginação dos índices alfabéticos (/brindes-a-z e /empresas-a-z).
 *
 * O PostgREST corta em 1.000 linhas por padrão; ler o índice inteiro com
 * `.limit(3000)` devolvia só as 1.000 primeiras, sem erro. Aqui fica o
 * intervalo de cada página e o cálculo da página válida, testável sem banco.
 */

import { SITE_URL } from "@/lib/site-url";

/** Tamanho de página (linhas) — o teto que a API devolve de uma vez. */
export const INDEX_PAGE_SIZE = 1000;

/** Normaliza `?page=` para inteiro >= 1 (valor inválido ou ausente vira 1). */
export function normalizarPagina(page: number | string | null | undefined): number {
  const n = typeof page === "string" ? Number(page) : page;
  if (!Number.isFinite(n) || (n as number) < 1) return 1;
  return Math.floor(n as number);
}

/** Intervalo inclusivo `[from, to]` passado a `.range()` para a página (1-based). */
export function indexPageRange(
  page: number,
  pageSize: number = INDEX_PAGE_SIZE,
  total?: number,
): {
  from: number;
  to: number;
} {
  const safePage = normalizarPagina(page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;
  // Quando o total é conhecido, a última página termina no último item
  // (1.500 itens => 1000-1499) em vez de pedir além do fim ao PostgREST;
  // página além do fim devolve intervalo vazio (from > to), nunca erro.
  if (typeof total !== "number") return { from, to };
  return { from, to: Math.min(to, total - 1) };
}

/** Total de páginas para `total` itens (0 itens => 1 página vazia, nunca 0). */
export function totalPages(total: number, pageSize: number = INDEX_PAGE_SIZE): number {
  if (!Number.isFinite(total) || total <= 0) return 1;
  return Math.ceil(total / pageSize);
}

/** Página além do fim devolve lista vazia (sem 500). */
export function paginaAlemDoFim(
  page: number,
  total: number,
  pageSize: number = INDEX_PAGE_SIZE,
): boolean {
  return normalizarPagina(page) > totalPages(total, pageSize);
}

/**
 * Cabeçalho (title/description/og/canonical/prev/next) de uma página do índice.
 * Página 1 não leva `?page=1`: uma URL só por conteúdo.
 */
export function indexPageHead(params: {
  /** Caminho da vitrine, sem query string. */
  path: string;
  baseTitle: string;
  description: string;
  /** Página pedida na URL (`?page=`). */
  requestedPage?: number;
  /** Página realmente carregada (pode diferir se o loader devolveu outra). */
  currentPage?: number;
  pageCount?: number;
}) {
  const base = `${SITE_URL}${params.path}`;
  const page = normalizarPagina(params.requestedPage ?? params.currentPage ?? 1);
  const pageCount = params.pageCount ?? 1;
  const url = page > 1 ? `${base}?page=${page}` : base;
  const title = page > 1 ? `${params.baseTitle} — Página ${page}` : params.baseTitle;
  return {
    meta: [
      { title },
      { name: "description", content: params.description },
      { property: "og:type", content: "website" },
      { property: "og:title", content: title },
      { property: "og:description", content: params.description },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: params.description },
    ],
    links: [
      { rel: "canonical", href: url },
      ...(page > 1 ? [{ rel: "prev", href: page === 2 ? base : `${base}?page=${page - 1}` }] : []),
      ...(page < pageCount ? [{ rel: "next", href: `${base}?page=${page + 1}` }] : []),
    ],
  };
}
