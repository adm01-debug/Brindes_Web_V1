import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(process.cwd(), "src/hooks/use-quote-cart.ts"), "utf8");
const pontos = [
  "quote_cart_sync_init",
  "quote_cart_add_sync",
  "quote_cart_remove_sync",
  "quote_cart_qty_sync",
  "quote_cart_notes_sync",
  "quote_cart_clear_sync",
];

/** E131 (QUAL-06): os seis pontos de sincroniza\u00e7\u00e3o precisam avisar o comprador no mesmo catch. */
describe("contrato do aviso de carrinho s\u00f3 local (E131)", () => {
  it("s\u00e3o seis pontos de reportLovableError, cada um seguido do aviso", () => {
    expect(src.match(/reportLovableError\(err, \{ context: "quote_cart_/g)?.length).toBe(6);
    for (const p of pontos) {
      const re = new RegExp(
        `reportLovableError\\(err, \\{ context: "${p}" \\}\\);\\s*\\n\\s*avisarCarrinhoSoLocal\\(\\);`,
      );
      expect(src, p).toMatch(re);
    }
  });

  it("aviso usa toast do sonner com id fixo e limite de um por sequ\u00eancia", () => {
    // E133: o estado unico do carrinho vive em quote-cart-cache.ts
    const cache = readFileSync(resolve(process.cwd(), "src/hooks/quote-cart-cache.ts"), "utf8");
    expect(cache).toMatch(/import \{ toast \} from "sonner";/);
    expect(cache).toMatch(/toast\.warning\(/);
    expect(cache).toMatch(/if \(syncAvisoVisivel\) return;/);
    expect(cache).toMatch(/id: SYNC_AVISO_ID/);
  });
});
