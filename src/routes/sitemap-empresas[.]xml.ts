import { createFileRoute } from "@tanstack/react-router";
import { listarEmpresasParaSitemap } from "@/lib/sitemap-products";
import { SITE_URL, urlEntry, urlset, xmlFallback, xmlResponse } from "@/lib/sitemap-xml";

/** Perfis de fornecedores aprovados. */
export const Route = createFileRoute("/sitemap-empresas.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const empresas = await listarEmpresasParaSitemap();
          const body = urlset(
            empresas.map((c) =>
              urlEntry(
                `${SITE_URL}/empresa/${c.slug}`,
                c.updated_at ? new Date(c.updated_at).toISOString() : undefined,
                "weekly",
                "0.7",
              ),
            ),
          );
          return xmlResponse(request, body);
        } catch {
          return xmlFallback(urlset([]));
        }
      },
    },
  },
});
