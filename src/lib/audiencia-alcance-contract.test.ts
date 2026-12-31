import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { avisoDeInicioDoHistorico, inicioDoHistoricoPara } from "@/hooks/use-audiencia-historico";

/**
 * E124 (NEG-12): as quatro telas de audiência oferecem janela de 12 meses, mas
 * o histórico de `product_views` é mais curto que isso — a rotina de expurgo
 * apagava o que passasse de 90 dias até a pausa de 26/12/2026. Sem aviso, o
 * número era lido como "o ano inteiro".
 *
 * Ambiente de teste é `node` (sem DOM): as telas são verificadas pelo texto do
 * arquivo, como nos outros contratos de tela do projeto.
 */

const HISTORICO = "2026-12-08T22:12:20.337829Z";
const AGORA = new Date("2026-12-15T12:00:00Z");

const TELAS = [
  "src/routes/_authenticated/painel.produtos.index.tsx",
  "src/routes/_authenticated/painel.produtos.$id.editar.tsx",
  "src/routes/_authenticated/painel.admin.produtos.tsx",
  "src/routes/_authenticated/painel.admin.empresas.$id.tsx",
] as const;

describe("aviso de início do histórico de audiência", () => {
  it("avisa quando a janela pedida é maior que o histórico", () => {
    expect(inicioDoHistoricoPara(365, HISTORICO, AGORA)).toBe("08/12/2026");
    expect(avisoDeInicioDoHistorico(365, HISTORICO, AGORA)).toBe("dados a partir de 08/12/2026");
  });

  it("não avisa quando a janela cabe inteira no histórico", () => {
    expect(avisoDeInicioDoHistorico(5, HISTORICO, AGORA)).toBeNull();
    expect(avisoDeInicioDoHistorico(0, HISTORICO, AGORA)).toBeNull();
    // Janela de uma hora, coberta pela visita mais antiga de 08/12.
    expect(avisoDeInicioDoHistorico(1 / 24, HISTORICO, AGORA)).toBeNull();
  });

  it("avisa na fronteira: 24 dias de histórico já não cobrem 30 dias", () => {
    const agora = new Date("2027-01-01T22:12:20Z");
    expect(avisoDeInicioDoHistorico(30, HISTORICO, agora)).toBe("dados a partir de 08/12/2026");
  });

  it("não avisa sem histórico medido (RPC falhou ou tabela vazia)", () => {
    expect(avisoDeInicioDoHistorico(365, null, AGORA)).toBeNull();
    expect(avisoDeInicioDoHistorico(365, undefined, AGORA)).toBeNull();
  });

  it("não inventa data com valor inválido nem com data no futuro", () => {
    expect(avisoDeInicioDoHistorico(365, "ontem", AGORA)).toBeNull();
    expect(avisoDeInicioDoHistorico(365, "2027-06-01T00:00:00Z", AGORA)).toBeNull();
  });

  it("não quebra com janela inválida", () => {
    expect(avisoDeInicioDoHistorico(Number.NaN, HISTORICO, AGORA)).toBeNull();
  });
});

describe("as quatro telas de audiência mostram de quando são os dados", () => {
  it.each(TELAS)("%s usa o aviso e a RPC do histórico", (caminho) => {
    const fonte = readFileSync(caminho, "utf8");
    expect(fonte).toContain("useAudienciaHistorico");
    expect(fonte).toContain("avisoDeInicioDoHistorico");
    expect(fonte).toContain("avisoHistorico");
    // O texto do aviso mora no módulo compartilhado; a tela só o renderiza.
    expect(fonte).toMatch(/\{avisoHistorico && \(/);
  });

  it.each(TELAS)("%s mantém a opção de 12 meses", (caminho) => {
    const fonte = readFileSync(caminho, "utf8");
    expect(fonte).toMatch(/365[^0-9]/);
  });
});
