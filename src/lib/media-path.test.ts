import { describe, expect, it } from "vitest";
import { isSafeObjectPath } from "./media-path";

describe("isSafeObjectPath", () => {
  it.each([
    "produto.jpg",
    "7f3e/capa.jpg",
    "7f3e/logo-2026.webp",
    "empresa/banner (1).png",
    "pasta/foto..jpg",
    "pasta/..oculto.jpg",
    "50%off.jpg",
    "ação-promocional.jpg",
    "a/b/c/d/e.avif",
  ])("aceita chave legítima %s", (p) => {
    expect(isSafeObjectPath(p)).toBe(true);
  });

  it.each([
    ["../segredo.jpg", "traversal direto"],
    ["a/../../etc/passwd", "traversal no meio"],
    ["a/..", "traversal no fim"],
    ["..", "só traversal"],
    ["./a.jpg", "segmento ponto"],
    ["a/./b.jpg", "ponto no meio"],
    ["..\\segredo.jpg", "traversal com barra invertida"],
    ["a\\..\\b", "barra invertida no meio"],
    ["/absoluto.jpg", "caminho absoluto"],
    ["a//b.jpg", "segmento vazio"],
    ["", "vazio"],
  ])("rejeita %s (%s)", (p) => {
    expect(isSafeObjectPath(p)).toBe(false);
  });

  it("rejeita caractere de controle", () => {
    expect(isSafeObjectPath("a\u0000.jpg")).toBe(false);
    expect(isSafeObjectPath("a\n/b.jpg")).toBe(false);
    expect(isSafeObjectPath("a\t.jpg")).toBe(false);
  });

  it("rejeita chave absurdamente longa", () => {
    expect(isSafeObjectPath("a".repeat(1100))).toBe(false);
  });

  /**
   * Regressão específica: a validação antiga usava `path.includes("..")`, que
   * rejeitava nome de arquivo legítimo com dois pontos seguidos.
   */
  it("não confunde nome de arquivo com dois pontos com traversal", () => {
    expect(isSafeObjectPath("catalogo..2026.pdf")).toBe(true);
    expect(isSafeObjectPath("7f3e/foto..final.jpg")).toBe(true);
  });
});
