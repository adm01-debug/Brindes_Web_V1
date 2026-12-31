import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chavesImpactadasPorKit } from "./kit-admin-cache";

describe("cache do admin de kits (E076)", () => {
  it("invalida a chave que a vitrine do kit consulta e não a antiga", () => {
    const chaves = chavesImpactadasPorKit("boas-vindas").map((c) => c.join(":"));
    expect(chaves).toContain("kit-items");
    expect(chaves).toContain("kit:boas-vindas");
    expect(chaves).toContain("kits-active");
    expect(chaves).not.toContain("kit-detail");
  });

  it("sem slug não inventa chave de kit", () => {
    const chaves = chavesImpactadasPorKit().map((c) => c.join(":"));
    expect(chaves).toEqual(["admin-kits", "kits-active", "kit-items"]);
  });

  it("a tela do admin usa a função e não sobrou a chave antiga no código", () => {
    const painel = readFileSync(
      join(process.cwd(), "src/routes/_authenticated/painel.admin.kits.tsx"),
      "utf8",
    );
    expect(painel).toContain("chavesImpactadasPorKit");
    expect(painel).not.toContain('["kit-detail"]');
    const vitrine = readFileSync(join(process.cwd(), "src/routes/kit.$slug.tsx"), "utf8");
    expect(vitrine).toContain('queryKey: ["kit-items", kitId]');
  });
});
