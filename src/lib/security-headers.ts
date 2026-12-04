import { createIsomorphicFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { ensureCspNonce } from "./csp-nonce";

const CONNECT_SRC =
  "'self' https://*.supabase.co wss://*.supabase.co https://*.lovable.app https://*.lovable.dev";

const REPORT_ENDPOINT = "/api/public/hooks/csp-report";
const REPORT_TO_GROUP = "csp-endpoint";

function baseDirectives(nonce: string): string[] {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "object-src 'none'",
    // Embeds de vídeo do produto: allowlist explícita (nunca host arbitrário).
    "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    // style-src (fallback legado para browsers sem suporte a -elem/-attr).
    // Browsers modernos ignoram este quando -elem/-attr estão presentes.
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
    // <style> blocks: sem 'unsafe-inline'. Nonce cobre o <style> do Recharts
    // (chart.tsx lê window.__CSP_NONCE__ e aplica). Fonts continuam via host.
    `style-src-elem 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
    // style="..." attrs: React/Framer aplicam dinamicamente; 'unsafe-hashes'
    // + 'unsafe-inline' é a única solução prática sem refatorar todo o código.
    // Ataque via style attr requer XSS prévio (superfície muito menor).
    "style-src-attr 'unsafe-inline'",
    `connect-src ${CONNECT_SRC}`,
    "media-src 'self' data: blob: https:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    `report-uri ${REPORT_ENDPOINT}`,
    `report-to ${REPORT_TO_GROUP}`,
  ];
}

// `upgrade-insecure-requests` só vale na política APLICADA: numa Report-Only o
// browser a ignora e registra um erro de console em toda página.
const UPGRADE = "upgrade-insecure-requests";

// ---------------------------------------------------------------------------
// Política APLICADA.
//
// `script-src` usa nonce + 'strict-dynamic' e NÃO tem 'unsafe-inline'. Isso é
// o que impede que HTML injetado execute script, que é o ponto de um CSP.
//
// Isso só funciona porque TODO script da resposta é assinado com o nonce do
// request: os de bootstrap do TanStack (`<Scripts />` e `<HeadContent />` leem
// `router.options.ssr.nonce`), os que o React emite ao resolver boundaries de
// streaming (o framework repassa o nonce para `renderToReadableStream`), o
// `modulepreload` do entry e o nosso `window.__CSP_NONCE__`. Medido no build
// de produção: 7 de 7 tags `<script>` com nonce, e a hidratação sobrevive à
// política em `/`, `/kits`, `/empresas`, `/buscar` e `/produto/$id`.
//
// `style-src` CONTINUA com 'unsafe-inline', e o motivo é concreto: o `sonner`
// (toasts) injeta ~15 KB de CSS com `createElement('style')` sem nonce e não
// expõe nenhuma prop para isso. Com `style-src-elem 'nonce-...'` os toasts
// perdem todo o estilo. Enquanto o sonner não aceitar nonce, apertar styles
// trocaria XSS por UI quebrada — e ataque via style exige XSS prévio, que é
// justamente o que `script-src` agora barra.
// ---------------------------------------------------------------------------
function enforcedCsp(nonce: string): string {
  const base = baseDirectives(nonce).map((d) =>
    d.startsWith("style-src-elem")
      ? "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com"
      : d.startsWith("style-src ")
        ? "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
        : d,
  );
  return [...base, UPGRADE, `script-src 'self' 'strict-dynamic' 'nonce-${nonce}'`].join("; ");
}

/**
 * Injeta headers de segurança na resposta HTML raiz.
 * - Server: usa setResponseHeader do runtime SSR.
 * - Client: no-op (headers HTTP não existem no browser).
 */
export const applySecurityHeaders = createIsomorphicFn()
  .client(() => {})
  .server(() => {
    try {
      // O MESMO nonce que `getRouter()` já entregou ao framework para assinar
      // os scripts de bootstrap. Gerar outro aqui invalidaria todos eles.
      const nonce = ensureCspNonce();
      if (!nonce) return;

      setResponseHeader("X-Frame-Options", "SAMEORIGIN");
      setResponseHeader("X-Content-Type-Options", "nosniff");
      setResponseHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      setResponseHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
      );
      setResponseHeader("X-DNS-Prefetch-Control", "on");
      setResponseHeader(
        "Strict-Transport-Security",
        "max-age=63072000; includeSubDomains; preload",
      );
      setResponseHeader("Cross-Origin-Opener-Policy", "same-origin");
      setResponseHeader("Cross-Origin-Resource-Policy", "same-site");

      // A mesma política vale para preview, produção e domínio próprio: a
      // divergência anterior escondia em preview a quebra de hidratação que
      // acontecia em produção.
      //
      // Sem header Report-Only: ele existia para ensaiar a política de nonce,
      // que agora É a aplicada. Manter os dois duplicaria cada violação em
      // `security_events` (uma com disposition "enforce", outra "report").
      setResponseHeader("Content-Security-Policy", enforcedCsp(nonce));

      // Reporting API v1 (Chrome/Edge) — grupo referenciado por `report-to` no CSP.
      setResponseHeader("Reporting-Endpoints", `${REPORT_TO_GROUP}="${REPORT_ENDPOINT}"`);
      // Report-To (legado, ainda usado por Chrome estável).
      setResponseHeader(
        "Report-To",
        JSON.stringify({
          group: REPORT_TO_GROUP,
          max_age: 10886400,
          endpoints: [{ url: REPORT_ENDPOINT }],
          include_subdomains: true,
        }),
      );
    } catch {
      /* fora de contexto de request SSR */
    }
  });
