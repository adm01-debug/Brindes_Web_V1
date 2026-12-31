import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * `notes` e `customer_notes` em `quote_cart_items` não são o mesmo campo, e
 * misturá-los perde dado de verdade:
 *
 * `AddToQuoteCartButton` grava em `notes` a referência de preço de tabela da
 * faixa escolhida ("Preço de tabela para a quantidade: R$ X/un.") — é o
 * vendedor vendo exatamente o que o comprador viu na vitrine. `customer_notes`
 * é o texto livre que o comprador escreve no carrinho (gravação, prazo, cor).
 *
 * O bug que isto trava: `QuoteCartDrawer` ligava o campo de texto do
 * comprador direto em `notes` — qualquer edição SOBRESCREVIA a referência de
 * preço, sem aviso, sem desfazer.
 */
describe("observação do carrinho de orçamento", () => {
  it("o drawer edita customer_notes, não notes", () => {
    const src = read("src/components/quote-cart-drawer.tsx");
    // O campo editável do comprador tem de ler/escrever customer_notes.
    expect(src).toMatch(/value=\{item\.customer_notes/);
    expect(src).toMatch(/updateNotes\(item\.product_id/);
    // `notes` (a referência automática) continua visível, só que como texto —
    // sem isso o comprador perde de vista o preço de tabela que o sistema
    // calculou.
    expect(src).toMatch(/item\.notes\s*&&/);
  });

  it("updateNotes grava em customer_notes, não em notes", () => {
    const src = read("src/hooks/use-quote-cart.ts");
    const inicio = src.indexOf("const updateNotes = useCallback(");
    expect(inicio, "updateNotes não encontrado").toBeGreaterThan(-1);
    const corpo = src.slice(inicio, src.indexOf("\n  );", inicio));
    expect(corpo).toMatch(/customer_notes:\s*clean/);
    expect(corpo).not.toMatch(/\bnotes:\s*clean\b/);
  });

  it("digitar uma observação não come o espaço entre as palavras", () => {
    const src = read("src/hooks/use-quote-cart.ts");
    const inicio = src.indexOf("const updateNotes = useCallback(");
    expect(inicio, "updateNotes não encontrado").toBeGreaterThan(-1);
    const corpo = src.slice(inicio, src.indexOf("\n  );", inicio));
    // O valor guardado tem de ser o texto digitado, não a versão aparada:
    // `customer_notes: notas.trim()` roda a cada tecla e transforma
    // "gravação a laser" em "gravaçãoalaser".
    expect(
      corpo,
      "updateNotes apara o texto a cada tecla: o comprador não consegue digitar espaço entre palavras",
    ).not.toMatch(/customer_notes:\s*\w+\.trim\(\)/);
    expect(corpo).toMatch(/customer_notes:\s*texto/);
    // O espaço das pontas continua saindo no que vai para o servidor.
    expect(corpo).toMatch(/customer_notes:\s*clean/);
    // E136: a gravação no servidor é adiada (600 ms por item), sem perder o
    // valor limpo nem mudar o limite de 500 caracteres.
    expect(corpo).toMatch(/agendar\(`notes:\$\{productId\}`/);
    expect(corpo).toMatch(/customer_notes:\s*clean,/);
    expect(corpo).toMatch(/\.slice\(0,\s*500\)/);
  });

  it("adicionar ao carrinho nunca inicia customer_notes com a nota automática", () => {
    const src = read("src/components/add-to-quote-cart-button.tsx");
    // `notes` (tierNote) e `customer_notes` têm de ser campos DISTINTOS na
    // chamada de `add()` — o comprador começa sem observação própria.
    expect(src).toMatch(/customer_notes:\s*null/);
  });
});
