import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

/**
 * E127 (DAD-05): excluir produto era um caminho sem volta pela interface — o
 * produto saía da lista (`deleted_at IS NULL`) e nada o trazia de volta, embora
 * o banco guardasse tudo. A tela agora tem a aba "Excluídos" com "Restaurar".
 *
 * A policy "Owners can view their own products" lê a linha mesmo com
 * `deleted_at` preenchido, e `products_guard_owner_update` não restringe essa
 * coluna: por isso a etapa é só de tela, sem migration.
 *
 * Ambiente de teste é `node` (sem DOM): o contrato é verificado no texto da
 * tela, como nos outros contratos de rota do projeto.
 */

const TELA = "src/routes/_authenticated/painel.produtos.index.tsx";

describe("produtos excluídos são recuperáveis pela tela", () => {
  const fonte = readFileSync(TELA, "utf8");

  it("a lista não esconde mais os excluídos no SQL: o recorte é na tela", () => {
    expect(fonte).not.toContain('.is("deleted_at", null)');
    expect(fonte).toContain("deleted_at, product_images(url, sort_order)");
    expect(fonte).toContain("p.deleted_at !== null");
    expect(fonte).toContain("p.deleted_at === null");
  });

  it("restaurar grava `deleted_at: null` e confere a linha afetada", () => {
    expect(fonte.match(/deleted_at: null/g)?.length).toBe(1);
    expect(fonte).toContain("const restaurar = async (id: string) => {");
    // `.select("id")` separa "gravou" de "a RLS filtrou a linha".
    expect(fonte).toContain(
      '.update({ deleted_at: null })\n      .eq("id", id)\n      .eq("company_id", companyId!)\n      .select("id")',
    );
    expect(fonte).toContain("Restauração não aplicada");
  });

  it("excluir também é escopado por empresa e conferido", () => {
    expect(fonte).toContain("Remoção não aplicada");
    expect(fonte).toContain(".update({ deleted_at: new Date().toISOString() })");
  });

  it("a aba Excluídos mostra contagem e o botão Restaurar", () => {
    expect(fonte).toContain("excluidos.length");
    expect(fonte).toContain("onRestore={restaurar}");
    expect(fonte).toContain("onClick={() => onRestore(product.id)}");
    expect(fonte).toContain("Restaurar");
    expect(fonte).toContain("Produtos removidos que podem voltar ao catálogo");
  });

  it("o aviso de exclusão não promete prazo (D31: guarda para sempre)", () => {
    expect(fonte).toContain("vai para a aba Excluídos");
    expect(fonte).toContain("restaurá-lo a qualquer momento");
    expect(fonte).not.toMatch(/removid[oa] (após|depois de) \d+ dias/i);
    expect(fonte).not.toMatch(/expurg\w+ \d+ dias/i);
  });

  it("a aba vazia tem estado próprio em vez de dizer que não há produto nenhum", () => {
    expect(fonte).toContain("Nenhum produto excluído");
    expect(fonte).toContain("Voltar para meus produtos");
  });
});
