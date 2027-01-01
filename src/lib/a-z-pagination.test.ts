import { describe, expect, it } from "vitest";
import {
  INDEX_PAGE_SIZE,
  indexPageHead,
  indexPageRange,
  normalizarPagina,
  paginaAlemDoFim,
  totalPages,
} from "./a-z-pagination";

describe("paginação dos índices A-Z (E162)", () => {
  it("1.500 itens viram 2 páginas com intervalos 0-999 e 1000-1499", () => {
    expect(totalPages(1500)).toBe(2);
    expect(indexPageRange(1)).toEqual({ from: 0, to: 999 });
    expect(indexPageRange(2, INDEX_PAGE_SIZE, 1500)).toEqual({ from: 1000, to: 1499 });
    expect(indexPageRange(2)).toEqual({ from: 1000, to: 1999 });
    expect(INDEX_PAGE_SIZE).toBe(1000);
  });

  it("normaliza ?page= inválido para 1 e nunca devolve 0", () => {
    for (const v of [undefined, null, "", "abc", 0, -3, NaN]) {
      expect(normalizarPagina(v)).toBe(1);
    }
    expect(normalizarPagina("2")).toBe(2);
    expect(normalizarPagina(3.9)).toBe(3);
  });

  it("total 0 ou 1.000 exatos fecham em 1 página; página além do fim é sinalizada", () => {
    expect(totalPages(0)).toBe(1);
    expect(totalPages(1000)).toBe(1);
    expect(totalPages(1001)).toBe(2);
    expect(paginaAlemDoFim(3, 1500)).toBe(true);
    expect(paginaAlemDoFim(2, 1500)).toBe(false);
    // página além do fim: intervalo vazio sinalizado por from > to
    expect(indexPageRange(3, INDEX_PAGE_SIZE, 1500)).toEqual({ from: 2000, to: 1499 });
  });

  it("página 1 sem ?page=1; página 2 tem canonical, prev e título com sufixo", () => {
    const p1 = indexPageHead({
      path: "/brindes-a-z",
      baseTitle: "Brindes de A a Z",
      description: "d",
      requestedPage: 1,
      pageCount: 2,
    });
    const base = p1.links[0].href;
    expect(base.endsWith("/brindes-a-z")).toBe(true);
    expect(p1.meta[0]).toEqual({ title: "Brindes de A a Z" });

    const p2 = indexPageHead({
      path: "/brindes-a-z",
      baseTitle: "Brindes de A a Z",
      description: "d",
      requestedPage: 2,
      pageCount: 2,
    });
    expect(p2.links[0]).toEqual({ rel: "canonical", href: `${base}?page=2` });
    expect(p2.links).toContainEqual({ rel: "prev", href: base });
    expect(p2.meta[0]).toEqual({ title: "Brindes de A a Z — Página 2" });
  });
});
