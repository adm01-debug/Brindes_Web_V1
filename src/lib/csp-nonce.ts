import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/**
 * Nonce CSP por request.
 *
 * - No servidor: amarrado ao objeto `Request` por um WeakMap. Guardar em
 *   `globalThis` (como era antes) é incorreto sob concorrência real: dois
 *   requests no mesmo processo se sobrescrevem entre o `beforeLoad` e o render,
 *   e a resposta sai com o nonce do OUTRO request — ou seja, todo script com
 *   nonce é bloqueado. Com WeakMap cada request tem o seu, e a entrada é
 *   coletada junto com o Request.
 * - No cliente: lê de `window.__CSP_NONCE__`, ou do atributo `data-csp-nonce`
 *   do <html>, para que o render do cliente case com o do servidor.
 *
 * `__currentCspNonce__` continua sendo escrito como fallback para o caso de o
 * Request não estar acessível no contexto (ex.: render fora de request).
 */

type NonceGlobal = { __currentCspNonce__?: string };

export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/=+$/, "");
}

export function setServerNonce(nonce: string): void {
  (globalThis as unknown as NonceGlobal).__currentCspNonce__ = nonce;
}

const requestNonces = new WeakMap<Request, string>();

/**
 * Nonce desta resposta, criando-o na primeira chamada.
 *
 * Chamado tanto por `getRouter()` (para o framework assinar os scripts que ele
 * emite) quanto por `applySecurityHeaders()` (para o header). Os dois PRECISAM
 * ver o mesmo valor, senão o browser bloqueia o bootstrap.
 */
export const ensureCspNonce = createIsomorphicFn()
  .client((): string | undefined => getCspNonce())
  .server((): string | undefined => {
    let request: Request | undefined;
    try {
      request = getRequest();
    } catch {
      request = undefined;
    }
    if (request) {
      const existing = requestNonces.get(request);
      if (existing) {
        setServerNonce(existing);
        return existing;
      }
      const fresh = generateNonce();
      requestNonces.set(request, fresh);
      setServerNonce(fresh);
      return fresh;
    }
    const fallback = (globalThis as unknown as NonceGlobal).__currentCspNonce__;
    if (fallback) return fallback;
    const fresh = generateNonce();
    setServerNonce(fresh);
    return fresh;
  });

export const getCspNonce = createIsomorphicFn()
  .client((): string | undefined => {
    const w = globalThis as unknown as { __CSP_NONCE__?: string };
    if (w.__CSP_NONCE__) return w.__CSP_NONCE__;
    if (typeof document !== "undefined") {
      const attr = document.documentElement.getAttribute("data-csp-nonce");
      if (attr) {
        w.__CSP_NONCE__ = attr;
        return attr;
      }
    }
    return undefined;
  })
  .server((): string | undefined => {
    return (globalThis as unknown as NonceGlobal).__currentCspNonce__;
  });
