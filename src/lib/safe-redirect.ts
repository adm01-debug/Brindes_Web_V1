/**
 * Validação de destino de redirecionamento interno.
 *
 * `?next=` existe para devolver o usuário à página que ele tentou abrir antes
 * do login. Se o valor não for checado com cuidado, vira redirect aberto: o
 * atacante manda `/auth?next=//site-falso.tld/login`, a vítima entra de
 * verdade no BrindesHub e termina num clone pedindo a senha outra vez — com a
 * credibilidade de ter vindo de um link nosso.
 *
 * `value.startsWith("/")` NÃO basta:
 *   - `//evil.tld/x`  — URL protocol-relative: o navegador completa o esquema
 *                       e navega para fora do site;
 *   - `/\evil.tld/x`  — navegadores normalizam `\` para `/`, então isto é
 *                       equivalente ao caso acima;
 *   - `/%2f%2fevil.tld` — vira `//evil.tld` depois de decodificado;
 *   - `/\tjavascript:...` — caracteres de controle no meio do esquema são
 *                       ignorados por alguns parsers.
 *
 * A regra adotada é a restritiva: aceitamos exatamente um caminho que começa
 * com uma única `/`, sem esquema, sem autoridade e sem caractere de controle.
 */

/** Caminho interno seguro, ou `fallback` se o valor não for confiável. */
export function safeInternalPath(value: unknown, fallback = "/painel"): string {
  if (typeof value !== "string") return fallback;

  const raw = value.trim();
  if (raw.length === 0 || raw.length > 500) return fallback;

  // Normaliza o que o navegador normalizaria, para validar o que ele de fato
  // vai navegar.
  let candidate = raw.replace(/\\/g, "/");

  // Um nível de decodificação: `%2f%2fevil.tld` esconde `//evil.tld`.
  try {
    const decoded = decodeURIComponent(candidate);
    candidate = decoded.replace(/\\/g, "/");
  } catch {
    // Percent-encoding inválido — não vale o risco.
    return fallback;
  }

  // Caractere de controle (inclui \t, \n e \0), usados para furar parsers.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(candidate)) return fallback;

  // Precisa ser caminho absoluto do próprio site: uma única barra inicial.
  if (!candidate.startsWith("/")) return fallback;
  if (candidate.startsWith("//")) return fallback;

  // Qualquer esquema explícito está fora (`javascript:`, `data:`, `http:`...).
  if (/^[a-z][a-z0-9+.-]*:/i.test(candidate.slice(1))) return fallback;

  // Devolve o valor original (não o normalizado): se passou na checagem, ele
  // já é um caminho interno, e preservá-lo mantém o query string intacto.
  return raw;
}
