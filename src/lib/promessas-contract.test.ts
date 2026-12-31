import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const vender = ler("src/routes/vender.tsx");
const planos = ler("src/routes/planos.tsx");

describe("E011 — /vender e /planos so prometem o que o sistema entrega", () => {
  it("vender.tsx nao mostra numeros sem fonte nem 'clientes verificados'", () => {
    for (const proibido of [
      "+500",
      "+10.000",
      "+3.000",
      "40+",
      "verificados que compraram",
      "taxa de convers\u00e3o",
    ]) {
      expect(vender, proibido).not.toContain(proibido);
    }
  });

  it("planos.tsx e vender.tsx nao prometem e-mail, limites, CSV, analytics, kit patrocinado nem relatorio", () => {
    for (const [nome, texto] of [
      ["planos", planos],
      ["vender", vender],
    ] as const) {
      for (const proibido of [
        "por e-mail",
        "At\u00e9 20",
        "At\u00e9 100",
        "CSV",
        "Analytics",
        "patrocinados",
        "Relat\u00f3rios mensais",
      ]) {
        expect(texto, `${nome}: ${proibido}`).not.toContain(proibido);
      }
    }
  });

  it("as FAQs nao prometem cancelamento pelo painel nem prioridade em leads", () => {
    for (const texto of [vender, planos]) {
      expect(texto).not.toMatch(/cancele pelo pr\u00f3prio painel/i);
      expect(texto).not.toMatch(/prioridade em novos leads/i);
      expect(texto).not.toMatch(/topo das buscas/i);
    }
  });

  it("o que funciona continua prometido: selo, vitrine e prioridade nas listagens", () => {
    expect(planos).toContain("Prioridade nas listagens de empresas");
    expect(planos).toContain("Vitrine em destaque na home");
    expect(planos).toContain("Selo do plano ao lado do nome da empresa");
    expect(vender).toContain("aparecem antes das demais nas listagens de empresas");
  });
});
