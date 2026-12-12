/**
 * Impressão digital do visitante para deduplicar visualização de produto.
 *
 * O IP cru é dado pessoal e não pode ir para a tabela: `product_views` é
 * legível por admin e por dono de empresa. Guardamos só um hash com salt.
 *
 * Sem salt, o hash seria reversível por força bruta — o espaço de IPv4 é
 * pequeno o bastante para uma tabela pré-computada resolver em segundos. Por
 * isso o salt vem de `PRODUCT_VIEW_SALT`; o valor de reserva só existe para o
 * ambiente local não quebrar, e deixa o hash atrelado ao domínio (não a um
 * segredo) quando a variável não está configurada.
 */

const FALLBACK_SALT = "brindeshub.product_views.v1";

export async function hashIp(ip: string, salt?: string): Promise<string> {
  const s = salt ?? process.env.PRODUCT_VIEW_SALT ?? FALLBACK_SALT;
  const bytes = new TextEncoder().encode(`${s}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  // 32 caracteres hex (128 bits) bastam para dedupe e encurtam o índice.
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}
