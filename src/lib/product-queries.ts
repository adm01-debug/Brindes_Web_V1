/**
 * Regra ÚNICA do cartão de produto público.
 *
 * O `select` do cartão e o filtro de publicação (ativo, não apagado, aprovado,
 * empresa aprovada) estavam copiados em 10 consultas. Bastava uma tela
 * esquecer uma das quatro condições para vazar produto pendente ou esconder
 * produto publicado. Aqui ficam as duas peças:
 *
 * - `PRODUCT_CARD_FIELDS`: as colunas que o `ProductCard` lê, mais as faixas de
 *   preço, o embed da empresa (`!inner`) e as imagens.
 * - `aplicarFiltroPublico(query, prefixo?)`: as quatro condições de
 *   publicação. Com `prefixo`, o filtro é aplicado no recurso embutido
 *   (`product.is_active`, `product.company.status`, ...).
 *
 * Os filtros vão no servidor de propósito: em consulta paginada, filtrar só
 * depois de baixar faria `count` e páginas não baterem com o exibido.
 */

export const PRODUCT_CARD_FIELDS = `
  id, name, price, price_on_request, short_description,
  promo_price, is_clearance, is_unusual, video_url,
  price_tiers:product_price_tiers(min_qty, max_qty, unit_price),
  company:companies!inner(id, slug, name, status, plan, featured_until),
  images:product_images(url, alt_text, sort_order)
`;

/** Só as faixas de preço — para quem já seleciona o produto por outro caminho. */
export const PRODUCT_PRICE_TIERS_FIELDS =
  "price_tiers:product_price_tiers(min_qty, max_qty, unit_price)";

/**
 * O mínimo que um builder do PostgREST precisa expor para receber o filtro.
 * As assinaturas são largas de propósito (`any`): tipar por elas não perde o
 * builder real — `aplicarFiltroPublico` devolve o MESMO tipo `Q` que recebeu,
 * de modo que `data`, `error` e `count` continuam disponíveis em quem chamou.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- assinatura estrutural de um builder de terceiro */
type FiltravelQuery = {
  eq: (coluna: any, valor: any) => any;
  is: (coluna: any, valor: any) => any;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Aplica as quatro condições de publicação e devolve o mesmo builder. */
export function aplicarFiltroPublico<Q extends FiltravelQuery>(query: Q, prefixo = ""): Q {
  const campo = (nome: string) => (prefixo ? `${prefixo}${nome}` : nome);
  const filtrado: FiltravelQuery = query
    .eq(campo("is_active"), true)
    .is(campo("deleted_at"), null)
    .eq(campo("moderation_status"), "approved")
    .eq(campo("company.status"), "approved");
  return filtrado as Q;
}

/**
 * Mesmas quatro condições do filtro, para quem já recebeu o produto embutido
 * numa linha (itens de kit, datas comemorativas) e precisa decidir se ele
 * aparece ou não. Rede de segurança: se o PostgREST ignorar um filtro
 * embutido, a linha ainda não vaza para a vitrine.
 */
export function podeAparecerPublico(produto: {
  is_active?: boolean | null;
  deleted_at?: string | null;
  moderation_status?: string | null;
  company?: { status?: string | null } | null;
}): boolean {
  return (
    produto.is_active === true &&
    !produto.deleted_at &&
    produto.moderation_status === "approved" &&
    produto.company?.status === "approved"
  );
}
