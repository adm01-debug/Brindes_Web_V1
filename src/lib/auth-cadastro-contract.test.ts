import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("E010 — cadastro: mensagem de aprovacao e e-mail de confirmacao", () => {
  const auth = ler("src/routes/auth.tsx");

  it("o texto de 'ja esta no ar' nao existe mais e a mensagem fala em aprovacao", () => {
    expect(auth).not.toContain("j\u00e1 est\u00e1 no ar");
    expect(auth).toContain("sua empresa aparece no portal depois da aprova\u00e7\u00e3o");
  });

  it("signUp sem sessao (confirmacao de e-mail ligada) avisa e nao navega", () => {
    const i = auth.indexOf("await supabase.auth.signUp(");
    const bloco = auth.slice(i, auth.indexOf("const handleRecovery"));
    expect(bloco).toMatch(/if \(!data\.session\) \{/);
    const semSessao = bloco.slice(bloco.indexOf("if (!data.session) {"));
    expect(semSessao).toContain("Enviamos um e-mail de confirma\u00e7\u00e3o");
    expect(semSessao.slice(0, semSessao.indexOf("return;"))).not.toContain("goNext()");
    expect(bloco.slice(bloco.indexOf("return;"))).toContain("goNext();");
  });
});
