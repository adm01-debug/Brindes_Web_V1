import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isUuid } from "./uuid";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

/*
 * Avisos de avaliação e links antigos usam `/empresa/<id>` (trigger
 * `notify_new_review`). A p?gina busca por slug e respondia "empresa n?o
 * encontrada". Corrigir s? a trigger n?o consertaria os avisos j? gravados,
 * ent?o a rota precisa aceitar o UUID e redirecionar.
 */
describe("empresa por id redireciona para o slug", () => {
  const rota = ler("src/routes/empresa.$slug.tsx");
  const consultas = ler("src/lib/company-queries.ts");

  it("o loader trata o par?metro UUID antes de buscar por slug", () => {
    expect(rota).toMatch(/if \(isUuid\(params\.slug\)\) \{/);
    expect(rota).toMatch(/throw redirect\(\{[\s\S]{0,120}params: \{ slug: companyById\.slug \}/);
    // Depois do redirecionamento o caminho por slug continua intacto (404).
    expect(rota).toContain(
      "const company = await context.queryClient.ensureQueryData(companyQueryOptions(params.slug));",
    );
    expect(rota).toContain("if (!company) throw notFound();");
  });

  it("UUID usa a mesma lista de colunas p?blicas, nunca select(*)", () => {
    expect(consultas).toContain('.eq(porId ? "id" : "slug"');
    expect(consultas).toContain("COMPANY_PUBLIC_SELECT");
    // O helper usa a lista branca; o `select("*")` proibido ? o da tabela.
    expect(consultas).not.toContain('.from("companies").select("*")');
    expect(rota).toContain("COMPANY_PUBLIC_FIELDS");
  });

  it("o helper decide por formato, n?o por tentativa de consulta", () => {
    const uuid = "2b1c3d4e-5f60-4712-8a9b-0c1d2e3f4a5b";
    expect(isUuid(uuid)).toBe(true);
    expect(isUuid("promo-brindes")).toBe(false);
    expect(consultas).toContain("const porId = isUuid(slugOrId);");
  });
});
