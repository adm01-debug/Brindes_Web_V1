import { describe, expect, it } from "vitest";
import { parsePrecoBR, precoDoCampo, precoEntendidoBR, precoParaCampo } from "@/lib/preco";

describe("parsePrecoBR: ponto é separador de MILHAR", () => {
  /**
   * O bug da tarefa: `Number("1.500".replace(",", "."))` = 1.5. Um produto de
   * mil e quinhentos era publicado por R$ 1,50.
   */
  it("1.500 é mil e quinhentos (não um e meio)", () => {
    expect(parsePrecoBR("1.500")).toBe(1500);
  });

  it("1.500,50 é mil e quinhentos e cinquenta", () => {
    expect(parsePrecoBR("1.500,50")).toBe(1500.5);
  });

  it("1500,5 é mil e quinhentos e cinquenta", () => {
    expect(parsePrecoBR("1500,5")).toBe(1500.5);
  });

  it("1.234.567 vira 1234567", () => {
    expect(parsePrecoBR("1.234.567")).toBe(1234567);
  });

  it("1.234.567,89 vira 1234567,89", () => {
    expect(parsePrecoBR("1.234.567,89")).toBe(1234567.89);
  });
});

describe("parsePrecoBR: o resto dos formatos aceitos", () => {
  it("vírgula é decimal", () => {
    expect(parsePrecoBR("12,90")).toBe(12.9);
    expect(parsePrecoBR("0,5")).toBe(0.5);
    expect(parsePrecoBR("1500")).toBe(1500);
  });

  it("ponto com exatamente duas casas no fim continua sendo decimal (12.90)", () => {
    expect(parsePrecoBR("12.90")).toBe(12.9);
  });

  it("aceita símbolo de moeda, espaços e sinal negativo", () => {
    expect(parsePrecoBR(" R$ 1.500,50 ")).toBe(1500.5);
    expect(parsePrecoBR("-2,50")).toBe(-2.5);
  });

  it("vírgula com várias casas decimais é mantida (legado de 3 casas)", () => {
    expect(parsePrecoBR("9,995")).toBe(9.995);
  });

  it("zero digitado é zero", () => {
    expect(parsePrecoBR("0")).toBe(0);
  });
});

describe("parsePrecoBR: entrada ambígua vira NaN (a validação recusa)", () => {
  for (const ruim of ["", "   ", "abc", "12,34,56", "1.5.5", "1.500,5.0", "12,", "1.23.456"]) {
    it(`recusa ${JSON.stringify(ruim)}`, () => {
      expect(Number.isNaN(parsePrecoBR(ruim))).toBe(true);
    });
  }
});

describe("precoDoCampo: campo vazio é 'sem preço', não zero", () => {
  it("vazio vira null", () => {
    expect(precoDoCampo("")).toBeNull();
    expect(precoDoCampo("  ")).toBeNull();
  });

  it("texto inválido vira NaN", () => {
    expect(Number.isNaN(precoDoCampo("1,2,3") as number)).toBe(true);
  });

  it("milhar brasileiro passa", () => {
    expect(precoDoCampo("1.500")).toBe(1500);
  });
});

describe("precoParaCampo: valor do banco volta igual depois de passar pelo campo", () => {
  it("escreve no formato brasileiro, com duas casas", () => {
    expect(precoParaCampo(12.9)).toBe("12,90");
    expect(precoParaCampo(1500)).toBe("1500,00");
    expect(precoParaCampo(-2.5)).toBe("-2,50");
    expect(precoParaCampo("12.90")).toBe("12,90");
  });

  it("nulo vira campo vazio; zero continua zero", () => {
    expect(precoParaCampo(null)).toBe("");
    expect(precoParaCampo(undefined)).toBe("");
    expect(precoDoCampo(precoParaCampo(0))).toBe(0);
  });

  it("ida e volta sem perda: todos os centavos até R$ 200, negativos, extremos e 3 casas", () => {
    const valores = [1500.5, 99_999_999.99, 0.125, 12.345, 1234567.8];
    for (let c = 0; c <= 20_000; c++) valores.push(c / 100, -c / 100);
    const errados = valores.filter((v) => precoDoCampo(precoParaCampo(v)) !== v && v !== 0);
    expect(errados).toEqual([]);
  });
});

describe("precoEntendidoBR: o que a tela confirma antes de salvar", () => {
  it("mostra o valor em reais no formato brasileiro", () => {
    // Intl usa espaço não separável entre R$ e o número.
    expect((precoEntendidoBR("1.500") ?? "").replace(/\u00a0/g, " ")).toBe("R$ 1.500,00");
    expect((precoEntendidoBR("1.500,50") ?? "").replace(/\u00a0/g, " ")).toBe("R$ 1.500,50");
  });

  it("nada a confirmar quando o campo está vazio ou inválido", () => {
    expect(precoEntendidoBR("")).toBeNull();
    expect(precoEntendidoBR("1,2,3")).toBeNull();
  });
});
