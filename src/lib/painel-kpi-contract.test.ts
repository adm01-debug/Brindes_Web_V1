import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("painel: falha de consulta nao vira numero", () => {
  it("countOf do admin propaga o erro em vez de virar 0", () => {
    const src = ler("src/routes/_authenticated/painel.admin.index.tsx");
    const inicio = src.indexOf("const countOf");
    const bloco = src.slice(inicio, inicio + 400);
    expect(bloco).toContain("if (error) throw");
  });

  it("cartao de visualizacoes usa a janela de 30 dias", () => {
    const src = ler("src/routes/_authenticated/painel.admin.index.tsx");
    const linha = src
      .split("\n")
      .find((l) => l.includes('from("product_views")') && l.includes("countOf"));
    expect(linha).toBeTruthy();
    expect(linha).toContain("since30");
  });

  it("contadores do vendedor e de nao lidos checam error", () => {
    expect(ler("src/routes/_authenticated/painel.index.tsx")).toContain(
      "const falha = produtosErro ?? ativosErro ?? leadsErro",
    );
    const painel = ler("src/routes/_authenticated/painel.tsx");
    expect(painel.split("if (error) throw new Error(error.message);").length - 1).toBe(3);
  });
});
