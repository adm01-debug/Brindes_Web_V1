import { describe, expect, it } from "vitest";
import { ARTICLES } from "./articles";
import { INTENTS } from "./intents";

/**
 * O bloco "Guias relacionados" do blog resolve cada slug de `related` contra
 * `INTENTS`. Slug inexistente não quebra nada visivelmente: o link
 * simplesmente DESAPARECE — dois artigos ficaram sem seus relacionados por um
 * typo ("brindes-tecnologia" em vez de "brindes-de-tecnologia") que ninguém
 * notou, porque a ausência de um link não dá erro.
 */
describe("artigos do blog", () => {
  const slugsValidos = new Set(INTENTS.map((i) => i.slug));

  it("todo slug em `related` existe em INTENTS", () => {
    const quebrados: string[] = [];
    for (const artigo of ARTICLES) {
      for (const rel of artigo.related ?? []) {
        if (!slugsValidos.has(rel)) quebrados.push(`${artigo.slug} -> ${rel}`);
      }
    }
    expect(quebrados, "slug de guia relacionado que não existe").toEqual([]);
  });

  it("nenhum artigo aponta para si mesmo", () => {
    const auto = ARTICLES.filter((a) => (a.related ?? []).includes(a.slug)).map((a) => a.slug);
    expect(auto).toEqual([]);
  });

  it("slugs de artigo são únicos", () => {
    const vistos = new Set<string>();
    const repetidos: string[] = [];
    for (const a of ARTICLES) {
      if (vistos.has(a.slug)) repetidos.push(a.slug);
      vistos.add(a.slug);
    }
    expect(repetidos).toEqual([]);
  });
});
