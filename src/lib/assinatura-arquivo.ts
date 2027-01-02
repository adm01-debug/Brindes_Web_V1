/**
 * Reconhece o tipo real de um arquivo pelos primeiros bytes (assinatura
 * binária), sem confiar no nome nem no `file.type` informado pelo navegador.
 *
 * Um HTML renomeado para `.png` com `type: "image/png"` passa por qualquer
 * checagem que só olhe nome/MIME. Aqui ele volta como `null` e é recusado.
 */

export type TipoArquivoReconhecido =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif"
  | "image/gif"
  | "application/pdf";

/** Bytes necessários para reconhecer todos os formatos suportados. */
export const BYTES_ASSINATURA = 32;

function ascii(bytes: Uint8Array, inicio: number, texto: string): boolean {
  if (bytes.length < inicio + texto.length) return false;
  for (let i = 0; i < texto.length; i++) {
    if (bytes[inicio + i] !== texto.charCodeAt(i)) return false;
  }
  return true;
}

function iniciaCom(bytes: Uint8Array, assinatura: number[]): boolean {
  if (bytes.length < assinatura.length) return false;
  return assinatura.every((b, i) => bytes[i] === b);
}

/** Devolve o tipo real reconhecido ou `null` se não for um formato suportado. */
export function detectarTipoArquivo(
  bytes: Uint8Array<ArrayBufferLike>,
): TipoArquivoReconhecido | null {
  // JPEG: FF D8 FF
  if (iniciaCom(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (iniciaCom(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // GIF: "GIF87a" ou "GIF89a"
  if (ascii(bytes, 0, "GIF87a") || ascii(bytes, 0, "GIF89a")) return "image/gif";
  // PDF: "%PDF-"
  if (ascii(bytes, 0, "%PDF-")) return "application/pdf";
  // WebP: "RIFF" ???? "WEBP"
  if (ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WEBP")) return "image/webp";
  // AVIF: caixa ISO BMFF com marca "avif" ou "avis" no offset 8 (ou 4 no caso de ftyp estendido).
  if (ascii(bytes, 4, "ftyp") && (ascii(bytes, 8, "avif") || ascii(bytes, 8, "avis"))) {
    return "image/avif";
  }
  return null;
}

const EXTENSOES: Record<TipoArquivoReconhecido, readonly string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/avif": ["avif"],
  "image/gif": ["gif"],
  "application/pdf": ["pdf"],
};

/**
 * Confere nome (extensão), MIME declarado e bytes. Devolve o tipo real quando
 * os três concordam e o formato está em `aceitos`; caso contrário lança Error
 * com mensagem clara para a tela.
 */
export async function validarArquivoEnviado(
  file: Blob & { name?: string; type?: string },
  aceitos: readonly string[],
  bytes?: Uint8Array<ArrayBufferLike>,
): Promise<TipoArquivoReconhecido> {
  const lidos = bytes ?? new Uint8Array(await file.slice(0, BYTES_ASSINATURA).arrayBuffer());
  const real = detectarTipoArquivo(lidos);
  const declarado = (file.type || "").toLowerCase().split(";")[0].trim();
  if (!real || !aceitos.includes(real)) {
    throw new Error(
      "Arquivo inválido: o conteúdo não corresponde a uma imagem ou PDF aceito. Envie " +
        formatosLegiveis(aceitos) +
        ".",
    );
  }
  if (declarado && declarado !== real) {
    throw new Error(
      `Arquivo inválido: o conteúdo é ${real}, diferente do tipo informado (${declarado}).`,
    );
  }
  const nome = (file.name ?? "").toLowerCase();
  if (nome.includes(".")) {
    const ext = nome.split(".").pop() ?? "";
    if (!EXTENSOES[real].includes(ext)) {
      throw new Error(
        `Arquivo inválido: a extensão ".${ext}" não corresponde ao conteúdo (${real}).`,
      );
    }
  }
  return real;
}

function formatosLegiveis(aceitos: readonly string[]): string {
  const nomes: Record<string, string> = {
    "image/jpeg": "JPG",
    "image/png": "PNG",
    "image/webp": "WebP",
    "image/avif": "AVIF",
    "image/gif": "GIF",
    "application/pdf": "PDF",
  };
  return aceitos.map((a) => nomes[a] ?? a).join(", ");
}
