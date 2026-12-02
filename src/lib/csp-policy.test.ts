import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(process.cwd(), "src/lib/security-headers.ts"), "utf8");

describe("política CSP aplicada", () => {
  it("script-src não tem unsafe-inline nem unsafe-eval", () => {
    // Esta é a linha de defesa principal: com 'unsafe-inline' em script-src,
    // HTML injetado executa e o resto do CSP é decoração. Medido em build de
    // produção que a política de nonce não quebra a hidratação.
    const scriptSrc = /script-src ([^`"]*)/.exec(src)?.[1] ?? "";
    expect(scriptSrc).not.toContain("unsafe-inline");
    expect(scriptSrc).not.toContain("unsafe-eval");
    expect(scriptSrc).toContain("strict-dynamic");
    expect(scriptSrc).toContain("nonce-");
  });

  it("o nonce vem do request, não de um global compartilhado", () => {
    // `globalThis` entre requests concorrentes faz a resposta sair com o nonce
    // de OUTRO request — e aí todo script é bloqueado.
    expect(src).toContain("ensureCspNonce");
    expect(src).not.toMatch(/generateNonce\(\)/);
    const nonceModule = readFileSync(resolve(process.cwd(), "src/lib/csp-nonce.ts"), "utf8");
    expect(nonceModule).toContain("new WeakMap<Request, string>()");
  });

  it("o router repassa o nonce ao framework", () => {
    // Sem isso os scripts de bootstrap do TanStack e os de streaming do React
    // saem sem nonce e a política de nonce mata a hidratação.
    const router = readFileSync(resolve(process.cwd(), "src/router.tsx"), "utf8");
    expect(router).toMatch(/ssr:\s*\{\s*nonce:\s*ensureCspNonce\(\)\s*\}/);
  });

  it("não emite Report-Only duplicando a política aplicada", () => {
    // Os dois headers iguais gravariam cada violação duas vezes.
    expect(src).not.toContain('setResponseHeader("Content-Security-Policy-Report-Only"');
  });

  it("mantém unsafe-inline só em style-src, com o motivo registrado", () => {
    expect(src).toContain("style-src-elem 'self' 'unsafe-inline'");
    // O bloqueio é o sonner, que injeta CSS sem nonce e não aceita um.
    expect(src.toLowerCase()).toContain("sonner");
  });

  it("o cache de query atravessa para o cliente", () => {
    // Sem dehydrate/hydrate, o loader busca no servidor e o cliente refaz
    // tudo, com divergência de hidratação em /kits e /empresas.
    const router = readFileSync(resolve(process.cwd(), "src/router.tsx"), "utf8");
    expect(router).toContain("dehydrate: () =>");
    expect(router).toContain("hydrate(queryClient");
  });
});
