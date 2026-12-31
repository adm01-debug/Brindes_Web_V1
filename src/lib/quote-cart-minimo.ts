import type { QuoteCartItem } from "@/hooks/use-quote-cart";

export const PEDIDO_MINIMO_AJUDA =
  "Voc\u00ea pode enviar assim mesmo: a equipe confirma o pedido m\u00ednimo com o fornecedor.";

export type PedidoMinimoAbaixo = {
  /** Quantidade m\u00ednima que o fornecedor aceita para este produto. */
  minimo: number;
  /** Quantidade informada pelo comprador; `null` = ainda n\u00e3o definida. */
  quantidade: number | null;
};

type ItemComMinimo = Pick<QuoteCartItem, "quantity"> & { min_order_quantity?: number | null };

/**
 * Diz se o item est\u00e1 abaixo do pedido m\u00ednimo do fornecedor.
 * Sem m\u00ednimo cadastrado (nulo ou <= 1) nunca acusa; sem quantidade tamb\u00e9m
 * acusa, porque o pedido sairia sem a quantidade m\u00ednima que o vendedor exige.
 */
export function pedidoMinimoAbaixo(item: ItemComMinimo): PedidoMinimoAbaixo | null {
  const minimo = Number(item.min_order_quantity ?? 0);
  if (!Number.isFinite(minimo) || minimo <= 1) return null;
  const quantidade = item.quantity ?? null;
  if (quantidade !== null && quantidade >= minimo) return null;
  return { minimo, quantidade };
}
