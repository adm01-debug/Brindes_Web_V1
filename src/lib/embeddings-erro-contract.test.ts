import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(resolve(process.cwd(), "src/lib/vector-search.functions.ts"), "utf8");

describe("reindexProductEmbeddings: leitura dos embeddings existentes", () => {
  it("nao descarta o erro da leitura de product_embeddings", () => {
    // Sem `error` capturado, a falha virava mapa vazio e reindexava tudo.
    expect(src).toContain("const { data: existing, error: existingError } = await supabaseAdmin");
  });

  it("para a reindexacao quando a leitura falha", () => {
    expect(src).toContain("if (existingError)");
    expect(src).toContain("Falha ao ler embeddings existentes");
  });

  it("continua comparando o conteudo gravado para pular o que nao mudou", () => {
    expect(src).toContain("contentByProduct.get(");
  });
});
