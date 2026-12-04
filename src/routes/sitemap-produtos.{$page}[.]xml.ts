import { createFileRoute } from "@tanstack/react-router";
import { buildProductsSitemap } from "@/lib/sitemap-products";
import { urlset, xmlFallback, xmlResponse } from "@/lib/sitemap-xml";

/**
 * Fatias adicionais do catálogo: `/sitemap-produtos/2.xml`, `/3.xml`, ...
 *
 * O nome do arquivo usa a forma `prefix{$param}suffix`. Antes era
 * `sitemap-produtos.$page[.]xml.ts`, e o gerador batizava o param de
 * `"page.xml"` — nome que não é identificador JavaScript válido, o que fazia o
 * roteador avisar em todo build e obrigava a ler o param por string literal.
 */
export const Route = createFileRoute("/sitemap-produtos/{$page}.xml")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        // Validar é obrigatório: a rota casa com qualquer segmento, então
        // `/sitemap-produtos/foo.xml` chegava aqui e `parseInt` virava NaN.
        // `[1-9]\d*` rejeita também `0.xml` e `007.xml`, que degradavam para a
        // primeira fatia e criavam URLs duplicadas do mesmo conteúdo.
        if (!/^[1-9]\d*$/.test(params.page)) {
          // 200 com urlset vazio, não 404: a política do projeto é nunca
          // devolver erro a um crawler (ver src/lib/sitemap-xml.ts).
          return xmlFallback(urlset([], true));
        }
        try {
          return await xmlResponse(request, await buildProductsSitemap(Number(params.page)));
        } catch {
          return xmlFallback(urlset([], true));
        }
      },
    },
  },
});
