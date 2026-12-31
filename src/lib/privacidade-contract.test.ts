import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("E012 — secao 6 de /privacidade diz o que o banco cumpre", () => {
  const priv = ler("src/routes/privacidade.tsx");
  const inicio = priv.indexOf("6. Reten");
  const secao6 = priv.slice(inicio, priv.indexOf("7. Seus direitos"));

  it("nao promete mais prazos que os expurgos pausados nao cumprem", () => {
    expect(secao6).not.toContain("24 meses");
    expect(secao6).not.toContain("180 dias");
  });

  it("cobre os dados pedidos no checklist: conversas, perguntas e carrinho", () => {
    for (const dado of ["conversas", "perguntas", "carrinhos", "leads", "seguran"]) {
      expect(secao6).toContain(dado);
    }
  });

  it("registra que os historicos ficam guardados (decisao de 26/12 documentada no ROADMAP)", () => {
    const roadmap = ler("docs/ROADMAP.md");
    expect(roadmap).toContain("n\u00e3o criar reten\u00e7\u00e3o nova");
    expect(secao6).toMatch(/guardados para auditoria/);
  });
});
