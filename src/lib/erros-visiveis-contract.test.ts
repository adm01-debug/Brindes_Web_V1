import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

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
    const src = ler("src/components/product-form.tsx");
    for (const v of ["tierDelErr", "varDelErr", "dateDelErr", "facetDelErr"]) {
      expect(src).toContain(`if (${v}) throw ${v};`);
    }
  });

  it("o carrinho de orcamento nao engole a recusa do banco", () => {
    // Regressao da tarefa 204: com a RPC sem SECURITY DEFINER o visitante
    // recebia 42501 e o lead nao era gravado. A tela precisa dizer que o
    // pedido NAO entrou; "tente novamente" faz o visitante desistir achando
    // que tentou.
    const tela = ler("src/routes/orcamento.index.tsx");
    expect(tela).toContain("if (error) throw error;");
    expect(tela).toMatch(/catch[\s\S]{0,200}toast\.error\(pgErrorMessage\(err\)/);

    const mensagens = ler("src/lib/pg-errors.ts");
    expect(mensagens).toMatch(
      /code === "42501"\)\s*return "Não foi possível registrar seu pedido/,
    );
  });

  it("marcar mensagem como lida confere o erro", () => {
    const src = ler("src/routes/_authenticated/painel.mensagens.$id.tsx");
    expect(src).toContain(".then(({ error }) =>");
  });
});
