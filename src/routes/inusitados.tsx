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
import { Sparkles } from "lucide-react";

const TITLE = "Brindes inusitados e criativos | Ideias fora do óbvio";
const DESCRIPTION =
  "Seleção curada de brindes corporativos inusitados e criativos para campanhas que precisam se destacar. Peça orçamento direto com o fornecedor.";

const unusualQueryOptions = (page: number) =>
  vitrineQO({
    chave: "inusitados",
    page,
    filtro: { tipo: "eq", coluna: "is_unusual", valor: true },
  });

export const Route = createFileRoute("/inusitados")({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ context, deps }) => {
    // Página e total vão para o head sair certo no SSR (canonical e prev/next).
    const { page, pageCount, total } = await context.queryClient.ensureQueryData(
      unusualQueryOptions(deps.page),
    );
    return { page, pageCount, total };
  },
  head: ({ loaderData }) => {
    const { meta, links } = vitrinePageSeo({
      path: "/inusitados",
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
          children: JSON.stringify(
            breadcrumbJsonLd([{ label: "Brindes inusitados", href: "/inusitados" }]),
          ),
        },
      ],
    };
  },
  component: InusitadosPage,
  errorComponent: () => (
    <main id="conteudo" className="container py-16 text-center text-muted-foreground">
      Não foi possível carregar os brindes inusitados agora. Tente novamente em instantes.
    </main>
  ),
});

function InusitadosPage() {
  const { page = 1 } = Route.useSearch();
  const { data } = useSuspenseQuery(unusualQueryOptions(page));
  const products = data.items;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="container flex-1 py-8">
        <Breadcrumbs items={[{ label: "Brindes inusitados" }]} />
        <header className="mt-4 mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl">
            <Sparkles className="h-6 w-6 text-primary" aria-hidden="true" />
            Brindes inusitados
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{DESCRIPTION}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.total} {data.total === 1 ? "produto encontrado" : "produtos encontrados"}
          </p>
        </header>
        <ShowcaseGrid
          products={products}
          emptyMessage="Ainda não há brindes marcados como inusitados. Nossa curadoria está trabalhando nisso."
        />
        {products.length === 0 && data.pageCount > 1 && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Esta página não tem brindes inusitados. Use a navegação para voltar.
          </p>
        )}
        <PaginationNav
          basePath="/inusitados"
          page={data.page}
          pageCount={data.pageCount}
          label="Paginação dos brindes inusitados"
        />
      </main>
      <SiteFooter />
    </div>
  );
}
