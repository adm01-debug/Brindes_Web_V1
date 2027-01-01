import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// E158: a leitura das cinco tabelas mora no hook `useProductDraft`; o submit
// continua no formulário. Cada verificação aponta para o arquivo onde o
// trecho passou a morar.
const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");
const carga = ler("src/hooks/use-product-draft.ts");
const source = ler("src/components/product-form.tsx");

describe("product-form: leitura incompleta do produto", () => {
  it("não descarta o erro de nenhuma das cinco leituras", () => {
    for (const tabela of [
      "product_images",
      "product_price_tiers",
      "product_facets",
      "product_variants",
      "product_commemorative_dates",
    ]) {
      expect(carga).toContain(tabela);
    }
    expect(carga).toContain("falhasDeLeitura");
    expect(carga).toContain("setCargaFalhou");
  });

  it("bloqueia o salvamento quando a carga falhou", () => {
    const submit = source.slice(source.indexOf("const onSubmit = handleSubmit"));
    expect(submit.slice(0, 400)).toContain("if (cargaFalhou)");
  });

  it("marca a tela como carregada mesmo quando a leitura estoura", () => {
    expect(carga).toContain("} finally {");
    expect(carga).toContain("setInitialLoaded(true);");
  });
});
