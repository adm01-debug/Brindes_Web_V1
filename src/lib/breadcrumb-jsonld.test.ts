import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Breadcrumb é contrato lido por buscador. 14 rotas montavam o objeto
 * `BreadcrumbList` à mão, cada uma com sua forma de montar a URL da home —
 * algumas com barra final, outras sem — e cada nova rota repetia o mesmo
 * risco. `breadcrumbJsonLd()` existia (usado só pelas rotas mais novas) e não
 * era adotado pelas mais antigas.
 */
describe("JSON-LD de breadcrumb", () => {
  it("nenhuma rota monta BreadcrumbList à mão", () => {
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
