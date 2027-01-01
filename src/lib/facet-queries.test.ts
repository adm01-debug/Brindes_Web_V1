import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * E135: a lista de uma vitrine ordenava s? por `product.name`. Produtos
 * hom?nimos empatavam em ordem arbitr?ria no banco e podiam trocar de p?gina
 * entre uma consulta e outra ? produto repetido numa, sumido na outra.
 * A ordem agora tem chave de desempate total: nome + product_id.
 */
describe("pagina??o da vitrine por faceta (E135)", () => {
  const src = read("src/lib/facet-queries.ts");

  it("ordena por nome e desempata por product_id", () => {
    const a = src.indexOf('.order("name", { referencedTable: "product", ascending: true })');
    const b = src.indexOf('.order("product_id"');
    expect(a).toBeGreaterThan(-1);
    expect(b).toBeGreaterThan(a);
    expect(src.slice(b, b + 80)).toMatch(/ascending: true/);
    // O desempate fica antes do range (sen\u00e3o a p\u00e1gina sai sem ele).
    const c = src.indexOf(".range(from, to)", b);
    expect(c).toBeGreaterThan(b);
    expect(c - b).toBeLessThan(120);
  });

  it("os filtros de publicação continuam antes da ordenação (ou delegados ao SSOT)", () => {
    const inicio = src.indexOf("export const facetProductsQO");
    expect(inicio).toBeGreaterThan(-1);
    const corpo = src.slice(inicio, src.indexOf("const items = (data", inicio));
    // E155: o filtro virou `aplicarFiltroPublico(consulta, "product.")`, chamado
    // DEPOIS de `.order`/`.range` (o builder continua o mesmo). A ordem no
    // arquivo muda, então a checagem passa a ser: ou os `.eq` explícitos vêm
    // antes da ordenação, ou o filtro é delegado ao SSOT em product-queries.
    const nome = corpo.indexOf('.order("name"');
    expect(nome).toBeGreaterThan(-1);
    const delegado = corpo.includes('aplicarFiltroPublico(consulta, "product.")');
    for (const filtro of [
      '.eq("product.is_active", true)',
      '.is("product.deleted_at", null)',
      '.eq("product.moderation_status", "approved")',
      '.eq("product.company.status", "approved")',
    ]) {
      const pos = corpo.indexOf(filtro);
      if (pos === -1) {
        expect(delegado, filtro).toBe(true);
        continue;
      }
      expect(pos, filtro).toBeLessThan(nome);
    }
  });

  it("a chave de desempate \u00e9 a coluna da pr\u00f3pria tabela product_facets", () => {
    // product_facets(product_id, term_id) com PK (product_id, term_id); o
    // \u00edndice idx_product_facets_term \u00e9 (term_id, product_id).
    expect(src).toMatch(/\.from\("product_facets"\)/);
    expect(src).toMatch(/\.eq\("term_id", termId\)/);
  });
});
