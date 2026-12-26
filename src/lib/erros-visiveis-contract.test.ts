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

  it("marcar mensagem como lida confere o erro", () => {
    const src = ler("src/routes/_authenticated/painel.mensagens.$id.tsx");
    expect(src).toContain(".then(({ error }) =>");
  });
});
