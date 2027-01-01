import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SITE_URL } from "@/lib/site-url";
import {
  VITRINE_PAGE_SIZE,
  paginaDaVitrine,
  vitrineLinks,
  vitrinePageCount,
  vitrineRange,
} from "./vitrine-paginada";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * E168 (PERF-09): `/ofertas`, `/inusitados` e `/categoria/$slug` cortavam a
 * vitrine em 48 ou 96 itens com `.limit()`. Produto além do corte existia,
 * estava publicado e não aparecia em lugar nenhum.
 */
describe("vitrines paginadas (E168)", () => {
  it("intervalo de página é inclusivo e 1-based", () => {
    expect(vitrineRange(1)).toEqual({ from: 0, to: VITRINE_PAGE_SIZE - 1 });
    expect(vitrineRange(2)).toEqual({ from: VITRINE_PAGE_SIZE, to: 2 * VITRINE_PAGE_SIZE - 1 });
    // Página inválida cai na 1 em vez de gerar intervalo negativo.
    expect(vitrineRange(0)).toEqual({ from: 0, to: VITRINE_PAGE_SIZE - 1 });
    expect(vitrineRange(Number.NaN)).toEqual({ from: 0, to: VITRINE_PAGE_SIZE - 1 });
    expect(paginaDaVitrine(undefined)).toBe(1);
    expect(paginaDaVitrine(2.9)).toBe(2);
  });

  it("total de páginas: zero itens é uma página vazia, nunca zero páginas", () => {
    expect(vitrinePageCount(0)).toBe(1);
    expect(vitrinePageCount(24)).toBe(1);
    expect(vitrinePageCount(25)).toBe(2);
    expect(vitrinePageCount(120)).toBe(5);
  });

  it("canonical/prev/next seguem a página pedida", () => {
    const p1 = vitrineLinks({
      path: "/ofertas",
      title: "Ofertas",
      description: "d",
      page: 1,
      pageCount: 3,
    });
    expect(p1.title).toBe("Ofertas");
    expect(p1.links).toEqual([
      { rel: "canonical", href: `${SITE_URL}/ofertas` },
      { rel: "next", href: `${SITE_URL}/ofertas?page=2` },
    ]);

    const p2 = vitrineLinks({
      path: "/ofertas",
      title: "Ofertas",
      description: "d",
      page: 2,
      pageCount: 3,
    });
    expect(p2.title).toBe("Ofertas — Página 2");
    expect(p2.links).toEqual([
      { rel: "canonical", href: `${SITE_URL}/ofertas?page=2` },
      { rel: "prev", href: `${SITE_URL}/ofertas` },
      { rel: "next", href: `${SITE_URL}/ofertas?page=3` },
    ]);

    const fim = vitrineLinks({
      path: "/inusitados",
      title: "Inusitados",
      description: "d",
      page: 3,
      pageCount: 3,
    });
    expect(fim.links).toEqual([
      { rel: "canonical", href: `${SITE_URL}/inusitados?page=3` },
      { rel: "prev", href: `${SITE_URL}/inusitados?page=2` },
    ]);

    // Página além do fim: canonical volta para a página 1.
    const passou = vitrineLinks({
      path: "/inusitados",
      title: "Inusitados",
      description: "d",
      page: 9,
      pageCount: 3,
    });
    expect(passou.links[0]).toEqual({
      rel: "canonical",
      href: `${SITE_URL}/inusitados`,
    });
    expect(passou.links.some((l) => l.rel === "next")).toBe(false);
  });

  it("a consulta conta, ordena com desempate por id e pagina", () => {
    const src = read("src/lib/vitrine-paginada.ts");
    expect(src).toContain('count: "exact"');
    expect(src).toContain('.order("created_at", { ascending: false })');
    expect(src).toContain('.order("id", { ascending: false })');
    expect(src).toContain(".range(from, to)");
    expect(src).toContain("PGRST103");
    expect(src.indexOf('.order("id"')).toBeLessThan(src.indexOf(".range(from, to)"));
    expect(src).toContain("aplicarFiltroPublico(ordenada.range(from, to))");
  });

  it("nenhuma das três vitrines corta mais a lista com .limit(48|96)", () => {
    for (const rota of [
      "src/routes/ofertas.tsx",
      "src/routes/inusitados.tsx",
      "src/routes/categoria.$slug.tsx",
    ]) {
      const src = read(rota);
      expect(src).not.toMatch(/\.limit\((48|96)\)/);
      expect(src).toContain("vitrineQO(");
      expect(src).toMatch(/validateSearch: z\.object\(\{ page:/);
      expect(src).toMatch(/loaderDeps: \(\{ search \}\) => \(\{ page: search\.page \?\? 1 \}\)/);
      expect(src).toContain("Route.useSearch()");
      expect(src).toContain("<PaginationNav");
      expect(src).toMatch(/vitrine(PageSeo|Links)\(/);
    }
  });

  it("a chave da query inclui a página (página 2 não serve a página 1 do cache)", () => {
    const src = read("src/lib/vitrine-paginada.ts");
    expect(src).toContain('queryKey: ["showcase", params.chave, page]');
  });

  it("filtro de publicação continua o mesmo do catálogo público", () => {
    const src = read("src/lib/vitrine-paginada.ts");
    expect(src).toContain("aplicarFiltroPublico(ordenada.range(from, to))");
    const ofertas = read("src/routes/ofertas.tsx");
    expect(ofertas).toContain('"is_clearance.eq.true,promo_price.not.is.null"');
    expect(read("src/routes/inusitados.tsx")).toContain('coluna: "is_unusual"');
  });
});
