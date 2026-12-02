import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Card, CardContent } from "@/components/ui/card";
import { CompanyReviews, CompanyRatingSummary } from "@/components/company-reviews";
import { mediaUrl } from "@/lib/portal";
import { companyProductsQO } from "@/lib/company-queries";
import { PaginationNav } from "@/components/pagination-nav";
import { z } from "@/lib/zod";
import { isHttpUrl, socialUrl } from "@/lib/safe-url";
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  MessageCircle,
  Instagram,
  Facebook,
  Linkedin,
  Package,
} from "lucide-react";

/**
 * Colunas que a página usa — e NUNCA `select("*")`.
 *
 * `companies` tem grant POR COLUNA para o papel `anon`: uma lista branca de 21
 * colunas que deixa `cnpj`, `owner_id` e `rejection_reason` de fora, de
 * propósito. Com `select("*")` o PostgREST pede todas as colunas, o Postgres
 * recusa com 42501 ("permission denied for table companies") e a página da
 * empresa — a mais importante do portal para um fornecedor — respondia 500.
 * Confirmado no banco de produção.
 */
const COMPANY_PUBLIC_FIELDS =
  "id, slug, name, tagline, description, logo_url, banner_url, email, phone, whatsapp, website, instagram, facebook, linkedin, city, state, status";

const companyQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ["company", slug],
    // Perfil de empresa muda pouco. Sem staleTime, o prefetch no hover do
    // card refaria a consulta a cada passagem do mouse.
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select(COMPANY_PUBLIC_FIELDS)
        .eq("slug", slug)
        .eq("status", "approved")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const Route = createFileRoute("/empresa/$slug")({
  component: CompanyPage,
  // Paginação em search param: indexável, compartilhável e resolvida no SSR.
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ params, context, deps }) => {
    const company = await context.queryClient.ensureQueryData(companyQueryOptions(params.slug));
    if (!company) throw notFound();
    // A grade também é pré-carregada: sem isso o HTML da página da empresa
    // saía sem nenhum produto, e o catálogo dela não era descoberto por
    // crawler que não executa JavaScript.
    const pagina = await context.queryClient.ensureQueryData(
      companyProductsQO(company.id, deps.page),
    );
    return {
      title: company.name,
      page: pagina.page,
      pageCount: pagina.pageCount,
      total: pagina.total,
      description:
        company.tagline ??
        company.description?.slice(0, 155) ??
        `Conheça o catálogo de brindes de ${company.name} no BrindesHub.`,
      city: company.city ?? null,
      state: company.state ?? null,
      website: company.website ?? null,
      phone: company.phone ?? null,
      email: company.email ?? null,
      // Caminhos crus do storage: viram URLs absolutas estáveis no head().
      logoPath: company.logo_url ?? null,
      bannerPath: company.banner_url ?? null,
    };
  },
  head: ({ params, loaderData }) => {
    const base = `https://brinde-gallery.lovable.app/empresa/${params.slug}`;
    // Cada página do catálogo é seu próprio canonical, e prev/next descrevem a
    // série — mesma convenção das vitrines de faceta. Sem isso, /empresa/x e
    // /empresa/x?page=2 competem pelo mesmo canonical e o buscador escolhe uma.
    const pagina = loaderData?.page ?? 1;
    const totalPaginas = loaderData?.pageCount ?? 1;
    const url = pagina > 1 ? `${base}?page=${pagina}` : base;
    const title = loaderData
      ? `${loaderData.title}${pagina > 1 ? ` — página ${pagina}` : ""} — BrindesHub`
      : "Empresa — BrindesHub";
    const description = loaderData?.description ?? "Empresa não encontrada no BrindesHub.";
    const SITE = "https://brinde-gallery.lovable.app";
    const abs = (p: string | null | undefined) => {
      const rel = mediaUrl("company-assets", p);
      if (!rel) return null;
      // URL já absoluta (registro legado) não leva host na frente, senão sai
      // "https://site.comhttps://..." no og:image e no JSON-LD.
      return rel.startsWith("http") ? rel : `${SITE}${rel}`;
    };
    const logoAbs = abs(loaderData?.logoPath);
    const bannerAbs = abs(loaderData?.bannerPath);
    const scripts = loaderData
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "LocalBusiness",
              name: loaderData.title,
              description,
              url,
              // Rich results de LocalBusiness exigem imagem; logo é sinal de marca.
              ...(logoAbs ? { logo: logoAbs } : {}),
              ...(bannerAbs || logoAbs
                ? { image: [bannerAbs, logoAbs].filter(Boolean) as string[] }
                : {}),
              ...(loaderData.website ? { sameAs: [loaderData.website] } : {}),
              ...(loaderData.phone ? { telephone: loaderData.phone } : {}),
              ...(loaderData.email ? { email: loaderData.email } : {}),
              ...(loaderData.city || loaderData.state
                ? {
                    address: {
                      "@type": "PostalAddress",
                      addressLocality: loaderData.city ?? undefined,
                      addressRegion: loaderData.state ?? undefined,
                      addressCountry: "BR",
                    },
                  }
                : {}),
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
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Empresas",
                  item: "https://brinde-gallery.lovable.app/empresas",
                },
                { "@type": "ListItem", position: 3, name: loaderData.title, item: url },
              ],
            }),
          },
        ]
      : [];
    const ogImage = `https://brinde-gallery.lovable.app/api/public/og/empresa/${params.slug}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "profile" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:image", content: ogImage },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: ogImage },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
      links: [
        { rel: "canonical", href: url },
        ...(pagina > 1
          ? [{ rel: "prev", href: pagina === 2 ? base : `${base}?page=${pagina - 1}` }]
          : []),
        ...(pagina < totalPaginas ? [{ rel: "next", href: `${base}?page=${pagina + 1}` }] : []),
        // Preload do candidato a LCP da página de empresa: o banner (ou o
        // logotipo, quando não há banner). Relativo para evitar novo handshake.
        ...((bannerAbs ?? logoAbs)
          ? [
              {
                rel: "preload",
                as: "image",
                // Derivado do path com a largura certa, em vez de remover o
                // host por replace — que não funcionava para URL legada.
                href:
                  mediaUrl(
                    "company-assets",
                    bannerAbs ? loaderData?.bannerPath : loaderData?.logoPath,
                    bannerAbs ? 1600 : 240,
                  ) ?? (bannerAbs ?? logoAbs)!,
                fetchpriority: "high",
              },
            ]
          : []),
      ],
      scripts,
    };
  },
});

function CompanyPage() {
  const { slug } = Route.useParams();
  const { data: company, isLoading, isError, error } = useQuery(companyQueryOptions(slug));

  const { page = 1 } = Route.useSearch();
  const { data: catalogo } = useQuery({
    ...companyProductsQO(company?.id ?? "", page),
    enabled: !!company?.id,
  });
  const products = catalogo?.items;

  // URLs estáveis resolvidas no servidor: banner/logo já saem no HTML de SSR.
  // As larguras casam com os `rel=preload` do head — sem download duplicado.
  const bannerUrl = mediaUrl("company-assets", company?.banner_url, 1600);
  const logoUrl = mediaUrl("company-assets", company?.logo_url, 240);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main id="conteudo" className="flex-1 animate-pulse bg-muted/30" />
      </div>
    );
  }

  // Falha de rede não é 404. Antes as duas viravam `notFound()`, então uma queda
  // do banco era apresentada ao visitante (e ao crawler) como "esta página não
  // existe" — e o buscador remove do índice o que responde 404. O erro vai para
  // o boundary, que mostra "não carregou" com botão de tentar de novo.
  if (isError) throw error;
  if (!company) throw notFound();

  const whatsappLink = company.whatsapp
    ? `https://wa.me/${company.whatsapp.replace(/\D/g, "")}`
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="flex-1">
        {/* Banner */}
        <div className="relative h-48 sm:h-64 bg-gradient-to-br from-primary/30 to-accent/30">
          {bannerUrl && (
            <img
              loading="eager"
              fetchPriority="high"
              decoding="async"
              width={1600}
              height={400}
              src={bannerUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          )}
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            className="pt-4"
            items={[{ label: "Empresas", href: "/empresas" }, { label: company.name }]}
          />
          {/* Company header */}
          <div className="-mt-16 flex flex-col gap-6 rounded-2xl border bg-card p-6 shadow-sm sm:flex-row sm:items-end">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-background bg-primary/10 text-primary shadow-sm">
              {logoUrl ? (
                <img
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  width={96}
                  height={96}
                  src={logoUrl}
                  alt={`Logotipo de ${company.name}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="h-10 w-10" />
              )}
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{company.name}</h1>
              {company.tagline && <p className="mt-1 text-muted-foreground">{company.tagline}</p>}
              {(company.city || company.state) && (
                <p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {[company.city, company.state].filter(Boolean).join(", ")}
                </p>
              )}
              <div className="mt-2">
                <CompanyRatingSummary companyId={company.id} />
              </div>
            </div>
            {whatsappLink && (
              <Button asChild className="bg-green-600 hover:bg-green-700 text-white">
                <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" />
                  WhatsApp
                </a>
              </Button>
            )}
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
            {/* Products */}
            <section>
              <h2 className="text-xl font-bold tracking-tight">Catálogo</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {/* TOTAL, não o tamanho da página: antes a página mostrava
                    "24 produtos" para uma empresa com 300. */}
                {catalogo?.total ?? 0} {catalogo?.total === 1 ? "produto" : "produtos"}
                {(catalogo?.pageCount ?? 1) > 1 &&
                  ` — página ${catalogo?.page} de ${catalogo?.pageCount}`}
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {products?.map((p) => (
                  <ProductCard key={p.id} product={p as never} />
                ))}
                {products && products.length === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed py-16 text-center">
                    <Package className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      Esta empresa ainda não cadastrou produtos.
                    </p>
                  </div>
                )}
              </div>

              <PaginationNav
                basePath={`/empresa/${slug}`}
                page={catalogo?.page ?? 1}
                pageCount={catalogo?.pageCount ?? 1}
                label="Paginação do catálogo da empresa"
              />
            </section>

            {/* Sidebar: contact + about */}
            <aside className="space-y-6">
              {company.description && (
                <Card>
                  <CardContent className="p-5">
                    <h3 className="font-semibold">Sobre</h3>
                    <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                      {company.description}
                    </p>
                  </CardContent>
                </Card>
              )}
              <Card>
                <CardContent className="p-5">
                  <h3 className="font-semibold">Contato</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {company.email && (
                      <li className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <a href={`mailto:${company.email}`} className="hover:text-primary">
                          {company.email}
                        </a>
                      </li>
                    )}
                    {company.phone && (
                      <li className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <a href={`tel:${company.phone}`} className="hover:text-primary">
                          {company.phone}
                        </a>
                      </li>
                    )}
                    {company.website && isHttpUrl(company.website) && (
                      <li className="flex items-center gap-2">
                        <Globe className="h-4 w-4 text-muted-foreground" />
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-primary truncate"
                        >
                          {company.website.replace(/^https?:\/\//, "")}
                        </a>
                      </li>
                    )}
                  </ul>
                  {(socialUrl("instagram", company.instagram) ||
                    socialUrl("facebook", company.facebook) ||
                    socialUrl("linkedin", company.linkedin)) && (
                    <div className="mt-4 flex gap-2">
                      {socialUrl("instagram", company.instagram) && (
                        <Button variant="outline" size="icon" asChild>
                          <a
                            href={socialUrl("instagram", company.instagram) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Instagram"
                          >
                            <Instagram className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      {socialUrl("facebook", company.facebook) && (
                        <Button variant="outline" size="icon" asChild>
                          <a
                            href={socialUrl("facebook", company.facebook) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Facebook"
                          >
                            <Facebook className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      {socialUrl("linkedin", company.linkedin) && (
                        <Button variant="outline" size="icon" asChild>
                          <a
                            href={socialUrl("linkedin", company.linkedin) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="LinkedIn"
                          >
                            <Linkedin className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>

          <CompanyReviews companyId={company.id} />
          <RelatedCompanies currentId={company.id} state={company.state} city={company.city} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function RelatedCompanies({
  currentId,
  state,
  city,
}: {
  currentId: string;
  state: string | null;
  city: string | null;
}) {
  const { data } = useQuery({
    queryKey: ["related-companies", currentId, state, city],
    queryFn: async () => {
      let q = supabase
        .from("companies")
        .select("id, slug, name, tagline, city, state, logo_url")
        .neq("id", currentId)
        .eq("status", "approved")
        .limit(4);
      if (city) q = q.eq("city", city);
      else if (state) q = q.eq("state", state);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });

  // Logos resolvidos de forma síncrona (SSR-safe) via rota de mídia.

  if (!data || data.length === 0) return null;

  return (
    <section aria-labelledby="related-companies" className="mt-12">
      <h2 id="related-companies" className="text-xl font-semibold tracking-tight">
        Outras empresas {city ? `em ${city}` : state ? `em ${state}` : "parceiras"}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.map((c) => (
          <Link
            key={c.id}
            to="/empresa/$slug"
            params={{ slug: c.slug }}
            className="group flex items-start gap-3 rounded-lg border bg-card p-4 transition-colors hover:border-primary"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {mediaUrl("company-assets", c.logo_url, 160) ? (
                <img
                  loading="lazy"
                  decoding="async"
                  width={48}
                  height={48}
                  src={mediaUrl("company-assets", c.logo_url, 160)!}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-medium group-hover:text-primary">{c.name}</h3>
              {c.tagline && (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{c.tagline}</p>
              )}
              {(c.city || c.state) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {[c.city, c.state].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
