/**
 * Variações de produto (`product_variants`).
 *
 * A tabela existe desde a primeira migration, com constraints, trigger de
 * sanitização, índice único por nome e policy `FOR ALL` para o dono da empresa.
 * A página pública do produto já renderiza o bloco "Variações disponíveis" e o
 * comparador tem a linha "Variantes". Faltava só a ponta do vendedor: não havia
 * nenhuma UI para cadastrar variação, então o bloco nunca aparecia e a coluna
 * `price_adjustment` nunca era escrita nem lida.
 *
 * As regras abaixo espelham o banco, para o vendedor receber a mensagem antes
 * da ida ao servidor:
 *   char_length(name) entre 1 e 100          (pv_name_length_chk)
 *   price_adjustment entre -1.000.000 e 1.000.000, ou nulo  (pv_price_range_chk)
 *   único por (product_id, lower(name))      (uq_product_variants_product_lname)
 *   sort_order >= 0                          (product_variants_sort_nonneg)
 */

import { parsePrecoBR } from "@/lib/preco";

export type ProductVariant = {
  id?: string;
  name: string;
  /** Acréscimo (ou desconto, se negativo) sobre o preço base. */
  price_adjustment: number | null;
  sort_order: number;
};

/** Linha em edição: strings, para não brigar com input parcialmente digitado. */
export type ProductVariantDraft = {
  key: string;
  id?: string;
  name: string;
  price_adjustment: string;
};

/** Teto de variações por produto. Não vem do banco; é limite de usabilidade. */
export const MAX_VARIANTS = 20;

export const PRICE_ADJUSTMENT_LIMIT = 1_000_000;

export function newVariantDraft(key: string): ProductVariantDraft {
  return { key, name: "", price_adjustment: "" };
}

/**
 * Converte os rascunhos em variações. Campo de preço vazio vira `null` (sem
 * ajuste) e NÃO zero — mas texto inválido vira NaN, para a validação recusar em
 * vez de gravar um número errado em silêncio.
 */
export function draftsToVariants(drafts: ProductVariantDraft[]): ProductVariant[] {
  return drafts
    .filter((d) => d.name.trim() !== "" || d.price_adjustment.trim() !== "")
    .map((d, i) => {
      return {
        ...(d.id ? { id: d.id } : {}),
        name: d.name.trim(),
        price_adjustment:
          d.price_adjustment.trim() === "" ? null : parsePrecoBR(d.price_adjustment),
        sort_order: i,
      };
    });
}

/** Primeira mensagem de erro, ou `null` se o conjunto é válido. */
export function validateVariants(variants: ProductVariant[]): string | null {
  if (variants.length > MAX_VARIANTS) {
    return `Máximo de ${MAX_VARIANTS} variações por produto.`;
  }

  const vistos = new Set<string>();
  for (const [i, v] of variants.entries()) {
    const posicao = `Variação ${i + 1}`;

    if (v.name.length === 0) return `${posicao}: informe o nome.`;
    if (v.name.length > 100) return `${posicao}: nome com mais de 100 caracteres.`;

    const chave = v.name.toLocaleLowerCase("pt-BR");
    if (vistos.has(chave)) return `Variação "${v.name}" repetida.`;
    vistos.add(chave);

    if (v.price_adjustment !== null) {
      if (!Number.isFinite(v.price_adjustment)) {
        return `${posicao}: ajuste de preço inválido.`;
      }
      if (Math.abs(v.price_adjustment) > PRICE_ADJUSTMENT_LIMIT) {
        return `${posicao}: ajuste de preço fora do limite.`;
      }
    }
  }
  return null;
}

/** Rótulo exibido ao comprador: "Azul" ou "Azul (+R$ 2,00)". */
export function variantLabel(name: string, priceAdjustment: number | null | undefined): string {
  const ajuste = priceAdjustment == null ? 0 : Number(priceAdjustment);
  if (!Number.isFinite(ajuste) || ajuste === 0) return name;
  const sinal = ajuste > 0 ? "+" : "−";
  const valor = Math.abs(ajuste).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  return `${name} (${sinal}${valor})`;
}
