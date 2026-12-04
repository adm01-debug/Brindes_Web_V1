import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { FacetTermPage } from "@/components/facet-term-page";
import { z } from "@/lib/zod";
import { facetTermQO, facetProductsQO } from "@/lib/facet-queries";
import { facetTermHead } from "@/lib/facet-seo";

const HUB_PATH = "/brindes-por-publico-alvo";
const HUB_LABEL = "Brindes por público-alvo";

export const Route = createFileRoute("/brindes-por-publico-alvo/$slug")({
  // Paginação em search param: SSR-friendly, indexável e compartilhável.
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ params, context, deps }) => {
    const found = await context.queryClient.ensureQueryData(facetTermQO("publico", params.slug));
    if (!found) throw notFound();
    const products = await context.queryClient.ensureQueryData(
      facetProductsQO(found.term.id, deps.page),
    );
    return { ...found, products };
  },
  head: ({ params, loaderData }) =>
    facetTermHead({
      term: loaderData?.term,
      slug: params.slug,
      hubPath: HUB_PATH,
      hubLabel: HUB_LABEL,
      products: loaderData?.products.items,
      page: loaderData?.products.page,
      pageCount: loaderData?.products.pageCount,
      fallbackTitle: "Público-alvo não encontrado | BrindesHub",
    }),
  component: AudienceFacetPage,
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Público-alvo não encontrado</h1>
        <p className="mt-2 text-muted-foreground">Veja todos os perfis disponíveis.</p>
        <Button asChild className="mt-6">
          <Link to={HUB_PATH}>Ver públicos-alvo</Link>
        </Button>
      </main>
      <SiteFooter />
    </div>
  ),
});

function AudienceFacetPage() {
  const { axis, term, products } = Route.useLoaderData();
  return (
    <FacetTermPage
      term={term}
      axisName={axis.name}
      hubPath={HUB_PATH}
      hubLabel={HUB_LABEL}
      page={products.page}
    />
  );
}
