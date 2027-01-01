/**
 * Regras puras do formulário de produto (E157).
 *
 * O submit de `src/components/product-form.tsx` tinha complexidade 66: montava
 * o payload, validava preço, faixas, variações e facetas e ainda decidia a
 * mensagem de cada erro no mesmo bloco. Aqui a mesma regra fica isolada e
 * testável, com os textos AO VENDEDOR idênticos aos de antes.
 *
 * Nada aqui fala com o banco: as funções recebem o que a tela tem e devolvem
 * o payload ou o primeiro erro, na ordem em que a tela sempre reclamou.
 */
import { productSchema, priceTierSchema, type ProductInput } from "./schemas";
import { precoDoCampo, precoParaCampo } from "./preco";
import { validateTiers, type PriceTier } from "./price-tiers";
import { validateVariants, type ProductVariant } from "./product-variants";
import { facetSelectionSchema, dedupeFacetIds } from "./facets";

/** Valores dos campos de texto/booleanos do formulário, como o react-hook-form entrega. */
export type ProdutoFormValues = {
  name: string;
  sku: string;
  category_id: string | null;
  short_description: string;
  description: string;
  price: string;
  price_on_request: boolean;
  material: string;
  dimensions: string;
  colors: string;
  min_order_quantity: string;
  production_time_days: string;
  customization_options: string;
  is_active: boolean;
  promo_price: string;
  is_clearance: boolean;
  is_unusual: boolean;
  video_url: string;
};

export type ResultadoDoProduto =
  | { ok: true; payload: ProductInput }
  | {
      ok: false;
      mensagem: string;
      /** Campo do formulário que originou o erro, quando há um só. */
      campo?: keyof ProdutoFormValues;
      /** Issues do zod, espalhadas para os campos na tela. */
      issues?: { path: PropertyKey[]; message: string }[];
    };

/**
 * Monta o payload do produto a partir dos campos, aplicando as duas regras de
 * preço do formulário: "sob consulta" não grava preço nenhum, e texto ambíguo
 * vira NaN para ser recusado em vez de virar preço inventado.
 */
function lerPrecos(
  values: ProdutoFormValues,
):
  | { ok: true; priceNum: number | null; promoNum: number | null }
  | { ok: false; mensagem: string; campo: "price" | "promo_price" } {
  const priceNum = values.price_on_request ? null : precoDoCampo(values.price);
  if (priceNum !== null && (Number.isNaN(priceNum) || priceNum < 0)) {
    return { ok: false, mensagem: "Preço inválido", campo: "price" };
  }

  const promoNum = values.price_on_request ? null : precoDoCampo(values.promo_price);
  if (promoNum !== null && (Number.isNaN(promoNum) || promoNum < 0)) {
    return { ok: false, mensagem: "Preço promocional inválido", campo: "promo_price" };
  }

  return { ok: true, priceNum, promoNum };
}

function textoOuNulo(valor: string): string | null {
  return valor.trim() || null;
}

function corParaLista(valor: string): string[] | null {
  if (!valor.trim()) return null;
  return valor
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
}

function inteiroOuNulo(valor: string): number | null {
  return valor ? Number(valor) : null;
}

/** Monta o payload do produto a partir dos campos, validando preço e schema. */
export function montarPayload(values: ProdutoFormValues): ResultadoDoProduto {
  const precos = lerPrecos(values);
  if (!precos.ok) return precos;

  const parsed = productSchema.safeParse({
    name: values.name,
    sku: textoOuNulo(values.sku),
    category_id: values.category_id || null,
    short_description: textoOuNulo(values.short_description),
    description: textoOuNulo(values.description),
    price: precos.priceNum,
    price_on_request: values.price_on_request,
    material: textoOuNulo(values.material),
    dimensions: textoOuNulo(values.dimensions),
    colors: corParaLista(values.colors),
    min_order_quantity: inteiroOuNulo(values.min_order_quantity),
    production_time_days: inteiroOuNulo(values.production_time_days),
    customization_options: textoOuNulo(values.customization_options),
    is_active: values.is_active,
    promo_price: precos.promoNum,
    is_clearance: values.is_clearance,
    is_unusual: values.is_unusual,
    video_url: textoOuNulo(values.video_url),
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      mensagem: first?.message ?? "Dados inválidos",
      issues: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })),
    };
  }

  return { ok: true, payload: parsed.data };
}

/**
 * Valida o conjunto que vai junto com o produto, na mesma ordem da tela:
 * faixas (cada linha e depois o conjunto), variações e facetas. Devolve a
 * primeira mensagem de erro, ou `null` quando está tudo certo.
 */
export function validarProduto({
  tiers,
  variants,
  facets,
}: {
  tiers: PriceTier[];
  variants: ProductVariant[];
  facets: string[];
}): { mensagem: string; campo?: string } | null {
  for (const tier of tiers) {
    const tierParsed = priceTierSchema.safeParse(tier);
    if (!tierParsed.success) {
      return { mensagem: tierParsed.error.issues[0]?.message ?? "Faixa de preço inválida." };
    }
  }
  const tiersError = tiers.length > 0 ? validateTiers(tiers) : null;
  if (tiersError) return { mensagem: tiersError };

  const variantsError = variants.length > 0 ? validateVariants(variants) : null;
  if (variantsError) return { mensagem: variantsError };

  const facetsParsed = facetSelectionSchema.safeParse(dedupeFacetIds(facets));
  if (!facetsParsed.success) {
    return { mensagem: facetsParsed.error.issues[0]?.message ?? "Facetas inválidas." };
  }

  return null;
}

/**
 * Defaults do formulário a partir do produto em edição (E158). Devolve só os
 * campos que o formulário edita; os demais ficam no estado do react-hook-form.
 */
export function toFormValues(initial?: Partial<ProductInput>): ProdutoFormValues {
  const texto = (valor: string | undefined | null) => valor ?? "";
  return {
    name: texto(initial?.name),
    sku: texto(initial?.sku),
    category_id: initial?.category_id ?? null,
    short_description: texto(initial?.short_description),
    description: texto(initial?.description),
    price: precoParaCampo(initial?.price),
    price_on_request: initial?.price_on_request ?? false,
    material: texto(initial?.material),
    dimensions: texto(initial?.dimensions),
    colors: initial?.colors?.join(", ") ?? "",
    min_order_quantity:
      initial?.min_order_quantity != null ? String(initial.min_order_quantity) : "",
    production_time_days:
      initial?.production_time_days != null ? String(initial.production_time_days) : "",
    customization_options: texto(initial?.customization_options),
    is_active: initial?.is_active ?? true,
    promo_price: precoParaCampo(initial?.promo_price),
    is_clearance: initial?.is_clearance ?? false,
    is_unusual: initial?.is_unusual ?? false,
    video_url: texto(initial?.video_url),
  };
}
