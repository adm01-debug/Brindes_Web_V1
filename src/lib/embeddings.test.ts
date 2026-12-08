import { describe, expect, it } from "vitest";
import { EMBEDDING_DIMENSIONS, embedText, normalizeForEmbedding } from "./embeddings";

/** Cosseno — mesma métrica que a RPC `match_products` usa (`<=>`). */
function cosseno(a: number[], b: number[]): number {
  let produto = 0;
  for (let i = 0; i < a.length; i += 1) produto += a[i] * b[i];
  return produto;
}

describe("embedding lexical determinístico", () => {
  it("gera vetor unitário na dimensão do schema", () => {
    const vetor = embedText("caneca de cerâmica");
    expect(vetor).toHaveLength(EMBEDDING_DIMENSIONS);

    const norma = Math.sqrt(vetor.reduce((acc, v) => acc + v * v, 0));
    expect(norma).toBeCloseTo(1, 6);
  });

  it("é determinístico: mesmo texto, mesmo vetor", () => {
    expect(embedText("squeeze inox")).toEqual(embedText("squeeze inox"));
  });

  it("ignora acento e caixa", () => {
    expect(normalizeForEmbedding("CERÂMICA Metalúrgica")).toBe("ceramica metalurgica");
    expect(embedText("Caneca")).toEqual(embedText("caneca"));
  });

  it("texto vazio não quebra (vetor zerado)", () => {
    expect(embedText("").every((v) => v === 0)).toBe(true);
    expect(embedText("   ").every((v) => v === 0)).toBe(true);
  });

  it("ordena por relevância: texto parecido fica acima de texto sem relação", () => {
    const consulta = embedText("caneca de porcelana branca");
    const parecido = cosseno(consulta, embedText("Caneca Porcelana Branca 350ml"));
    const semRelacao = cosseno(consulta, embedText("guarda-chuva transparente"));

    expect(parecido).toBeGreaterThan(0.5);
    expect(parecido).toBeGreaterThan(semRelacao);
  });
});
