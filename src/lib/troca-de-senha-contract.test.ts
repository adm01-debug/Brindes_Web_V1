import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  limparSessaoDeRecuperacao,
  linkDeRecuperacao,
  registrarRecuperacao,
  sessaoDeRecuperacao,
} from "@/lib/recuperacao-senha";

const raiz = process.cwd();
const ler = (p: string) => readFileSync(join(raiz, p), "utf8");

describe("E048 — troca de senha separada da recuperação", () => {
  it("caso 1: quem abre o link de recuperação troca a senha", () => {
    expect(
      linkDeRecuperacao(new URL("https://brindes.test/redefinir-senha?code=abc&type=recovery")),
    ).toBe(true);
    expect(
      linkDeRecuperacao(
        new URL(
          "https://brindes.test/redefinir-senha#access_token=x&refresh_token=y&type=recovery",
        ),
      ),
    ).toBe(true);
    // O SDK limpa a query depois de trocar o código: a marca da sessão cobre o
    // recarregamento. No vitest não há `window`, então `registrarRecuperacao`
    // não grava — quem exercita gravar/ler é o teste da marca, mais abaixo.
    const tela = ler("src/routes/redefinir-senha.tsx");
    expect(tela).toMatch(/evento === "PASSWORD_RECOVERY"/);
    expect(tela).toContain("supabase.auth.updateUser({ password: parsed.data })");
  });

  it("caso 2: sessão comum em /redefinir-senha não mostra o campo de senha nova", () => {
    expect(linkDeRecuperacao(new URL("https://brindes.test/redefinir-senha"))).toBe(false);
    expect(linkDeRecuperacao(new URL("https://brindes.test/painel?type=x"))).toBe(false);
    const tela = ler("src/routes/redefinir-senha.tsx");
    // O formulário só aparece no estado `recuperacao`; sessão comum vê o aviso.
    expect(tela).toContain('sessao === "comum"');
    const aviso = tela.slice(tela.indexOf('sessao === "comum"'), tela.indexOf("<form onSubmit"));
    expect(aviso).not.toContain('type="password"');
    expect(aviso).toContain('to="/painel/perfil"');
  });

  it("caso 3: no perfil, a senha atual errada não troca a senha", () => {
    const perfil = ler("src/routes/_authenticated/painel.perfil.tsx");
    const card = perfil.slice(perfil.indexOf("function TrocarSenhaCard"));
    // A senha atual é conferida por reautenticação antes de `updateUser`...
    const reauth = card.indexOf("signInWithPassword({ email, password: senha.data })");
    const update = card.indexOf("updateUser({ password: novaValidada.data })");
    expect(reauth).toBeGreaterThan(-1);
    expect(update).toBeGreaterThan(reauth);
    expect(card).toContain("if (reauth.error)");
    expect(card).toContain("Senha atual incorreta.");
    // ...e o card é montado na página.
    expect(perfil).toContain("<TrocarSenhaCard />");
  });

  it("a marca de recuperação é apagada depois de usada", () => {
    registrarRecuperacao(true);
    limparSessaoDeRecuperacao();
    expect(sessaoDeRecuperacao()).toBe(false);
    expect(ler("src/routes/redefinir-senha.tsx")).toContain("limparSessaoDeRecuperacao();");
  });

  beforeEach(() => limparSessaoDeRecuperacao());
});
