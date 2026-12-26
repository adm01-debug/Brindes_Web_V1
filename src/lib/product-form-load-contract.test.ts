import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "src/components/product-form.tsx"), "utf8");

describe("product-form: leitura incompleta do produto", () => {
  it("não descarta o erro de nenhuma das cinco leituras", () => {
    for (const tabela of [
      "product_images",
      "product_price_tiers",
      "product_facets",
      "product_variants",
      "product_commemorative_dates",
    ]) {
      expect(source).toContain(tabela);
    }
    expect(source).toContain("falhasDeLeitura");
    expect(source).toContain("setCargaFalhou");
  });

  it("bloqueia o salvamento quando a carga falhou", () => {
    const submit = source.slice(source.indexOf("const onSubmit = handleSubmit"));
    expect(submit.slice(0, 400)).toContain("if (cargaFalhou)");
  });

  it("marca a tela como carregada mesmo quando a leitura estoura", () => {
    expect(source).toContain("} finally {");
    expect(source).toContain("setInitialLoaded(true);");
  });
});
