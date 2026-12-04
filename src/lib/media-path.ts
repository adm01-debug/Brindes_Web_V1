/**
 * Validação do object key da rota de mídia `/i/<bucket>/<path>`.
 *
 * O `_splat` do roteador JÁ chega decodificado uma vez — ele é o object key
 * real do storage. A rota decodificava uma segunda vez, e isso criava dois
 * problemas:
 *
 *  1. Bypass do guard de path traversal. A checagem de `..` rodava ANTES do
 *     segundo decode, então `%252e%252e%252f` passava intacta pela validação e
 *     só depois virava `../` — exatamente o que o guard existia para impedir.
 *     (`..%2f` e `%2e%2e%2f` eram pegos, porque o primeiro decode já os
 *     transformava em `..` literal; o duplamente codificado escapava.)
 *
 *  2. Corrupção de chave legítima. `mediaUrl()` codifica cada segmento, então
 *     uma chave com `%` literal, como `50%off.jpg`, chega como `50%off.jpg`
 *     após o decode do roteador — e `decodeURIComponent("50%off.jpg")` lança
 *     URIError, derrubando a rota com 500 em vez de servir a imagem.
 *
 * A validação agora roda sobre a string que de fato vai ao storage.
 */

/** `true` se o caminho é um object key interno seguro. */
export function isSafeObjectPath(path: string): boolean {
  if (!path) return false;
  if (path.length > 1024) return false;

  // O navegador normaliza `\` para `/`; validamos o que ele vai mandar.
  const normalized = path.replace(/\\/g, "/");

  // Caminho tem de ser relativo ao bucket.
  if (normalized.startsWith("/")) return false;

  // Caractere de controle (inclui NUL, \n, \t) não existe em nome de arquivo
  // legítimo e serve para furar parser.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(normalized)) return false;

  // Traversal: `..` como SEGMENTO. Um arquivo chamado `foto..jpg` é válido e
  // não pode ser rejeitado — por isso a checagem é por segmento, não por
  // substring como era antes.
  const segments = normalized.split("/");
  if (segments.some((s) => s === ".." || s === ".")) return false;

  // Segmento vazio (`a//b`) viraria chave ambígua no storage.
  if (segments.some((s) => s.length === 0)) return false;

  return true;
}
