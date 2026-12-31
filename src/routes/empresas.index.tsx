import { SITE_URL } from "@/lib/site-url";
import { breadcrumbJsonLd } from "@/lib/breadcrumb-jsonld";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "@/lib/zod";
import { UFS, ufSchema } from "@/lib/ufs";
import { FilterChip } from "@/components/filter-chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronLeft, ChevronRight, MapPin, Search } from "lucide-react";
import { CompanyLogo } from "@/components/company-logo";
import { PlanBadge } from "@/components/plan-badge";
import { CompanyCardSkeleton } from "@/components/product-card-skeleton";
import { useEffect, useState } from "react";

const EMPRESAS_URL = `${SITE_URL}/empresas`;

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

const companiesQO = (q: string, page: number, uf: string, cidade: string) =>
  queryOptions({
    queryKey: ["companies", q, page, uf, cidade],
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_companies", {
        _q: q || null,
        // `_state` e `_city` existiam na RPC desde sempre e nenhuma tela
        // passava: filtrar empresa por estado ou cidade estava pronto no banco
        // e não existia na interface, mesmo com cada card exibindo a cidade.
        _state: uf || null,
        _city: cidade || null,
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
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).optional(),
    // Na URL para que o filtro seja compartilhável e chegue ao SSR: a lista
    // é pré-carregada no servidor, e estado em `useState` não chegaria lá.
    uf: ufSchema.optional(),
    cidade: z.string().trim().max(120).optional(),
  }),
  loaderDeps: ({ search }) => ({
    page: search.page ?? 1,
    uf: search.uf ?? "",
    cidade: search.cidade ?? "",
  }),
  // Pré-carrega no servidor: o HTML já sai com a lista de empresas, e uma falha
  // de banco vira erro de rota (503) em vez de lista vazia com 200.
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(companiesQO("", deps.page, deps.uf, deps.cidade));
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
          isPartOf: { "@id": `${SITE_URL}/#website` },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(breadcrumbJsonLd([{ label: "Empresas", href: "/empresas" }])),
      },
    ],
  }),
  component: CompaniesPage,
});

function CompaniesPage() {
  const { page = 1, uf = "", cidade = "" } = Route.useSearch();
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
    if (termo !== "" && page !== 1)
      // Atualizador funcional: `{ page: undefined }` substituiria o search
      // inteiro e apagaria os filtros de estado e cidade.
      void navigate({ search: (atual) => ({ ...atual, page: undefined }) });
  }, [termo, page, navigate]);

  const aplicaCidade = (valor: string) => {
    const limpo = valor.trim().slice(0, 120);
    if (limpo === cidade) return;
    void navigate({
      search: (atual) => ({ ...atual, cidade: limpo || undefined, page: undefined }),
    });
  };

  const limpa = (campo: "uf" | "cidade") =>
    navigate({ search: (atual) => ({ ...atual, [campo]: undefined, page: undefined }) });

  const { data, isFetching, isError, error } = useQuery(companiesQO(termo, page, uf, cidade));
  const companies = data?.items;
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // "Nenhuma empresa encontrada" com busca ativa é resultado. Falha de
  // consulta não é resultado — é erro.
  if (isError) throw error;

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
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome..."
                className="pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <Select
              value={uf || "all"}
              onValueChange={(v) =>
                navigate({
                  search: (atual) => ({
                    ...atual,
                    uf: v === "all" ? undefined : v,
                    // Filtrar volta para a primeira página: a página 3 do
                    // resultado anterior provavelmente não existe no novo.
                    page: undefined,
                  }),
                })
              }
            >
              <SelectTrigger aria-label="Filtrar empresas por estado (UF)">
                <SelectValue placeholder="Estado (UF)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os estados</SelectItem>
                {UFS.map((sigla) => (
                  <SelectItem key={sigla} value={sigla}>
                    {sigla}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Cidade"
              defaultValue={cidade}
              maxLength={120}
              aria-label="Filtrar empresas por cidade"
              // Aplica no Enter ou ao sair do campo, não a cada tecla: cada
              // mudança aqui reescreve a URL e refaz a consulta.
              onBlur={(e) => aplicaCidade(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  aplicaCidade(e.currentTarget.value);
                }
              }}
            />
          </div>

          {(uf || cidade) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Filtros:</span>
              {uf && <FilterChip label={`Estado: ${uf}`} onClear={() => limpa("uf")} />}
              {cidade && <FilterChip label={`Cidade: ${cidade}`} onClear={() => limpa("cidade")} />}
            </div>
          )}

          <div
            className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            // `keepPreviousData` mantém a lista anterior visível durante a nova
            // busca; o leve esmaecer sinaliza que ela está sendo atualizada.
            aria-busy={isFetching}
            style={{ opacity: isFetching ? 0.6 : 1, transition: "opacity 150ms" }}
          >
            {companies === undefined && <CompanyCardSkeleton count={6} />}
            {companies?.map((c) => (
              <Link key={c.id} to="/empresa/$slug" params={{ slug: c.slug }}>
                <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3">
                      {/* O logotipo vem da própria RPC (`search_companies`
                          devolve `logo_url`); antes a coluna era buscada e
                          descartada, e todo card mostrava o mesmo ícone. */}
                      <CompanyLogo path={c.logo_url} />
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
