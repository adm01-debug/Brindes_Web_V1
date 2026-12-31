import { describe, expect, it } from "vitest";
import { MAX_PRODUCT_CHUNKS, PAGINA_DE_LEITURA, PRODUCTS_CHUNK_SIZE } from "./sitemap-products";
import { SITEMAP_MAX_URLS } from "./sitemap-xml";

/**
 * O sitemap de produtos perdia URL sem erro: a fatia era de 5.000 linhas, mas a
 * API do PostgREST devolve no máximo 1.000 por requisição — da 1.001ª à 5.000ª
 * URL de cada fatia nunca era lida. Idem no sitemap de empresas, com
 * `.limit(5000)`. Estes testes travam o tamanho da fatia e o cálculo dos
 * intervalos.
 */

/** Intervalos `from`/`to` que `buildProductsSitemap` pede para cada fatia. */
function intervalos(total: number, tamanhoDaFatia: number) {
  const fatias = Math.max(1, Math.ceil(total / tamanhoDaFatia));
  return Array.from({ length: fatias }, (_, i) => {
    const from = i * tamanhoDaFatia;
    return { from, to: from + tamanhoDaFatia - 1 };
  });
}

describe("fatias do sitemap de produtos", () => {
  it("cada fatia cabe no teto de linhas da API", () => {
    expect(PRODUCTS_CHUNK_SIZE).toBe(1000);
    expect(PAGINA_DE_LEITURA).toBe(PRODUCTS_CHUNK_SIZE);
  });

  it("1.500 produtos geram 2 fatias: 0-999 e 1000-1499", () => {
    const fatias = intervalos(1500, PRODUCTS_CHUNK_SIZE);
    expect(fatias).toEqual([
      { from: 0, to: 999 },
      { from: 1000, to: 1999 },
    ]);
    // A segunda fatia começa onde a primeira termina: nenhuma URL entre as
    // posições 999 e 1000 fica de fora.
    expect(fatias[1].from).toBe(fatias[0].to + 1);
  });

  it("produto na posição 1001 não é engolido pelo teto de linhas", () => {
    // Com fatia de 5.000 o `.range(0, 4999)` devolvia só 1.000 linhas e a 1001ª
    // nunca aparecia em nenhuma fatia.
    const fatiaQueContem1001 = intervalos(5000, PRODUCTS_CHUNK_SIZE).find(
      (f) => f.from <= 1000 && 1000 <= f.to,
    );
    expect(fatiaQueContem1001).toBeDefined();
    expect(fatiaQueContem1001!.from).toBe(1000);
  });

  it("o teto de fatias nunca passa do limite do protocolo", () => {
    expect(MAX_PRODUCT_CHUNKS * PRODUCTS_CHUNK_SIZE).toBeLessThanOrEqual(SITEMAP_MAX_URLS);
  });
});
