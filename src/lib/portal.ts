import { supabase } from "@/integrations/supabase/client";

/**
 * Retorna a URL pública ou assinada para exibir um arquivo do storage.
 * Como os buckets são privados nesse workspace, usa signed URL de longa duração.
 */
export async function getSignedUrl(bucket: string, path: string, expiresIn = 60 * 60 * 24 * 7) {
  if (!path) return null;
  // Path pode vir já como URL completa (backward compat)
  if (path.startsWith("http")) return path;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error) return null;
  return data.signedUrl;
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;

/**
 * Upload de arquivo. Path recomendado: `${companyId}/${filename}`.
 * Valida tamanho e MIME antes de enviar.
 */
export async function uploadFile(bucket: string, path: string, file: File) {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`Arquivo excede o limite de ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  }
  if (!ALLOWED_IMAGE_MIME.includes(file.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
    throw new Error("Formato não suportado. Use JPG, PNG, WebP, AVIF ou GIF.");
  }
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: true,
    contentType: file.type,
    cacheControl: "3600",
  });
  if (error) throw error;
  return path;
}

export async function deleteFile(bucket: string, path: string) {
  if (!path || path.startsWith("http")) return;
  await supabase.storage.from(bucket).remove([path]);
}

export function formatBRL(value: number | null | undefined) {
  if (value == null) return null;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * URL estável e SSR-safe para uma imagem de storage.
 *
 * Síncrona (não assina nada, aponta para o proxy `/i/`): pode ser usada direto no
 * `src` de uma <img> durante o SSR. O redirect assinado é resolvido pela rota
 * `/i/$` no servidor (ver src/routes/i.$.ts) e cacheado na borda.
 *
 * @param width Largura desejada em px. Precisa estar na allow-list da rota
 * (160, 240, 320, 400, 640, 800, 1200, 1600); valores fora dela são ignorados
 * pelo servidor e o original é servido.
 */
export function mediaUrl(
  bucket: string,
  path: string | null | undefined,
  width?: number,
): string | null {
  if (!path) return null;
  // Backward compat: registros antigos podem guardar a URL completa.
  if (path.startsWith("http")) return path;
  const encoded = path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const query = width ? `?w=${width}` : "";
  return `/i/${bucket}/${encoded}${query}`;
}

/** Larguras padrão para grades de catálogo (2 col mobile → 4 col desktop). */
export const CARD_IMAGE_WIDTHS = [240, 400, 640, 800] as const;

/**
 * `srcset` responsivo apontando para o proxy de mídia. Retorna `null` quando
 * o path é externo (URL completa), caso em que não há variantes a oferecer.
 */
export function mediaSrcSet(
  bucket: string,
  path: string | null | undefined,
  widths: readonly number[] = CARD_IMAGE_WIDTHS,
): string | null {
  if (!path || path.startsWith("http")) return null;
  return widths.map((w) => `${mediaUrl(bucket, path, w)} ${w}w`).join(", ");
}
