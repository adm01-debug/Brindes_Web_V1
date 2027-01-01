import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pedidoMinimoAbaixo } from "@/lib/quote-cart-minimo";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * Pedido m?nimo (E119): o comprador precisa saber o m?nimo do fornecedor antes
 * de enviar o or?amento ? aviso, n?o bloqueio. A p?gina do produto j? mostrava;
 * o carrinho e /orcamento n?o guardavam nem exibiam o campo.
 */
describe("pedido m?nimo no carrinho", () => {
  it("item com m?nimo 100 e quantidade 1 acusa, com o n?mero m?nimo", () => {
    expect(pedidoMinimoAbaixo({ quantity: 1, min_order_quantity: 100 })).toEqual({
      minimo: 100,
      quantidade: 1,
    });
  });

  it("quantidade igual ou acima do m?nimo n?o acusa", () => {
    expect(pedidoMinimoAbaixo({ quantity: 100, min_order_quantity: 100 })).toBeNull();
    expect(pedidoMinimoAbaixo({ quantity: 250, min_order_quantity: 100 })).toBeNull();
  });

  it("sem m?nimo cadastrado (nulo, zero ou 1) nunca acusa", () => {
    expect(pedidoMinimoAbaixo({ quantity: 1, min_order_quantity: null })).toBeNull();
    expect(pedidoMinimoAbaixo({ quantity: 1, min_order_quantity: undefined })).toBeNull();
    expect(pedidoMinimoAbaixo({ quantity: 1, min_order_quantity: 0 })).toBeNull();
    expect(pedidoMinimoAbaixo({ quantity: 1, min_order_quantity: 1 })).toBeNull();
  });

  it("sem quantidade definida e com m?nimo, acusa dizendo que n?o foi informada", () => {
    expect(pedidoMinimoAbaixo({ quantity: null, min_order_quantity: 50 })).toEqual({
      minimo: 50,
      quantidade: null,
    });
  });

  it("o item do carrinho guarda min_order_quantity e o bot?o o leva ao adicionar", () => {
    // E133: o tipo QuoteCartItem passou para o modulo do estado unico do carrinho.
    expect(read("src/hooks/quote-cart-cache.ts")).toMatch(/min_order_quantity\?:\s*number \| null/);
    const btn = read("src/components/add-to-quote-cart-button.tsx");
    expect(btn).toMatch(/minOrderQuantity\?:/);
    expect(btn).toMatch(/min_order_quantity:\s*minOrderQuantity/);
    expect(read("src/components/product-card.tsx")).toMatch(
      /minOrderQuantity=\{product\.min_order_quantity/,
    );
    const kit = read("src/routes/kit.$slug.tsx");
    // E155: o fragmento de faixas vem de product-queries; o que importa é que
    // a consulta do kit ainda traga `min_order_quantity` (e não o perdido).
    expect(kit).toMatch(/min_order_quantity/);
    expect(kit).toMatch(/PRODUCT_PRICE_TIERS_FIELDS/);
    expect(kit).toMatch(/min_order_quantity:\s*p\.min_order_quantity/);
  });

  it("a gaveta e /orcamento mostram 'Pedido m?nimo: N un.' e avisam abaixo do m?nimo", () => {
    for (const p of ["src/components/quote-cart-drawer.tsx", "src/routes/orcamento.index.tsx"]) {
      const src = read(p);
      expect(src, p).toMatch(/Pedido m\u00ednimo: \{.*minimo\} un\./);
      expect(src, p).toMatch(/pedidoMinimoAbaixo\(/);
    }
  });

  it("o aviso n?o bloqueia o envio: o handleSubmit n?o consulta o m?nimo", () => {
    const src = read("src/routes/orcamento.index.tsx");
    const a = src.indexOf("const handleSubmit = async");
    expect(a).toBeGreaterThan(-1);
    const b = src.indexOf("return (", a);
    expect(src.slice(a, b)).not.toMatch(/pedidoMinimoAbaixo|min_order_quantity|abaixoDoMinimo/);
  });
});
