import { describe, expect, it, vi, afterEach } from "vitest";
import { dataNoFusoSP, fimDoDiaSP, isFeatured, planLabel } from "./plan";

afterEach(() => {
  vi.useRealTimers();
});

describe("selo de destaque respeita a validade", () => {
  it("plano vencido ontem n?o ? destaque", () => {
    vi.setSystemTime(new Date("2026-02-01T12:00:00-03:00"));
    const ontem = new Date("2026-01-31T23:59:59-03:00").toISOString();
    expect(isFeatured("pro", ontem)).toBe(false);
    expect(isFeatured("premium", ontem)).toBe(false);
  });

  it("plano que vence hoje ainda ? destaque at? o fim do dia", () => {
    vi.setSystemTime(new Date("2026-02-01T12:00:00-03:00"));
    expect(isFeatured("pro", fimDoDiaSP("2026-02-01"))).toBe(true);
  });

  it("free nunca ? destaque, mesmo com validade futura", () => {
    expect(isFeatured("free", "2099-01-01T00:00:00.000Z")).toBe(false);
  });
});

describe("data de validade no fuso de S?o Paulo", () => {
  it("31/01 gravado volta como 31/01 (n?o como 01/02 do UTC)", () => {
    const gravado = fimDoDiaSP("2026-01-31")!;
    expect(gravado).toBe("2026-02-01T02:59:59.000Z");
    expect(dataNoFusoSP(gravado)).toBe("2026-01-31");
  });

  it("ida e volta preserva qualquer dia do ano", () => {
    for (const dia of ["2026-03-01", "2026-06-30", "2026-12-31", "2027-01-01"]) {
      expect(dataNoFusoSP(fimDoDiaSP(dia)!)).toBe(dia);
    }
  });

  it("valor inv?lido ou vazio vira string vazia, sem estourar", () => {
    expect(dataNoFusoSP(null)).toBe("");
    expect(dataNoFusoSP("")).toBe("");
    expect(dataNoFusoSP("n?o ? data")).toBe("");
    expect(fimDoDiaSP("")).toBeNull();
    expect(fimDoDiaSP("31/01/2026")).toBeNull();
  });
});

describe("r?tulo do plano", () => {
  it("nunca mostra o valor cru em mai?scula", () => {
    expect(planLabel("pro")).toBe("Pro");
    expect(planLabel("premium")).toBe("Premium");
    expect(planLabel("free")).toBe("");
    expect(planLabel(null)).toBe("");
  });
});
