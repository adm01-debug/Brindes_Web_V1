import { describe, expect, it } from "vitest";
import {
  MAX_VARIANTS,
  draftsToVariants,
  newVariantDraft,
  validateVariants,
  variantLabel,
  type ProductVariant,
} from "./product-variants";

const d = (name: string, price_adjustment = "", key = name) => ({ key, name, price_adjustment });

describe("draftsToVariants", () => {
  it("converte e numera a ordem pela posição", () => {
    expect(draftsToVariants([d("Azul", "2,50"), d("Vermelho")])).toEqual([
      { name: "Azul", price_adjustment: 2.5, sort_order: 0 },
      { name: "Vermelho", price_adjustment: null, sort_order: 1 },
    ]);
  });

  it("campo de preço vazio é 'sem ajuste', não zero", () => {
    expect(draftsToVariants([d("Padrão")])[0].price_adjustment).toBe(null);
  });

  it("aceita vírgula e ponto, e valor negativo (desconto)", () => {
    expect(draftsToVariants([d("A", "1,25")])[0].price_adjustment).toBe(1.25);
    expect(draftsToVariants([d("B", "1.25")])[0].price_adjustment).toBe(1.25);
    expect(draftsToVariants([d("C", "-3")])[0].price_adjustment).toBe(-3);
  });

  it("ajuste digitado no formato brasileiro: ponto é milhar, vírgula é decimal", () => {
    expect(draftsToVariants([d("A", "1.500")])[0].price_adjustment).toBe(1500);
    expect(draftsToVariants([d("B", "1.500,50")])[0].price_adjustment).toBe(1500.5);
  });

  it("preço com texto inválido vira NaN para a validação recusar", () => {
    const [v] = draftsToVariants([d("A", "abc")]);
    expect(Number.isNaN(v.price_adjustment)).toBe(true);
  });

  it("descarta linha totalmente vazia", () => {
    expect(draftsToVariants([d("", ""), d("  ", "  ")])).toEqual([]);
  });

  it("preserva o id ao editar", () => {
    const comId = {
      key: "k",
      id: "11111111-1111-1111-1111-111111111111",
      name: "Azul",
      price_adjustment: "",
    };
    expect(draftsToVariants([comId])[0].id).toBe("11111111-1111-1111-1111-111111111111");
  });

  it("newVariantDraft nasce vazio com a chave dada", () => {
    expect(newVariantDraft("abc")).toEqual({ key: "abc", name: "", price_adjustment: "" });
  });
});

describe("validateVariants", () => {
  const v = (
    name: string,
    price_adjustment: number | null = null,
    sort_order = 0,
  ): ProductVariant => ({
    name,
    price_adjustment,
    sort_order,
  });

  it("aceita conjunto válido", () => {
    expect(validateVariants([v("Azul", 2.5), v("Vermelho", null, 1)])).toBe(null);
  });

  it("exige nome", () => {
    expect(validateVariants([v("", 1)])).toMatch(/informe o nome/i);
  });

  it("recusa nome acima de 100 caracteres (igual ao CHECK do banco)", () => {
    expect(validateVariants([v("a".repeat(101))])).toMatch(/100 caracteres/);
    expect(validateVariants([v("a".repeat(100))])).toBe(null);
  });

  /** O banco tem UNIQUE (product_id, lower(name)). */
  it("recusa nome repetido ignorando caixa", () => {
    expect(validateVariants([v("Azul"), v("azul", null, 1)])).toMatch(/repetida/i);
    expect(validateVariants([v("Azul"), v("AZUL", null, 1)])).toMatch(/repetida/i);
  });

  it("recusa ajuste de preço fora do limite do banco", () => {
    expect(validateVariants([v("A", 1_000_001)])).toMatch(/fora do limite/i);
    expect(validateVariants([v("A", -1_000_001)])).toMatch(/fora do limite/i);
    expect(validateVariants([v("A", 1_000_000)])).toBe(null);
  });

  it("recusa ajuste não numérico", () => {
    expect(validateVariants([v("A", Number.NaN)])).toMatch(/inválido/i);
  });

  it("recusa mais variações que o teto", () => {
    const muitas = Array.from({ length: MAX_VARIANTS + 1 }, (_, i) => v(`V${i}`, null, i));
    expect(validateVariants(muitas)).toMatch(new RegExp(String(MAX_VARIANTS)));
  });
});

describe("variantLabel", () => {
  it("sem ajuste mostra só o nome", () => {
    expect(variantLabel("Azul", null)).toBe("Azul");
    expect(variantLabel("Azul", 0)).toBe("Azul");
    expect(variantLabel("Azul", undefined)).toBe("Azul");
  });

  it("acréscimo aparece com sinal e em reais", () => {
    expect(variantLabel("Azul", 2.5)).toContain("Azul (+R$");
    expect(variantLabel("Azul", 2.5)).toContain("2,50");
  });

  it("desconto aparece com sinal de menos", () => {
    expect(variantLabel("Básico", -1.5)).toContain("−R$");
    expect(variantLabel("Básico", -1.5)).toContain("1,50");
  });

  it("valor não numérico não quebra o rótulo", () => {
    expect(variantLabel("Azul", Number.NaN)).toBe("Azul");
  });
});
