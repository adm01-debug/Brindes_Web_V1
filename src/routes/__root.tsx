import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { CookieConsent } from "@/components/cookie-consent";
import { BackToTop } from "@/components/back-to-top";
import { CompareBar } from "@/components/compare-bar";
import { applySecurityHeaders } from "@/lib/security-headers";
import { getCspNonce } from "@/lib/csp-nonce";
import { useWebVitals } from "@/hooks/use-web-vitals";
import { RouteErrorBoundary, RouteNotFoundBoundary } from "@/components/route-error";

/**
 * Origem do Supabase usada no preconnect. Vem do ambiente, sem ref fixo no
 * código: já houve um ref de projeto REMOVIDO aqui, e preconnect para host que
 * não resolve só gasta tempo de parse do <head>. Sem URL no ambiente, as duas
 * tags simplesmente não saem.
 */
const SUPABASE_ORIGIN = import.meta.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: () => {
    applySecurityHeaders();
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#ffffff" },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0f172a" },
      { name: "color-scheme", content: "light dark" },
      { name: "format-detection", content: "telephone=no" },
      { name: "referrer", content: "strict-origin-when-cross-origin" },
      { httpEquiv: "X-Content-Type-Options", content: "nosniff" },
      { title: "BrindesHub — Portal de Empresas de Brindes Corporativos no Brasil" },
      {
        name: "description",
        content:
          "Descubra empresas de brindes personalizados, promocionais e ecológicos em um só portal. Compare fornecedores, veja catálogos e peça orçamentos direto com a empresa.",
      },
      { property: "og:site_name", content: "BrindesHub" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:type", content: "website" },
      {
        property: "og:title",
        content: "BrindesHub — Portal de Empresas de Brindes Corporativos no Brasil",
      },
      {
        property: "og:description",
        content:
          "Descubra empresas de brindes personalizados, promocionais e ecológicos em um só portal. Compare fornecedores, veja catálogos e peça orçamentos direto com a empresa.",
      },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "BrindesHub — Portal de Empresas de Brindes Corporativos no Brasil",
      },
      {
        name: "twitter:description",
        content:
          "Descubra empresas de brindes personalizados, promocionais e ecológicos em um só portal. Compare fornecedores, veja catálogos e peça orçamentos direto com a empresa.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/28147bad-94e1-4cf8-b27f-0b5fefac88ec/id-preview-dbf30b23--78b7e667-bcd8-4577-837a-7c7fb6d1b006.lovable.app-1784219040237.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/28147bad-94e1-4cf8-b27f-0b5fefac88ec/id-preview-dbf30b23--78b7e667-bcd8-4577-837a-7c7fb6d1b006.lovable.app-1784219040237.png",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/icon-512.png", sizes: "512x512" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Toda imagem do catálogo passa por /i/$ e termina em um redirect 302
      // para o storage. Sem preconnect, o handshake (DNS + TCP + TLS) só
      // começa DEPOIS do redirect — custo direto no LCP. `preconnect` abre a
      // conexão durante o parse do <head>; o `dns-prefetch` fica como fallback
      // para navegadores que descartam preconnects excedentes.
      ...(SUPABASE_ORIGIN
        ? [
            { rel: "preconnect", href: SUPABASE_ORIGIN },
            { rel: "dns-prefetch", href: SUPABASE_ORIGIN },
          ]
        : []),
      // Sem hreflang aqui, de propósito. O portal é monolíngue (pt-BR), e estas
      // duas tags moravam no __root — portanto valiam para TODA página,
      // declarando a HOME como a alternativa de /produto/x, /empresa/y e de
      // todas as outras. Isso contradiz o canonical de cada página e é sinal
      // conflitante para o buscador. Num site de um idioma só, hreflang não
      // acrescenta nada.
      {
        rel: "search",
        type: "application/opensearchdescription+xml",
        title: "BrindesHub",
        href: "/opensearch.xml",
      },
      {
        rel: "preload",
        as: "style",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
      },
    ],
    scripts: [
      {
        children: `(function(){try{var t=localStorage.getItem('brindeshub-theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;if(d)r.classList.add('dark');r.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "https://brinde-gallery.lovable.app/#organization",
              name: "BrindesHub",
              url: "https://brinde-gallery.lovable.app",
              logo: "https://brinde-gallery.lovable.app/favicon.ico",
              sameAs: [],
            },
            {
              "@type": "WebSite",
              "@id": "https://brinde-gallery.lovable.app/#website",
              url: "https://brinde-gallery.lovable.app",
              name: "BrindesHub",
              publisher: { "@id": "https://brinde-gallery.lovable.app/#organization" },
              inLanguage: "pt-BR",
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: "https://brinde-gallery.lovable.app/buscar?q={search_term_string}",
                },
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: RouteNotFoundBoundary,
  errorComponent: RouteErrorBoundary,
});

function RootShell({ children }: { children: ReactNode }) {
  const nonce = getCspNonce();
  return (
    <html lang="pt-BR" data-csp-nonce={nonce} suppressHydrationWarning>
      <head>
        <HeadContent />
        {nonce ? (
          <script
            // O browser APAGA o conteúdo do atributo `nonce` depois de
            // processar o elemento (nonce hiding do CSP), então na hidratação o
            // React lê `nonce=""` e acusa divergência em toda página. É
            // inerente a script com nonce no SSR, não defeito nosso: o valor
            // continua valendo e `window.__CSP_NONCE__` é setado logo abaixo.
            suppressHydrationWarning
            nonce={nonce}
            dangerouslySetInnerHTML={{
              __html: `window.__CSP_NONCE__=${JSON.stringify(nonce)};`,
            }}
          />
        ) : null}
      </head>
      <body className="antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useWebVitals();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          Pular para o conteúdo
        </a>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <CookieConsent />
        <BackToTop />
        <CompareBar />
        <Toaster richColors position="top-right" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
