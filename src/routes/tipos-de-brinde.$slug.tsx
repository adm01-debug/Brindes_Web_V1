import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { FacetTermPage } from "@/components/facet-term-page";
import { z } from "@/lib/zod";
import { facetTermQO, facetProductsQO } from "@/lib/facet-queries";
import { facetTermHead } from "@/lib/facet-seo";

const HUB_PATH = "/tipos-de-brinde";
const HUB_LABEL = "Tipos de brinde";

export const Route = createFileRoute("/tipos-de-brinde/$slug")({
  // Paginação em search param, igual às outras três vitrines de faceta
  // (/brindes-por-evento, /brindes-por-publico-alvo, /brindes-por-data). Esta
  // rota tinha ficado sem: o `FacetTermPage` já renderizava os botões
  // Anterior/Próxima, mas como a rota não validava o `?page=` nem passava a
  // prop, a página era SEMPRE a 1. Clicar em "Próxima" mudava a URL e a lista
  // continuava igual — e todo produto além do primeiro lote ficava inalcançável
  // por esta vitrine, inclusive para o buscador.
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ params, context, deps }) => {
    const found = await context.queryClient.ensureQueryData(facetTermQO("tipo", params.slug));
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
      fallbackTitle: "Tipo de brinde não encontrado | BrindesHub",
    }),
  component: ProductTypeFacetPage,
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Tipo de brinde não encontrado</h1>
        <p className="mt-2 text-muted-foreground">Veja todos os tipos disponíveis.</p>
        <Button asChild className="mt-6">
          <Link to={HUB_PATH}>Ver tipos de brinde</Link>
        </Button>
      </main>
      <SiteFooter />
    </div>
  ),
});

function ProductTypeFacetPage() {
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
