import { describe, expect, it } from "vitest";
import { safeInternalPath } from "./safe-redirect";

/**
 * O `?next=` do /auth era validado só com `z.string().startsWith("/")`, que
 * aceita `//evil.tld/x` — URL protocol-relative, isto é, redirect aberto logo
 * depois de um login bem-sucedido.
 */

describe("safeInternalPath", () => {
  it.each([
    "/painel",
    "/painel/produtos",
    "/painel/produtos?pagina=2",
    "/buscar?q=caneca&categoria=canecas-e-copos",
    "/produto/00000000-0000-0000-0000-000000000000",
    "/empresa/brindes-abc#contato",
  ])("aceita caminho interno %s", (path) => {
    expect(safeInternalPath(path)).toBe(path);
  });

  it.each([
    ["//evil.tld/login", "protocol-relative: o navegador completa o esquema"],
    ["///evil.tld", "três barras também resolve para fora"],
    ["/\\evil.tld/login", "navegador normaliza \\ para /"],
    ["/\\\\evil.tld", "idem, duplo"],
    ["/%2f%2fevil.tld", "// escondido em percent-encoding"],
    ["https://evil.tld", "URL absoluta"],
    ["http://evil.tld", "URL absoluta"],
    ["javascript:alert(1)", "esquema javascript"],
    ["/javascript:alert(1)", "esquema após a barra"],
    ["data:text/html,<script>", "esquema data"],
    ["painel", "caminho relativo"],
    ["", "vazio"],
    ["   ", "só espaço"],
    ["/%zz", "percent-encoding inválido"],
  ])("rejeita %s (%s)", (entrada) => {
    expect(safeInternalPath(entrada)).toBe("/painel");
  });

  it("rejeita caractere de controle usado para furar parser", () => {
    expect(safeInternalPath("/\tjavascript:alert(1)")).toBe("/painel");
    expect(safeInternalPath("/pain\u0000el")).toBe("/painel");
    expect(safeInternalPath("/\nevil")).toBe("/painel");
  });

  it("rejeita valor que não é string", () => {
    expect(safeInternalPath(undefined)).toBe("/painel");
    expect(safeInternalPath(null)).toBe("/painel");
    expect(safeInternalPath(42)).toBe("/painel");
    expect(safeInternalPath({ to: "/painel" })).toBe("/painel");
  });

  it("rejeita caminho absurdamente longo", () => {
    expect(safeInternalPath("/" + "a".repeat(600))).toBe("/painel");
  });

  it("respeita o fallback informado", () => {
    expect(safeInternalPath("//evil.tld", "/")).toBe("/");
  });

  it("preserva a query string original, sem normalizar", () => {
    const path = "/buscar?q=cor%20azul&ordem=preco";
    expect(safeInternalPath(path)).toBe(path);
  });
});
