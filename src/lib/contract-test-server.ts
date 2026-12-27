// Preflight das suítes que falam HTTP com o app: `vite dev` na porta 8080,
// igual ao passo "Subir o dev server" da CI. Sem ele, `npx vitest run` sem
// servidor produzia ~50 erros de conexão que parecem defeito de código.

const DEFAULT_BASE = "http://localhost:8080";

export const SERVER_BASE = process.env.TEST_BASE_URL ?? process.env.CRAWL_BASE_URL ?? DEFAULT_BASE;

export const SERVIDOR_AUSENTE =
  `app fora do ar em ${SERVER_BASE}; suba com "npx vite dev --port 8080" ` +
  "ou aponte TEST_BASE_URL/CRAWL_BASE_URL para outra porta";

let disponivel: Promise<boolean> | null = null;

/** `true` só quando o app responde; erro de conexão vira `false`, não exceção. */
export function appDisponivel(): Promise<boolean> {
  disponivel ??= fetch(`${SERVER_BASE}/`, { signal: AbortSignal.timeout(3000) })
    .then((res) => res.status < 500)
    .catch(() => false);
  return disponivel;
}
