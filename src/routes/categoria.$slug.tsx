import { RouteErrorBoundary } from "@/components/route-error";
import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "@/lib/zod";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { PaginationNav } from "@/components/pagination-nav";
import { SITE_URL } from "@/lib/site-url";
import { vitrineLinks, vitrineQO } from "@/lib/vitrine-paginada";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { Tag, ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";

const categoryQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["category", slug],
    // Catálogo público muda pouco: 5 min evita refetch a cada hover.
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, description, icon")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

const categoryProductsQueryOptions = (categoryId: string | undefined, page: number) => ({
  ...vitrineQO({
    chave: `category-${categoryId ?? "sem-id"}`,
    page,
    filtro: categoryId ? { tipo: "eq", coluna: "category_id", valor: categoryId } : undefined,
  }),
  enabled: !!categoryId,
});

export const Route = createFileRoute("/categoria/$slug")({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ params, context, deps }) => {
    const cat = await context.queryClient.ensureQueryData(categoryQueryOptions(params.slug));
    if (!cat) throw notFound();
    const pagina = await context.queryClient.ensureQueryData(
      categoryProductsQueryOptions(cat.id, deps.page),
    );
    return {
      id: cat.id,
      name: cat.name,
      description: cat.description,
      page: pagina.page,
      pageCount: pagina.pageCount,
      total: pagina.total,
    };
  },
  head: ({ params, loaderData }) => {
    const { title, description, url, links } = vitrineLinks({
      path: `/categoria/${params.slug}`,
      title: loaderData
        ? `${loaderData.name} — Brindes personalizados | BrindesHub`
        : "Categoria — BrindesHub",
      description: loaderData
        ? (loaderData.description ??
          `Encontre fornecedores e produtos de ${loaderData.name.toLowerCase()} no BrindesHub.`)
        : "Categoria não encontrada.",
      page: loaderData?.page,
      pageCount: loaderData?.pageCount,
    });
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
      links,
      scripts: loaderData
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "CollectionPage",
                name: loaderData.name,
                description,
                url,
                isPartOf: { "@id": `${SITE_URL}/#website` },
              }),
            },
            {
              type: "application/ld+json",
              children: JSON.stringify(
                breadcrumbJsonLd([
                  { label: "Buscar", href: "/buscar" },
                  { label: loaderData.name, href: `/categoria/${params.slug}` },
                ]),
              ),
            },
          ]
        : [],
    };
  },
  component: CategoryPage,
  errorComponent: RouteErrorBoundary,
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="text-center">
          <Tag className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-semibold">Categoria não encontrada</h1>
          <p className="mt-2 text-muted-foreground">
            O endereço acessado não existe ou foi removido.
          </p>
          <Button asChild className="mt-6">
            <Link to="/buscar">Ver todos os produtos</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  ),
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const { page = 1 } = Route.useSearch();
  const { data: category } = useSuspenseQuery(categoryQueryOptions(slug));
  const { data: pagina } = useSuspenseQuery(categoryProductsQueryOptions(category?.id, page));
  const products = pagina.items;

  if (!category) return null;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="flex-1 bg-muted/30">
        <section className="border-b bg-gradient-to-br from-primary/10 via-background to-accent/10">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <Breadcrumbs
              className="mb-4"
              items={[{ label: "Buscar", href: "/buscar" }, { label: category.name }]}
            />
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <CategoryIcon icon={category.icon} size="lg" />
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tight">{category.name}</h1>
                {category.description && (
                  <p className="mt-1 max-w-2xl text-muted-foreground">{category.description}</p>
                )}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/buscar" search={{ categoria: slug }}>
                  Filtros avançados <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/fornecedores/$slug" params={{ slug }}>
                  Comparar fornecedores
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          {products.length === 0 ? (
            <div className="rounded-lg border bg-card p-10 text-center">
              <p className="text-muted-foreground">
                {pagina.pageCount > 1 && pagina.page > 1
                  ? "Esta página não tem produtos. Use a navegação para voltar."
                  : "Ainda não há produtos aprovados nesta categoria."}
              </p>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                {pagina.total} {pagina.total === 1 ? "produto aprovado" : "produtos aprovados"}
              </p>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((p, i) => (
                  <ProductCard key={p.id} product={p} priority={i < 4} />
                ))}
              </div>
            </>
          )}
          <PaginationNav
            basePath={`/categoria/${slug}`}
            page={pagina.page}
            pageCount={pagina.pageCount}
            label={`Paginação de ${category.name}`}
          />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
