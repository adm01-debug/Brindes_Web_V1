import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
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

describe("JSON-LD de breadcrumb", () => {
  it("nenhuma rota monta BreadcrumbList à mão", () => {
    // Breadcrumb é contrato lido por buscador. Com 14 rotas montando o objeto
    // cada uma à sua maneira, a URL da home saía com barra final em 10 e sem
    // barra em 4 — divergência que não aparece no navegador.
    const dir = resolve(process.cwd(), "src/routes");
    const offenders: string[] = [];
    const walk = (d: string) => {
      for (const name of readdirSync(d)) {
        const p = join(d, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name) && readFileSync(p, "utf8").includes('"BreadcrumbList"')) {
          offenders.push(p.slice(dir.length + 1));
        }
      }
    };
    walk(dir);
    expect(offenders, "use breadcrumbJsonLd() de @/components/breadcrumbs").toEqual([]);
  });
});
