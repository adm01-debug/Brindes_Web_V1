import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "@/lib/zod";
import { Button } from "@/components/ui/button";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Building2, ChevronLeft, ChevronRight, MapPin, Search } from "lucide-react";
import { PlanBadge } from "@/components/plan-badge";
import { useEffect, useState } from "react";

const EMPRESAS_URL = "https://brinde-gallery.lovable.app/empresas";

/**
 * Consulta via RPC `search_companies`.
 *
 * Duas histórias nesta consulta:
 *
 * 1. Ela precisa de loader. Antes a página usava `useQuery` SEM loader, e
 *    `useQuery` não suspende no SSR: o HTML saía sem empresa alguma — invisível
 *    para crawler que não executa JS — e com o texto "0 empresas de brindes
 *    prontas para atender você", porque `companies` ainda era `undefined`.
 *
 * 2. Ela usa a RPC que já existia e nunca era chamada. A versão escrita à mão
 *    aqui (a) não paginava, carregando TODAS as empresas aprovadas a cada
 *    visita, num portal cuja premissa é ter centenas; (b) não trazia a contagem
 *    de produtos por empresa; e (c) buscava só com `ILIKE`, sem tolerância a
 *    erro de digitação. A RPC resolve os três — e o modo de ordenação `plan`,
 *    acrescentado a ela, preserva o que importa comercialmente: destaque
 *    vigente e plano pago aparecem primeiro.
 */
const PAGE_SIZE = 24;

const companiesQO = (q: string, page: number) =>
  queryOptions({
    queryKey: ["companies", q, page],
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_companies", {
        _q: q || null,
        _sort: "plan",
        _page: page,
        _page_size: PAGE_SIZE,
      });
      if (error) throw error;
      const rows = data ?? [];
      return {
        items: rows,
        // `total_count` vem de um window count na própria RPC: uma ida ao banco
        // devolve a página e o total.
        total: Number(rows[0]?.total_count ?? 0),
      };
    },
  });

export const Route = createFileRoute("/empresas/")({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  // Pré-carrega no servidor: o HTML já sai com a lista de empresas, e uma falha
  // de banco vira erro de rota (503) em vez de lista vazia com 200.
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(companiesQO("", deps.page));
  },
  head: () => ({
    meta: [
      { title: "Empresas de Brindes — BrindesHub" },
      {
        name: "description",
        content: "Descubra todas as empresas de brindes corporativos cadastradas no BrindesHub.",
      },
      { property: "og:title", content: "Empresas de Brindes — BrindesHub" },
      {
        property: "og:description",
        content: "Descubra todas as empresas de brindes corporativos cadastradas no BrindesHub.",
      },
      { property: "og:url", content: EMPRESAS_URL },
      { property: "og:type", content: "website" },
      { name: "twitter:title", content: "Empresas de Brindes — BrindesHub" },
      {
        name: "twitter:description",
        content: "Descubra todas as empresas de brindes corporativos cadastradas no BrindesHub.",
      },
    ],
    links: [{ rel: "canonical", href: EMPRESAS_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Empresas de Brindes",
          url: EMPRESAS_URL,
          isPartOf: { "@id": "https://brinde-gallery.lovable.app/#website" },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Início",
              item: "https://brinde-gallery.lovable.app/",
            },
            { "@type": "ListItem", position: 2, name: "Empresas", item: EMPRESAS_URL },
          ],
        }),
      },
    ],
  }),
  component: CompaniesPage,
});

function CompaniesPage() {
  const { page = 1 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState("");
  // Debounce: antes cada tecla disparava uma consulta. 300 ms é o suficiente
  // para quem digita um nome inteiro gerar uma consulta, não doze.
  const [termo, setTermo] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTermo(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Buscar volta para a primeira página: a página 3 do resultado anterior
  // provavelmente não existe no novo.
  useEffect(() => {
    if (termo !== "" && page !== 1) navigate({ search: { page: undefined } });
  }, [termo, page, navigate]);

  const { data, isFetching } = useQuery(companiesQO(termo, page));
  const companies = data?.items;
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="flex-1 bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight">Empresas cadastradas</h1>
          <p className="mt-2 text-muted-foreground">
            {companies === undefined ? (
              "Carregando empresas…"
            ) : (
              <>
                {total} {total === 1 ? "empresa" : "empresas"} de brindes prontas para atender você
                {pageCount > 1 && (
                  <span className="text-sm">
                    {" "}
                    · página {page} de {pageCount}
                  </span>
                )}
              </>
            )}
          </p>
          <div className="relative mt-6 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome..."
              className="pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div
            className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            // `keepPreviousData` mantém a lista anterior visível durante a nova
            // busca; o leve esmaecer sinaliza que ela está sendo atualizada.
            aria-busy={isFetching}
            style={{ opacity: isFetching ? 0.6 : 1, transition: "opacity 150ms" }}
          >
            {companies === undefined &&
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-32 animate-pulse rounded-lg bg-card" />
              ))}
            {companies?.map((c) => (
              <Link key={c.id} to="/empresa/$slug" params={{ slug: c.slug }}>
                <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Building2 className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-semibold">{c.name}</h3>
                          <PlanBadge plan={c.plan} featuredUntil={c.featured_until} />
                        </div>
                        {c.tagline && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {c.tagline}
                          </p>
                        )}
                        {/* A contagem de produtos vem da própria RPC, num
                            subselect — não custa consulta extra, e é o que o
                            comprador quer saber antes de clicar. */}
                        <p className="mt-2 text-xs text-muted-foreground">
                          {Number(c.products_count) === 0
                            ? "Sem produtos publicados"
                            : `${c.products_count} ${
                                Number(c.products_count) === 1 ? "produto" : "produtos"
                              } publicados`}
                        </p>
                        {(c.city || c.state) && (
                          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            {[c.city, c.state].filter(Boolean).join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
            {companies && companies.length === 0 && (
              <div className="col-span-full rounded-lg border border-dashed py-16 text-center text-muted-foreground">
                Nenhuma empresa encontrada.
              </div>
            )}
          </div>

          {pageCount > 1 && (
            <nav
              className="mt-8 flex items-center justify-center gap-2"
              aria-label="Paginação de empresas"
            >
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || isFetching}
                onClick={() => navigate({ search: { page: page - 1 > 1 ? page - 1 : undefined } })}
              >
                <ChevronLeft className="h-4 w-4" /> Anterior
              </Button>
              <span className="px-2 text-sm text-muted-foreground tabular-nums">
                {page} / {pageCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pageCount || isFetching}
                onClick={() => navigate({ search: { page: page + 1 } })}
              >
                Próxima <ChevronRight className="h-4 w-4" />
              </Button>
            </nav>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
