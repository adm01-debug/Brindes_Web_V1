import { describe, expect, it } from "vitest";
import { montarPayload, validarProduto, type ProdutoFormValues } from "./product-form";

const VAZIO: ProdutoFormValues = {
  name: "Caneca de cerâmica",
  sku: "",
  category_id: null,
  short_description: "",
  description: "",
  price: "10,00",
  price_on_request: false,
  material: "",
  dimensions: "",
  colors: "",
  min_order_quantity: "",
  production_time_days: "",
  customization_options: "",
  is_active: true,
  promo_price: "",
  is_clearance: false,
  is_unusual: false,
  video_url: "",
};

const UUID_A = "11111111-1111-4111-8111-111111111111";

describe("montarPayload", () => {
  it("monta o payload do produto com preço lido em pt-BR", () => {
    const r = montarPayload({ ...VAZIO, price: "1.500,50", colors: "azul, verde" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.payload).toMatchObject({ price: 1500.5, colors: ["azul", "verde"], name: VAZIO.name });
  });

  it("preço sob consulta não grava preço nem promoção", () => {
    const r = montarPayload({ ...VAZIO, price_on_request: true, price: "abc", promo_price: "xyz" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.payload.price).toBeNull();
    expect(r.payload.promo_price).toBeNull();
    expect(r.payload.price_on_request).toBe(true);
  });

  it("recusa preço inválido e preço negativo com as mensagens de sempre", () => {
    expect(montarPayload({ ...VAZIO, price: "abc" })).toMatchObject({
      ok: false,
      mensagem: "Preço inválido",
      campo: "price",
    });
    expect(montarPayload({ ...VAZIO, price: "-1,00" })).toMatchObject({
      ok: false,
      mensagem: "Preço inválido",
    });
  });

  it("recusa promoção inválida com a mensagem de sempre", () => {
    expect(montarPayload({ ...VAZIO, promo_price: "abc" })).toMatchObject({
      ok: false,
      mensagem: "Preço promocional inválido",
      campo: "promo_price",
    });
  });

  it("devolve as issues do zod por campo quando o produto é inválido", () => {
    const r = montarPayload({ ...VAZIO, name: "" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.issues?.length).toBeGreaterThan(0);
    expect(r.issues?.[0].path[0]).toBe("name");
    expect(r.mensagem.length).toBeGreaterThan(0);
  });
});

describe("validarProduto", () => {
  it("aceita conjuntos vazios", () => {
    expect(validarProduto({ tiers: [], variants: [], facets: [] })).toBeNull();
  });

  it("recusa faixa com quantidade final menor que a inicial", () => {
    const r = validarProduto({
      tiers: [{ min_qty: 10, max_qty: 5, unit_price: 3 }],
      variants: [],
      facets: [],
    });
    expect(r?.mensagem).toBeTruthy();
  });

  it("recusa faixas sobrepostas", () => {
    const r = validarProduto({
      tiers: [
        { min_qty: 1, max_qty: 100, unit_price: 5 },
        { min_qty: 50, max_qty: 200, unit_price: 4 },
      ],
      variants: [],
      facets: [],
    });
    expect(r?.mensagem).toBe("As faixas não podem se sobrepor. Ajuste as quantidades.");
  });

  it("recusa preço unitário da faixa negativo", () => {
    const r = validarProduto({
      tiers: [{ min_qty: 1, max_qty: null, unit_price: -1 }],
      variants: [],
      facets: [],
    });
    expect(r?.mensagem).toBe("Preço unitário não pode ser negativo.");
  });

  it("recusa faceta repetida? não — deduplica; recusa faceta com id inválido", () => {
    expect(validarProduto({ tiers: [], variants: [], facets: [UUID_A, UUID_A] })).toBeNull();
    const r = validarProduto({ tiers: [], variants: [], facets: [UUID_A, "nao-e-uuid"] });
    expect(r?.mensagem).toBe("Faceta inválida.");
  });

  it("recusa faceta além do limite máximo", () => {
    const muitas = Array.from(
      { length: 25 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    );
    const r = validarProduto({ tiers: [], variants: [], facets: muitas });
    expect(r?.mensagem).toContain("Máximo de 24");
  });

  it("valida variações (nome repetido) depois de faixas e facetas", () => {
    const r = validarProduto({
      tiers: [],
      variants: [
        { name: "Azul", price_adjustment: 0, sort_order: 1 },
        { name: "azul", price_adjustment: 0, sort_order: 2 },
      ],
      facets: [UUID_A],
    });
    expect(r?.mensagem).toBeTruthy();
  });

  it("mantém a ordem: erro de faixa aparece antes de erro de faceta", () => {
    const r = validarProduto({
      tiers: [{ min_qty: 0, max_qty: null, unit_price: 1 }],
      variants: [],
      facets: ["nao-e-uuid"],
    });
    expect(r?.mensagem).not.toBe("Faceta inválida.");
  });
});
