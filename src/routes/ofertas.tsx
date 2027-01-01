import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "@/lib/zod";
import { SiteHeader } from "@/components/site-header";
import { PaginationNav } from "@/components/pagination-nav";
import { vitrinePageSeo, vitrineQO } from "@/lib/vitrine-paginada";
import { SiteFooter } from "@/components/site-footer";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { ShowcaseGrid } from "@/components/showcase-grid";
import { Tag } from "lucide-react";

const TITLE = "Ofertas e ponta de estoque | Brindes com desconto";
const DESCRIPTION =
  "Brindes corporativos com preço promocional e ponta de estoque de fornecedores verificados. Aproveite condições especiais e peça seu orçamento.";

const offersQueryOptions = (page: number) =>
  vitrineQO({
    chave: "ofertas",
    page,
    filtro: { tipo: "ou", expr: "is_clearance.eq.true,promo_price.not.is.null" },
  });

export const Route = createFileRoute("/ofertas")({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ context, deps }) => {
    // Devolve a página e o total para o head sair certo no SSR (canonical e
    // prev/next sem esperar o JavaScript).
    const { page, pageCount, total } = await context.queryClient.ensureQueryData(
      offersQueryOptions(deps.page),
    );
    return { page, pageCount, total };
  },
  head: ({ loaderData }) => {
    const { meta, links } = vitrinePageSeo({
      path: "/ofertas",
      title: TITLE,
      description: DESCRIPTION,
      page: loaderData?.page,
      pageCount: loaderData?.pageCount,
    });
    return {
      meta,
      links,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(breadcrumbJsonLd([{ label: "Ofertas", href: "/ofertas" }])),
        },
      ],
    };
  },
  component: OfertasPage,
  errorComponent: () => (
    <main id="conteudo" className="container py-16 text-center text-muted-foreground">
      Não foi possível carregar as ofertas agora. Tente novamente em instantes.
    </main>
  ),
});

function OfertasPage() {
  const { page = 1 } = Route.useSearch();
  const { data } = useSuspenseQuery(offersQueryOptions(page));
  const products = data.items;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="container flex-1 py-8">
        <Breadcrumbs items={[{ label: "Ofertas" }]} />
        <header className="mt-4 mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl">
            <Tag className="h-6 w-6 text-primary" aria-hidden="true" />
            Ofertas e ponta de estoque
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{DESCRIPTION}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.total} {data.total === 1 ? "produto encontrado" : "produtos encontrados"}
          </p>
        </header>
        <ShowcaseGrid
          products={products}
          emptyMessage="Nenhuma oferta ativa no momento. Volte em breve — novos lotes são publicados toda semana."
        />
        {products.length === 0 && data.pageCount > 1 && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Esta página não tem ofertas. Use a navegação para voltar.
          </p>
        )}
        <PaginationNav
          basePath="/ofertas"
          page={data.page}
          pageCount={data.pageCount}
          label="Paginação das ofertas"
        />
      </main>
      <SiteFooter />
    </div>
  );
}
