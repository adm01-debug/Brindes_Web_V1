/**
 * Montagem do patch de busca aplicado à URL (`/buscar`).
 *
 * A URL é a fonte de verdade dos filtros, e mudar um filtro tem de voltar para
 * a página 1 — senão o usuário filtra e cai numa página que já não existe no
 * novo resultado. Mas a paginação usa o MESMO caminho, e aí a regra se volta
 * contra ela.
 *
 * O bug corrigido aqui era exatamente esse: o código montava
 *
 *     applySearch({ [key]: value, page: 1 })
 *
 * e, quando `key` era `"page"`, a propriedade literal `page: 1` vinha DEPOIS no
 * objeto e sobrescrevia o valor pedido. Resultado: os botões Anterior/Próxima
 * trocavam a URL, a query refazia... e a busca nunca saía da página 1. Quem
 * usava o portal só conseguia ver os primeiros 24 produtos do catálogo.
 */

/** Chaves de filtro que, ao mudar, exigem voltar para a primeira página. */
export function searchPatch<K extends string, V>(key: K, value: V): Record<string, unknown> {
  // Mudar de página é navegação, não filtragem: não reseta a si mesma.
  if (key === "page") return { page: value };
  return { [key]: value, page: 1 };
}
