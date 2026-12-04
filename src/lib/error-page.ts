/**
 * Página de erro servida quando o SSR falhou — é o último recurso, então não
 * pode depender de React, do roteador, do CSS do app nem de rede. HTML e CSS
 * inline, sem nenhum import.
 *
 * Dois cenários, com códigos HTTP diferentes de propósito:
 *
 * - `"erro"` (500): defeito nosso, inesperado.
 * - `"indisponivel"` (503 + Retry-After): dependência externa fora do ar (o
 *   banco, tipicamente). 503 é o código que diz a um crawler "volte depois";
 *   responder 500 — ou, pior, 200 com a página vazia — durante uma queda faz o
 *   Google tratar o conteúdo como quebrado ou removido e custa ranking.
 *
 * Em ambos os casos a página leva `noindex`: página de erro indexada é
 * resultado de busca envenenado.
 */

export type ErrorPageKind = "erro" | "indisponivel";

const TEXTOS: Record<ErrorPageKind, { title: string; h1: string; p: string }> = {
  erro: {
    title: "Algo deu errado — BrindesHub",
    h1: "Algo deu errado por aqui",
    p: "Tivemos um problema inesperado ao montar esta página. Já estamos registrando a falha. Você pode tentar de novo ou voltar para a home.",
  },
  indisponivel: {
    title: "Fora do ar por instantes — BrindesHub",
    h1: "Estamos fora do ar por alguns instantes",
    p: "Não conseguimos falar com o nosso banco de dados agora. É temporário: tente de novo em alguns segundos.",
  },
};

export function renderErrorPage(kind: ErrorPageKind = "erro"): string {
  const t = TEXTOS[kind];
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>${t.title}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <style>
      :root { color-scheme: light dark; --bg: #fafafa; --fg: #111; --muted: #4b5563; --card: #fff; --line: #d1d5db; }
      @media (prefers-color-scheme: dark) {
        :root { --bg: #0b0b0c; --fg: #f4f4f5; --muted: #a1a1aa; --card: #18181b; --line: #3f3f46; }
      }
      body { font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--bg); color: var(--fg); display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      .brand { font-weight: 700; letter-spacing: -0.01em; margin: 0 0 1.25rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: var(--muted); margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: var(--fg); color: var(--bg); }
      .secondary { background: var(--card); color: var(--fg); border-color: var(--line); }
      a:focus-visible, button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
    </style>
  </head>
  <body>
    <main class="card">
      <p class="brand">BrindesHub</p>
      <h1>${t.h1}</h1>
      <p>${t.p}</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Tentar de novo</button>
        <a class="secondary" href="/">Ir para a home</a>
      </div>
    </main>
  </body>
</html>`;
}

/**
 * Decide se a falha veio de uma dependência externa inalcançável (DNS, TCP,
 * TLS, timeout) em vez de um bug nosso. Olha a cadeia de `cause`, porque o
 * `fetch` do Node embrulha o erro de rede: o topo vira um
 * `TypeError: fetch failed` genérico e o motivo real (`ENOTFOUND`,
 * `ECONNREFUSED`, `EAI_AGAIN`...) fica em `cause`.
 */
export function isUpstreamUnavailable(error: unknown): boolean {
  const CODIGOS = [
    "ENOTFOUND",
    "ECONNREFUSED",
    "ECONNRESET",
    "EAI_AGAIN",
    "EHOSTUNREACH",
    "ENETUNREACH",
    "ETIMEDOUT",
    "UND_ERR_CONNECT_TIMEOUT",
    "UND_ERR_SOCKET",
  ];

  let atual: unknown = error;
  for (let profundidade = 0; atual != null && profundidade < 8; profundidade++) {
    if (typeof atual === "object") {
      const e = atual as { code?: unknown; errno?: unknown; message?: unknown; cause?: unknown };
      const code = typeof e.code === "string" ? e.code : "";
      if (CODIGOS.includes(code)) return true;

      const msg = typeof e.message === "string" ? e.message : "";
      if (CODIGOS.some((c) => msg.includes(c))) return true;
      // Mensagem do Cloudflare quando o origin não resolve.
      if (/error code: 1016|fetch failed|Failed to fetch/i.test(msg)) return true;

      atual = e.cause;
      continue;
    }
    if (typeof atual === "string" && CODIGOS.some((c) => atual === c)) return true;
    break;
  }
  return false;
}

/** Status + corpo + headers para uma falha de SSR, já classificada. */
export function errorResponse(error: unknown): Response {
  const indisponivel = isUpstreamUnavailable(error);
  const headers: Record<string, string> = {
    "content-type": "text/html; charset=utf-8",
    // Erro nunca deve ficar em cache de CDN no lugar da página boa.
    "cache-control": "no-store",
  };
  if (indisponivel) headers["retry-after"] = "30";

  return new Response(renderErrorPage(indisponivel ? "indisponivel" : "erro"), {
    status: indisponivel ? 503 : 500,
    headers,
  });
}
