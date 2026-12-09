import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/site-url";

/**
 * robots.txt servido pela origem real.
 *
 * Antes era `public/robots.txt`, com a linha `Sitemap:` escrita à mão apontando
 * para o domínio do Lovable. Arquivo estático não sabe onde está hospedado:
 * depois da migração para o Vercel, o robots continuou anunciando um host que
 * responde 500, então o crawler descobria um sitemap inexistente e ficava sem
 * caminho para o catálogo. Aqui a origem vem de `SITE_URL`, a mesma do
 * canonical e dos sitemaps — o robots não pode divergir deles.
 *
 * O cache é curto: o arquivo é pequeno e raramente muda, mas depois de uma
 * troca de domínio a borda não deve continuar anunciando o host antigo.
 */
const CORPO = `User-agent: *
Allow: /
# As imagens de preview (og:image) de produto e empresa moram sob /api/, que o
# Disallow abaixo bloqueia. Sem este Allow mais específico, o crawler do
# Google, do Facebook e do WhatsApp não busca a imagem e todo link
# compartilhado do portal aparece sem thumbnail.
Allow: /api/public/og/
Disallow: /painel
Disallow: /painel/*
Disallow: /auth
Disallow: /favoritos
Disallow: /api/
Disallow: /*?*utm_
Disallow: /*?*ref=

# Bots agressivos de IA/scraping — opt-out explícito
User-agent: GPTBot
Disallow: /painel
Disallow: /painel/*
Disallow: /auth
Disallow: /api/

User-agent: CCBot
Disallow: /painel
Disallow: /painel/*
Disallow: /auth
Disallow: /api/

User-agent: ClaudeBot
Disallow: /painel
Disallow: /painel/*
Disallow: /auth
Disallow: /api/

User-agent: Google-Extended
Disallow: /painel
Disallow: /painel/*
Disallow: /auth

Sitemap: ${SITE_URL}/sitemap.xml
`;

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(CORPO, {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=3600, s-maxage=3600",
          },
        }),
    },
  },
});
