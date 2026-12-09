/**
 * Converte uma URL pública de vídeo em uma URL de embed segura.
 * Retorna `null` quando o provedor não é reconhecido — nunca fazemos embed
 * de host arbitrário (evita iframe de origem não confiável / XSS via srcdoc).
 */
export function toEmbedUrl(raw: string): { kind: "youtube" | "vimeo"; url: string } | null {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube: watch?v=ID | youtu.be/ID | /embed/ID | /shorts/ID
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    const v = parsed.searchParams.get("v");
    const pathId = parsed.pathname.match(/^\/(?:embed|shorts|v)\/([\w-]{6,})/)?.[1];
    const id = v && /^[\w-]{6,}$/.test(v) ? v : pathId;
    if (id) return { kind: "youtube", url: `https://www.youtube-nocookie.com/embed/${id}` };
    return null;
  }
  if (host === "youtu.be") {
    const id = parsed.pathname.slice(1).match(/^[\w-]{6,}$/)?.[0];
    if (id) return { kind: "youtube", url: `https://www.youtube-nocookie.com/embed/${id}` };
    return null;
  }

  // Vimeo: vimeo.com/ID
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parsed.pathname.match(/(\d{6,})/)?.[1];
    if (id) return { kind: "vimeo", url: `https://player.vimeo.com/video/${id}` };
    return null;
  }

  return null;
}
