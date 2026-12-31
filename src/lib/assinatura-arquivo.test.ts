import { describe, expect, it } from "vitest";
import { detectarTipoArquivo, validarArquivoEnviado } from "./assinatura-arquivo";

const b = (...v: number[]): Uint8Array<ArrayBuffer> => new Uint8Array(v);
const txt = (s: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array([...s].map((c) => c.charCodeAt(0)));

const AMOSTRAS: Array<[string, Uint8Array<ArrayBuffer>]> = [
  ["image/jpeg", b(0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46)],
  ["image/png", b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0)],
  ["image/gif", txt("GIF89a")],
  ["image/gif", txt("GIF87a")],
  [
    "image/webp",
    new Uint8Array([...txt("RIFF"), 1, 2, 3, 4, ...txt("WEBP")]) as Uint8Array<ArrayBuffer>,
  ],
  ["image/avif", new Uint8Array([0, 0, 0, 0x20, ...txt("ftypavif")]) as Uint8Array<ArrayBuffer>],
  ["application/pdf", txt("%PDF-1.7")],
];

describe("detectarTipoArquivo", () => {
  it("reconhece cada formato suportado pelos bytes iniciais", () => {
    for (const [esperado, amostra] of AMOSTRAS) {
      expect(detectarTipoArquivo(amostra)).toBe(esperado);
    }
  });

  it("HTML renomeado para .png volta como nulo", () => {
    expect(detectarTipoArquivo(txt("<!DOCTYPE html><script>alert(1)</script>"))).toBeNull();
  });

  it("bytes vazios ou curtos voltam como nulo", () => {
    expect(detectarTipoArquivo(b())).toBeNull();
    expect(detectarTipoArquivo(b(0xff, 0xd8))).toBeNull();
  });
});

describe("validarArquivoEnviado", () => {
  const imagens = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

  it("recusa HTML com nome .png e tipo image/png", async () => {
    const html = new Blob(["<html><script>alert(1)</script></html>"], { type: "image/png" });
    Object.defineProperty(html, "name", { value: "foto.png" });
    await expect(validarArquivoEnviado(html, imagens)).rejects.toThrow(/inválido/);
  });

  it("aceita arquivo mínimo de cada formato quando nome, MIME e bytes concordam", async () => {
    const nomes: Record<string, string> = {
      "image/jpeg": "a.jpg",
      "image/png": "a.png",
      "image/gif": "a.gif",
      "image/webp": "a.webp",
      "image/avif": "a.avif",
      "application/pdf": "a.pdf",
    };
    for (const [tipo, amostra] of AMOSTRAS) {
      const f = new Blob([amostra], { type: tipo });
      Object.defineProperty(f, "name", { value: nomes[tipo] });
      await expect(validarArquivoEnviado(f, [...imagens, "application/pdf"])).resolves.toBe(tipo);
    }
  });

  it("recusa quando o MIME declarado difere do conteúdo", async () => {
    const f = new Blob([AMOSTRAS[0][1]], { type: "image/png" });
    Object.defineProperty(f, "name", { value: "a.jpg" });
    await expect(validarArquivoEnviado(f, imagens)).rejects.toThrow(/diferente do tipo/);
  });

  it("recusa extensão que não corresponde ao conteúdo", async () => {
    const f = new Blob([AMOSTRAS[0][1]], { type: "image/jpeg" });
    Object.defineProperty(f, "name", { value: "a.png" });
    await expect(validarArquivoEnviado(f, imagens)).rejects.toThrow(/extensão/);
  });

  it("recusa PDF numa lista só de imagens", async () => {
    const f = new Blob([AMOSTRAS[6][1]], { type: "application/pdf" });
    Object.defineProperty(f, "name", { value: "a.pdf" });
    await expect(validarArquivoEnviado(f, imagens)).rejects.toThrow(/inválido/);
  });
});
