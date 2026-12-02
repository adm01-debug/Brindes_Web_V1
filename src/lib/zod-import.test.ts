import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/** Todo arquivo .ts/.tsx sob src/, exceto este e o próprio módulo do zod. */
function sources(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sources(p, acc);
    else if (/\.(ts|tsx)$/.test(name)) acc.push(p);
  }
  return acc;
}

describe("importação do zod", () => {
  it('ninguém importa "zod" direto — só src/lib/zod.ts', () => {
    const root = resolve(process.cwd(), "src");
    const offenders = sources(root)
      .filter((p) => !p.endsWith(join("lib", "zod.ts")) && !p.endsWith("zod-import.test.ts"))
      .filter((p) => /from\s+"zod"/.test(readFileSync(p, "utf8")))
      .map((p) => p.slice(root.length + 1));

    // Importar "zod" direto pode criar um schema antes de `config({jitless})`
    // rodar, e aí o zod sonda `Function("")` — violação de CSP por página.
    expect(offenders, "importe `z` de @/lib/zod").toEqual([]);
  });

  it("o módulo do zod desliga o JIT e o bundler não pode descartar a chamada", () => {
    const src = readFileSync(resolve(process.cwd(), "src/lib/zod.ts"), "utf8");
    expect(src).toContain("config({ jitless: true })");
    // `export { z }` (reexport puro) faz o Rollup descartar o módulo inteiro —
    // medido: a chamada desaparecia do bundle e a violação continuava. O valor
    // exportado tem de DEPENDER da chamada.
    expect(src).toMatch(/export const z = zodWithJitDisabled\(\)/);
    expect(src).not.toMatch(/^export \{ z \}/m);
    expect(src.indexOf("config({ jitless: true })")).toBeLessThan(src.indexOf("export const z ="));
  });
});
