import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { asUuid, isUuid } from "@/lib/uuid";

describe("isUuid", () => {
  it("aceita UUID nas duas caixas", () => {
    expect(isUuid("2b1c3d4e-5f60-4712-8a9b-0c1d2e3f4a5b")).toBe(true);
    expect(isUuid("2B1C3D4E-5F60-4712-8A9B-0C1D2E3F4A5B")).toBe(true);
  });

  it("recusa o que o Postgres recusaria com 22P02", () => {
    for (const ruim of ["x", "", "123", "2b1c3d4e-5f60-4712-8a9b", null, undefined]) {
      expect(isUuid(ruim), String(ruim)).toBe(false);
    }
  });

  it("asUuid devolve a forma canônica", () => {
    expect(asUuid("2B1C3D4E-5F60-4712-8A9B-0C1D2E3F4A5B")).toBe(
      "2b1c3d4e-5f60-4712-8a9b-0c1d2e3f4a5b",
    );
    expect(asUuid("x")).toBeNull();
  });
});

/**
 * Classe de bug real: `/produto/x` respondia **500** porque o `$id` da rota ia
 * direto para uma coluna `uuid` e o Postgres devolvia `22P02`. É o caso de
 * crawler, link truncado e URL digitada à mão — e 500 em rota pública tira a
 * página do índice.
 *
 * As rotas sob `_authenticated` ficam fora de propósito: lá o id vem de um
 * clique no painel e o erro já cai no error boundary autenticado ("não
 * carregou"), sem 500 para crawler.
 */
describe("rota pública com $id valida UUID antes de consultar", () => {
  const DIR = join(import.meta.dirname, "..", "routes");

  function rotas(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const caminho = join(dir, e.name);
      if (e.isDirectory()) {
        return e.name === "_authenticated" ? [] : rotas(caminho);
      }
      return /\$id\.tsx?$/.test(e.name) ? [caminho] : [];
    });
  }

  const arquivos = rotas(DIR);

  it("encontra as rotas públicas de $id", () => {
    expect(arquivos.length).toBeGreaterThan(0);
  });

  it.each(arquivos.map((f) => [f.slice(DIR.length + 1), f] as const))("%s usa isUuid", (_n, c) => {
    expect(readFileSync(c, "utf8")).toContain("isUuid");
  });
});
