import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  mergeSemanticResults,
  semanticHydrateArgs,
  SEMANTIC_HYDRATE_MAX,
  type SearchRpcRow,
} from "@/lib/search-queries";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const row = (id: string) => ({ id, name: `Produto ${id}` }) as unknown as SearchRpcRow;

/**
 * E134: a reidrata??o da busca sem?ntica pedia a p?gina 1 de search_products
 * sem `_ids` e cruzava depois. A RPC devolve no m?ximo 60 linhas do cat?logo
 * inteiro ? acima de 60 produtos, os acertos vetoriais fora dos 60 primeiros
 * sumiam sem erro nenhum.
 */
describe("busca sem?ntica (E134)", () => {
  it("a hidrata??o pede o recorte _ids com os acertos e _page_size = quantidade", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `id-${i + 1}`);
    const args = semanticHydrateArgs(ids);
    expect(args._ids).toEqual(ids);
    expect(args._page_size).toBe(12);
    expect(args._page).toBe(1);
  });

  it("_page_size respeita o teto da RPC (60) e nunca vai a zero", () => {
    const muitos = Array.from({ length: 200 }, (_, i) => `id-${i}`);
    expect(semanticHydrateArgs(muitos)._page_size).toBe(SEMANTIC_HYDRATE_MAX);
    expect(SEMANTIC_HYDRATE_MAX).toBe(60);
    expect(semanticHydrateArgs([])._page_size).toBe(1);
  });

  it("a chamada real a search_products na busca sem?ntica leva _ids", () => {
    const src = read("src/lib/search-queries.ts");
    const inicio = src.indexOf("export const semanticProductsQO");
    const corpo = src.slice(inicio, src.indexOf("export function mergeSemanticResults", inicio));
    expect(corpo).toMatch(/supabase\.rpc\(\s*"search_products",\s*semanticHydrateArgs\(hits\.map/);
    // N?o pode voltar a pedir a p?gina solta sem _ids.
    expect(corpo).not.toMatch(/_page_size:\s*24/);
  });

  it("merge com textual vazia devolve os acertos vetoriais na ordem do vetor", () => {
    const semantic = [row("c"), row("a"), row("b")];
    expect(mergeSemanticResults([], semantic).map((r) => r.id)).toEqual(["c", "a", "b"]);
  });

  it("merge com textual preenchida mant?m a textual e acrescenta s? o que falta", () => {
    const merged = mergeSemanticResults([row("a"), row("x")], [row("b"), row("a")]);
    expect(merged.map((r) => r.id)).toEqual(["a", "x", "b"]);
  });

  it("sem acerto vetorial, devolve a textual", () => {
    const textual = [row("a")];
    expect(mergeSemanticResults(textual, [])).toBe(textual);
  });
});
