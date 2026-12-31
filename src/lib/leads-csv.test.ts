import { describe, expect, it } from "vitest";
import { buildLeadsCsv, LEADS_CSV_HEADER, type LeadCsvRow } from "./leads-csv";

const base: LeadCsvRow = {
  created_at: "2026-12-31T12:00:00.000Z",
  name: "Maria",
  email: "maria@exemplo.com",
  phone: "11999999999",
  quantity: 50,
  kind: "quote",
  product: { name: "Caneca" },
  statusLabel: "Novo",
  department: "Marketing",
  shipping_address: "Rua A, 10",
  shipping_city: "São Paulo",
  message: "Ol\u00e1, quero cota\u00e7\u00e3o",
};

describe("leads-csv", () => {
  it("neutraliza nome que parece fórmula", () => {
    const csv = buildLeadsCsv([{ ...base, name: "=1+1" }]);
    expect(csv).toContain(";'=1+1;");
    expect(csv).not.toMatch(/;=1\+1;/);
  });

  it("aspas em campo com ponto e vírgula", () => {
    const csv = buildLeadsCsv([{ ...base, name: "Silva; Junior" }]);
    expect(csv).toContain(';"Silva; Junior";');
  });

  it("cabeçalho com as 12 colunas, BOM e separador ;", () => {
    const csv = buildLeadsCsv([base]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const linha = csv.slice(1).split(/\r?\n/)[0];
    expect(linha.split(";")).toEqual([...LEADS_CSV_HEADER]);
    expect(linha.split(";")).toHaveLength(12);
    expect(csv).toContain(";Orçamento;Caneca;Novo;Marketing;Rua A, 10;São Paulo;");
  });

  it("neutraliza +, - e @ e preserva os demais campos", () => {
    const csv = buildLeadsCsv([
      { ...base, name: "+1", email: "x@y.com", message: "@cmd", shipping_city: "-1" },
      { ...base, name: "-2", kind: "sample", department: null },
    ]);
    const [, l1, l2] = csv.slice(1).split(/\r?\n/);
    expect(l1).toContain(";'+1;");
    expect(l1).toContain(";'@cmd");
    expect(l1).toContain(";'-1;");
    expect(l2).toContain(";Amostra;");
    expect(l2.split(";")).toHaveLength(12);
    expect(l2).toContain(";;");
  });
});
