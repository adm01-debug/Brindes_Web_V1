import { SITE_URL } from "@/lib/site-url";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { ShowcaseGrid, type ShowcaseProduct } from "@/components/showcase-grid";
import { Tag } from "lucide-react";
import { PRODUCT_CARD_FIELDS, aplicarFiltroPublico } from "@/lib/product-queries";

const TITLE = "Ofertas e ponta de estoque | Brindes com desconto";
const DESCRIPTION =
  "Brindes corporativos com preço promocional e ponta de estoque de fornecedores verificados. Aproveite condições especiais e peça seu orçamento.";

const offersQueryOptions = queryOptions({
  queryKey: ["showcase", "ofertas"],
  // Catálogo público muda pouco: 5 min evita refetch a cada hover.
  staleTime: 5 * 60 * 1000,
  queryFn: async (): Promise<ShowcaseProduct[]> => {
    const consulta = supabase
      .from("products")
      .select(PRODUCT_CARD_FIELDS)
      .or("is_clearance.eq.true,promo_price.not.is.null")
      .order("created_at", { ascending: false })
      .limit(96);
    const { data, error } = await aplicarFiltroPublico(consulta);

    if (error) throw error;
    return data ?? [];
  },
});

export const Route = createFileRoute("/ofertas")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(offersQueryOptions);
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${SITE_URL}/ofertas` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/ofertas` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(breadcrumbJsonLd([{ label: "Ofertas", href: "/ofertas" }])),
      },
    ],
  }),
  component: OfertasPage,
  errorComponent: () => (
    <main id="conteudo" className="container py-16 text-center text-muted-foreground">
      Não foi possível carregar as ofertas agora. Tente novamente em instantes.
    </main>
  ),
});

function OfertasPage() {
  const { data: products } = useSuspenseQuery(offersQueryOptions);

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
            {products.length}{" "}
            {products.length === 1 ? "produto encontrado" : "produtos encontrados"}
          </p>
        </header>
        <ShowcaseGrid
          products={products}
          emptyMessage="Nenhuma oferta ativa no momento. Volte em breve — novos lotes são publicados toda semana."
        />
      </main>
      <SiteFooter />
    </div>
  );
}
