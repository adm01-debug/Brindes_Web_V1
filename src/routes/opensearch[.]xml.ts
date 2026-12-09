import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/site-url";

/**
 * Descrição de mecanismo de busca (`<link rel="search">` no `__root`).
 *
 * Era um arquivo estático em `public/`, com todas as URLs escritas à mão no
 * host do Lovable. Depois da migração para o Vercel, quem adicionasse o
 * BrindesHub ao mecanismo de busca do navegador passaria a buscar num domínio
 * que responde 500. Gerado a partir de `SITE_URL`, a origem acompanha o resto
 * do SEO sem edição manual.
 */
const DESCRICAO = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/"
                      xmlns:moz="http://www.mozilla.org/2006/browser/search/">
  <ShortName>BrindesHub</ShortName>
  <LongName>BrindesHub — Portal de Brindes Corporativos</LongName>
  <Description>Busque empresas e produtos de brindes corporativos no BrindesHub.</Description>
  <InputEncoding>UTF-8</InputEncoding>
  <Language>pt-BR</Language>
  <Image width="16" height="16" type="image/x-icon">${SITE_URL}/favicon.ico</Image>
  <Image width="512" height="512" type="image/png">${SITE_URL}/icon-512.png</Image>
  <Url type="text/html" method="get" template="${SITE_URL}/buscar?q={searchTerms}"/>
  <Url type="application/opensearchdescription+xml" rel="self" template="${SITE_URL}/opensearch.xml"/>
  <moz:SearchForm>${SITE_URL}/buscar</moz:SearchForm>
</OpenSearchDescription>
`;

export const Route = createFileRoute("/opensearch.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(DESCRICAO, {
          headers: {
            "content-type": "application/opensearchdescription+xml; charset=utf-8",
            "cache-control": "public, max-age=3600, s-maxage=3600",
          },
        }),
    },
  },
});
