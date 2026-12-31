import { describe, expect, it } from "vitest";
import { pgErrorMessage } from "./pg-errors";

describe("pgErrorMessage", () => {
  // O 22023 é como as RPCs do banco recusam dado inválido. Elas já escrevem a
  // mensagem em português, dizendo qual campo está errado; trocá-la por um
  // texto genérico fazia o comprador não saber o que corrigir.
  it("devolve o texto da própria RPC em 22023", () => {
    expect(pgErrorMessage({ code: "22023", message: "Telefone inválido." })).toBe(
      "Telefone inválido.",
    );
    expect(pgErrorMessage({ code: "22023", message: "Limite de 20 itens por loja." })).toBe(
      "Limite de 20 itens por loja.",
    );
  });

  it("mantém o texto genérico quando a RPC não escreveu nada", () => {
    expect(pgErrorMessage({ code: "22023", message: "" })).toBe(
      "Requisição inválida. Verifique os dados enviados.",
    );
  });

  it("traduz os códigos conhecidos e usa o fallback sem erro", () => {
    expect(pgErrorMessage({ code: "42501", message: "x" })).toContain("Acesso negado");
    expect(pgErrorMessage(null)).toContain("Ocorreu um erro");
  });
});
