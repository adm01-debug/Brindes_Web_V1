import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  PRODUCT_CARD_FIELDS,
  PRODUCT_PRICE_TIERS_FIELDS,
  aplicarFiltroPublico,
  podeAparecerPublico,
} from "@/lib/product-queries";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/** Builder falso: registra as chamadas e devolve a si mesmo, como o PostgREST. */
function fakeBuilder() {
  const chamadas: [string, string, unknown][] = [];
  const builder = {
    eq(coluna: string, valor: unknown) {
      chamadas.push(["eq", coluna, valor]);
      return builder;
    },
    is(coluna: string, valor: unknown) {
      chamadas.push(["is", coluna, valor]);
      return builder;
    },
    data: [] as unknown[],
    error: null,
    count: 0,
    chamadas,
  };
  return builder;
}

describe("regra única do cartão de produto (E154/E155)", () => {
  it("aplica as quatro condições de publicação sem prefixo", () => {
    const b = fakeBuilder();
    const devolvido = aplicarFiltroPublico(b);
    expect(devolvido).toBe(b);
    expect(b.chamadas).toEqual([
      ["eq", "is_active", true],
      ["is", "deleted_at", null],
      ["eq", "moderation_status", "approved"],
      ["eq", "company.status", "approved"],
    ]);
    // O builder real precisa manter data/error/count depois do filtro.
    expect(b.data).toEqual([]);
    expect(b.count).toBe(0);
  });

  it("aplica o filtro no recurso embutido com prefixo", () => {
    const b = fakeBuilder();
    aplicarFiltroPublico(b, "product.");
    expect(b.chamadas.map(([, coluna]) => coluna)).toEqual([
      "product.is_active",
      "product.deleted_at",
      "product.moderation_status",
      "product.company.status",
    ]);
  });

  it("o select do cartão usa !inner na empresa e traz as faixas e as imagens", () => {
    expect(PRODUCT_CARD_FIELDS).toContain("company:companies!inner(");
    expect(PRODUCT_CARD_FIELDS).toContain(PRODUCT_PRICE_TIERS_FIELDS);
    expect(PRODUCT_CARD_FIELDS).toContain("images:product_images(url, alt_text, sort_order)");
  });

  it("podeAparecerPublico é exatamente a mesma regra do filtro", () => {
    const publicado = {
      is_active: true,
      deleted_at: null,
      moderation_status: "approved",
      company: { status: "approved" },
    };
    expect(podeAparecerPublico(publicado)).toBe(true);
    expect(podeAparecerPublico({ ...publicado, is_active: false })).toBe(false);
    expect(podeAparecerPublico({ ...publicado, deleted_at: "2026-01-01" })).toBe(false);
    expect(podeAparecerPublico({ ...publicado, moderation_status: "pending" })).toBe(false);
    expect(podeAparecerPublico({ ...publicado, company: { status: "pending" } })).toBe(false);
    expect(podeAparecerPublico({ ...publicado, company: null })).toBe(false);
  });

  it("nenhuma consulta de vitrine mantém cópia própria do select", () => {
    const arquivos = [
      "src/lib/home-queries.ts",
      "src/lib/company-queries.ts",
      "src/lib/facet-queries.ts",
      "src/routes/categoria.$slug.tsx",
      "src/routes/datas-comemorativas.$slug.tsx",
      "src/routes/kit.$slug.tsx",
      "src/routes/ofertas.tsx",
      "src/routes/inusitados.tsx",
      "src/routes/favoritos.tsx",
      "src/components/moderation-preview-dialog.tsx",
    ];
    for (const arquivo of arquivos) {
      const src = read(arquivo);
      expect(src, arquivo).not.toContain("product_price_tiers(min_qty");
    }
  });

  it("consultas públicas de produto restantes delegam o filtro ao módulo único", () => {
    const consumidores = [
      "src/components/recently-viewed.tsx",
      "src/routes/comparar.tsx",
      "src/routes/datas-comemorativas.$slug.tsx",
      "src/routes/produto.$id.tsx",
    ];
    for (const arquivo of consumidores) {
      expect(read(arquivo), arquivo).toContain("aplicarFiltroPublico");
    }
  });
});
