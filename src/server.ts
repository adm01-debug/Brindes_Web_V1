import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { respostaDoSecurityTxt } from "./lib/security-txt";
import { errorResponse, isUpstreamUnavailable } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
/** Exportada para teste: ver src/lib/ssr-status.test.ts. */
export async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";

  // Caso 1: o roteador capturou o erro no render e já devolveu a nossa página
  // pt-BR, mas com 500. Se a causa foi dependência fora do ar, o HTML está
  // certo e só o status está errado: 503 + Retry-After diz ao crawler "volte
  // depois", enquanto 500 numa queda longa faz o conteúdo ser tratado como
  // quebrado. O corpo renderizado é preservado.
  if (contentType.includes("text/html")) {
    const captured = consumeLastCapturedError();
    if (!isUpstreamUnavailable(captured)) return response;

    const headers = new Headers(response.headers);
    headers.set("retry-after", "30");
    headers.set("cache-control", "no-store");
    return new Response(await response.clone().arrayBuffer(), { status: 503, headers });
  }

  // Caso 2: o h3 engoliu o throw num 500 JSON genérico — não há página alguma.
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  const original = consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`);
  console.error(original);
  // O erro original é o que permite distinguir banco fora do ar (503) de bug
  // nosso (500) — o corpo que o h3 deixou passar é sempre genérico.
  return errorResponse(original);
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // `/.well-known/security.txt` é o caminho canônico do RFC 9116, mas o
      // gerador de rotas ignora diretório com ponto no nome — este é o único
      // jeito de servir o arquivo pela origem real em vez de um estático com
      // host fixo.
      if (new URL(request.url).pathname === "/.well-known/security.txt") {
        return respostaDoSecurityTxt();
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return errorResponse(error);
    }
  },
};
