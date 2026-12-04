import { describe, expect, it } from "vitest";
import { searchPatch } from "./search-state";

describe("searchPatch", () => {
  it("volta para a página 1 ao mudar um filtro", () => {
    expect(searchPatch("categoria", "canecas-e-copos")).toEqual({
      categoria: "canecas-e-copos",
      page: 1,
    });
    expect(searchPatch("ordenar", "price_asc")).toEqual({ ordenar: "price_asc", page: 1 });
    expect(searchPatch("video", true)).toEqual({ video: true, page: 1 });
  });

  /**
   * Regressão: `{ [key]: value, page: 1 }` com key === "page" fazia o `page: 1`
   * literal sobrescrever o valor pedido, e a paginação nunca saía da página 1.
   */
  it("respeita a página pedida quando a chave é page", () => {
    expect(searchPatch("page", 2)).toEqual({ page: 2 });
    expect(searchPatch("page", 7)).toEqual({ page: 7 });
  });

  it("não injeta page: 1 junto ao mudar de página", () => {
    const patch = searchPatch("page", 3);
    expect(Object.keys(patch)).toEqual(["page"]);
    expect(patch.page).toBe(3);
  });

  it("preserva valor vazio de filtro (limpar filtro) e reseta a página", () => {
    expect(searchPatch("material", "")).toEqual({ material: "", page: 1 });
    expect(searchPatch("min", 0)).toEqual({ min: 0, page: 1 });
  });
});
