/**
 * Checagem de esquema de URL externa.
 *
 * `z.string().url()` do Zod NÃO serve para isso: ele aceita qualquer coisa que
 * o construtor `URL` aceite, e isso inclui esquemas executáveis. Verificado
 * nesta versão (zod 4):
 *
 *     z.string().url().safeParse("javascript:alert(document.cookie)")  -> success
 *     z.string().url().safeParse("data:text/html,<script>...")         -> success
 *     z.string().url().safeParse("vbscript:msgbox(1)")                 -> success
 *     z.string().url().safeParse("file:///etc/passwd")                 -> success
 *
 * Isso importa em todo campo de URL que um usuário preenche e que acaba num
 * `href`: `javascript:` ali é XSS armazenado — o vendedor grava uma vez, e
 * executa no navegador de cada comprador que clicar.
 */

const ESQUEMAS_PERMITIDOS = new Set(["http:", "https:"]);

/** `true` somente para URL absoluta http(s) bem formada. */
export function isHttpUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  if (raw.length === 0 || raw.length > 2048) return false;

  // Caractere de controle no meio do esquema é usado para furar parsers
  // (`java\tscript:`); o construtor URL tolera alguns deles.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(raw)) return false;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (!ESQUEMAS_PERMITIDOS.has(parsed.protocol)) return false;
  // `http://` sem host é inútil e indica entrada malformada.
  return parsed.hostname.length > 0;
}

/** Redes sociais aceitas no perfil da empresa. */
export type RedeSocial = "instagram" | "facebook" | "linkedin";

const BASE_REDE: Record<RedeSocial, string> = {
  instagram: "https://instagram.com/",
  facebook: "https://facebook.com/",
  linkedin: "https://linkedin.com/in/",
};

/**
 * Normaliza o campo de rede social da empresa em URL navegável.
 *
 * O CHECK do banco aceita, de propósito, as duas formas: URL completa OU
 * handle (`@empresa`). Mas a página da empresa jogava o valor cru no `href`,
 * então um handle virava link RELATIVO (`href="@empresa"`), que leva a uma 404
 * do próprio portal. Aqui o handle é convertido na URL do provedor.
 *
 * Devolve `null` quando o valor não dá nem URL http(s) nem handle plausível —
 * e aí a página simplesmente não mostra o ícone, em vez de mostrar um link
 * quebrado ou um esquema arbitrário.
 */
export function socialUrl(rede: RedeSocial, value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (raw.length === 0) return null;

  if (isHttpUrl(raw)) return raw;

  const handle = raw.replace(/^@/, "");
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(handle)) return null;
  return BASE_REDE[rede] + handle;
}
