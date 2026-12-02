import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Building2, Search, MapPin } from "lucide-react";
import { PlanBadge } from "@/components/plan-badge";
import { useEffect, useState } from "react";

const EMPRESAS_URL = "https://brinde-gallery.lovable.app/empresas";

/**
 * Consulta isolada em `queryOptions` para o loader poder pré-carregá-la no
 * servidor. Antes a página usava `useQuery` sem loader: `useQuery` não suspende
 * no SSR, então o HTML saía SEM nenhuma empresa — invisível para crawler que
 * não executa JS — e, pior, com o texto "0 empresas de brindes prontas para
 * atender você", porque `companies` ainda era `undefined`. Durante a queda do
 * banco o efeito era o mesmo, mas com HTTP 200: o portal anunciava catálogo
 * vazio em vez de admitir indisponibilidade.
 */
const companiesQO = (q: string) =>
  queryOptions({
    queryKey: ["companies", q],
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let query = supabase
        .from("companies")
        .select("id, slug, name, tagline, city, state, plan, featured_until")
        .eq("status", "approved")
        .order("plan", { ascending: false })
        .order("featured_until", { ascending: false, nullsFirst: false })
        .order("name");
      if (q) query = query.ilike("name", `%${q}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

export const Route = createFileRoute("/empresas/")({
  // Pré-carrega no servidor: o HTML já sai com a lista de empresas, e uma falha
  // de banco vira erro de rota (503) em vez de lista vazia com 200.
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(companiesQO(""));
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
  const [q, setQ] = useState("");
  // Debounce: antes cada tecla disparava um `ilike` no banco. 300 ms é o
  // suficiente para quem digita um nome inteiro gerar uma consulta, não doze.
  const [termo, setTermo] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTermo(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data: companies, isFetching } = useQuery(companiesQO(termo));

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
                {companies.length} {companies.length === 1 ? "empresa" : "empresas"} de brindes
                prontas para atender você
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
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
