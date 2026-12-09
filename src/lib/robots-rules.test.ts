import { describe, expect, it } from "vitest";
import { robotsRuleToRegExp } from "./robots-rules";

const matches = (rule: string, path: string) => robotsRuleToRegExp(rule).test(path);

describe("robotsRuleToRegExp", () => {
  it("trata regra literal como prefixo de caminho", () => {
    expect(matches("/painel", "/painel")).toBe(true);
    expect(matches("/painel", "/painel/leads")).toBe(true);
    expect(matches("/painel", "/painelx")).toBe(true); // prefixo puro, como o protocolo
    expect(matches("/painel", "/empresas")).toBe(false);
  });

  it("avalia curinga `*` em qualquer posição", () => {
    expect(matches("/*?*utm_", "/empresas?utm_source=x")).toBe(true);
    expect(matches("/*utm_", "/buscar?utm_medium=email")).toBe(true);
    expect(matches("/buscar/*/filtro", "/buscar/x/filtro")).toBe(true);
    expect(matches("/buscar/*/filtro", "/buscar/x/y/filtro")).toBe(true);
    expect(matches("/*utm_", "/empresas")).toBe(false);
  });

  it("respeita `$` como fim de URL", () => {
    expect(matches("/obrigado$", "/obrigado")).toBe(true);
    expect(matches("/obrigado$", "/obrigado/extra")).toBe(false);
  });

  it("não interpreta caracteres regex da regra", () => {
    expect(matches("/a.b", "/a.b")).toBe(true);
    expect(matches("/a.b", "/axb")).toBe(false);
    expect(matches("/preco+(alto)", "/preco+(alto)")).toBe(true);
  });
});
