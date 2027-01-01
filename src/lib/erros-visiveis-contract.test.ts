import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { pgErrorMessage } from "./pg-errors";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("falha de consulta nao pode passar como resposta valida", () => {
  it("has_role com erro nao vira 'nao e admin'", () => {
    const src = ler("src/hooks/use-is-admin.ts");
    expect(src).not.toMatch(/if \(error\) return false;/);
    expect(src).toContain("if (error) throw new Error(error.message);");
  });

  it("deleteFile avisa quando o storage recusa", () => {
    const src = ler("src/lib/portal.ts");
    expect(src).toContain("const { error } = await supabase.storage");
    expect(src).toContain("console.error");
  });

  it("opcoes de faceta nao viram lista vazia por erro", () => {
    const src = ler("src/components/facets-picker.tsx");
    expect(src).toContain("axesRes.error ?? termsRes.error");
  });

  it("os quatro deletes do produto conferem o erro", () => {
    // E158: os deletes saíram do formulário para `use-product-save.ts`.
    const src = ler("src/components/product-form/use-product-save.ts");
    for (const v of ["tierDelErr", "varDelErr", "dateDelErr", "facetDelErr"]) {
      expect(src).toContain(`if (${v}) throw ${v};`);
    }
  });

  it("o carrinho de orcamento nao engole a recusa do banco", () => {
    // Regressao da tarefa 204: a RPC devolvia 42501 e o lead nao era gravado.
    // Esta tela precisa dizer que o pedido NAO entrou.
    const tela = ler("src/routes/orcamento.index.tsx");
    expect(tela).toContain("if (error) throw error;");
    expect(tela).toMatch(
      /catch \(err\) \{[\s\S]{0,300}code === "42501"\) \{\s*toast\.error\("Não foi possível registrar seu pedido\. Nenhum vendedor foi avisado\."\);\s*return;\s*\}\s*toast\.error\(pgErrorMessage\(err\)/,
    );
  });

  it("fora do orcamento, 42501 continua sendo 'Acesso negado'", () => {
    // `pgErrorMessage` serve o painel inteiro: a frase do carrinho nao pode
    // aparecer para quem nao tem permissao em produtos, usuarios ou categorias.
    expect(pgErrorMessage({ code: "42501", message: "permission denied" })).toBe(
      "Acesso negado. Você não tem permissão para esta ação.",
    );
  });

  it("marcar mensagem como lida confere o erro", () => {
    const src = ler("src/routes/_authenticated/painel.mensagens.$id.tsx");
    expect(src).toContain(".then(({ error }) =>");
  });
});
