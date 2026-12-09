import { SITE_URL } from "@/lib/site-url";

/**
 * RFC 9116 — canais de reporte de vulnerabilidade.
 *
 * Ficava em `public/security.txt` (e em `public/.well-known/security.txt`)
 * com `Contact:` num endereço `@brinde-gallery.lovable.app`, domínio que não
 * recebe e-mail e responde 500 na web: quem encontrasse uma falha e obedecesse
 * ao arquivo mandaria o relato para o vazio. Aqui o contato é o endereço
 * público do projeto e `Canonical`/`Policy` seguem `SITE_URL`.
 *
 * Vive fora das rotas porque o mesmo conteúdo serve `/security.txt` (atalho
 * aceito por leitores antigos) e `/.well-known/security.txt` (caminho
 * canônico) — dois arquivos de rota, uma fonte.
 */
export function corpoDoSecurityTxt(): string {
  return `Contact: mailto:contato@brindeshub.com.br
Expires: 2027-12-31T23:59:59.000Z
Preferred-Languages: pt-BR, en
Canonical: ${SITE_URL}/.well-known/security.txt
Policy: ${SITE_URL}/privacidade
`;
}

export function respostaDoSecurityTxt(): Response {
  return new Response(corpoDoSecurityTxt(), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
