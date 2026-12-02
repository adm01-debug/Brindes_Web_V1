import { describe, expect, it } from "vitest";
import { adminGateLoading } from "./admin-gate";

describe("adminGateLoading", () => {
  /**
   * O caso que quebrava: primeiro render, sessão ainda sendo resolvida. A query
   * de admin está desabilitada e, no react-query v5, uma query desabilitada tem
   * `isLoading === false` — então o componente concluía "não é admin" e
   * redirecionava para /painel antes de verificar qualquer coisa.
   */
  it("está carregando enquanto a sessão não resolve", () => {
    expect(adminGateLoading({ authLoading: true, hasUser: false, queryPending: true })).toBe(true);
    expect(adminGateLoading({ authLoading: true, hasUser: true, queryPending: true })).toBe(true);
    // Mesmo que a query reporte não-pendente por estar desabilitada:
    expect(adminGateLoading({ authLoading: true, hasUser: false, queryPending: false })).toBe(true);
  });

  it("está carregando enquanto a verificação de papel não respondeu", () => {
    expect(adminGateLoading({ authLoading: false, hasUser: true, queryPending: true })).toBe(true);
  });

  it("terminou quando a verificação respondeu", () => {
    expect(adminGateLoading({ authLoading: false, hasUser: true, queryPending: false })).toBe(
      false,
    );
  });

  it("não trava a tela quando não há usuário (o guard da rota já redireciona)", () => {
    expect(adminGateLoading({ authLoading: false, hasUser: false, queryPending: true })).toBe(
      false,
    );
    expect(adminGateLoading({ authLoading: false, hasUser: false, queryPending: false })).toBe(
      false,
    );
  });
});
