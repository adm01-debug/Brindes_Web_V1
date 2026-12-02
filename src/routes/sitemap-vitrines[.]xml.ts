import { createFileRoute } from "@tanstack/react-router";
import {
  FACET_AXIS_PATH,
  FACET_PAGE_SIZE,
  MAX_FACET_PAGES,
  SITE_URL,
  sitemapSupabase,
  urlEntry,
  urlset,
  xmlFallback,
  xmlResponse,
} from "@/lib/sitemap-xml";

/**
 * Vitrines: categorias, datas comemorativas, termos de faceta e kits.
 *
 * O portão de conteúdo mínimo NÃO é uniforme, e isso é deliberado:
 *
 *  - Termos de faceta e kits são gerados em volume e podem nascer vazios (os
 *    4 kits semeados têm zero itens). Vitrine vazia é thin content, então só
 *    entra com pelo menos um produto/item visível.
 *  - Categorias e datas comemorativas são taxonomia CURADA, poucas e já
 *    linkadas nos hubs `/categorias` e `/datas-comemorativas` — que estão no
 *    sitemap. Deixá-las de fora não as esconderia do buscador, só tiraria o
 *    `lastmod`; e aplicar o portão a elas exigiria uma materialized view de
 *    contagem por categoria mais um job de refresh para ~20 URLs.
 *
 * O comentário anterior dizia que "vitrine sem produto fica de fora", sem
 * exceção, o que contradizia o próprio código.
 */
export const Route = createFileRoute("/sitemap-vitrines.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const supabase = sitemapSupabase();
          const [categoriesRes, datesRes, facetsRes, countsRes, kitsRes] = await Promise.all([
            supabase.from("categories").select("slug").order("sort_order").limit(500),
            supabase
              .from("commemorative_dates")
              .select("slug, updated_at")
              .eq("is_active", true)
              .order("sort_order")
              .limit(200),
            supabase
              .from("facet_terms")
              .select("slug, updated_at, axis:facet_axes!inner(slug, is_active)")
              .eq("is_active", true)
              .limit(1000),
            supabase.rpc("facet_term_counts", { _axis_slug: undefined }),
            // Kits temáticos. Ficavam FORA de todos os sitemaps: só o hub
            // `/kits` era listado, então cada `/kit/<slug>` era página órfã
            // para o buscador. Como as demais vitrines deste arquivo, só entra
            // kit com conteúdo — `kits` foi semeado com 4 kits VAZIOS para o
            // admin popular depois, e kit vazio é thin content.
            supabase
              .from("kits")
              .select("slug, updated_at, kit_items(count)")
              .eq("is_active", true)
              .limit(500),
          ]);

          // Qualquer consulta que falhe derruba para o `xmlFallback` do catch.
          // Antes o `.data ?? []` descartava o erro e o sitemap era servido
          // PARCIAL com HTTP 200 — para o buscador, isso não é "falhou", é "as
          // URLs que faltam não existem mais", e ele as remove do índice.
          for (const [rotulo, res] of [
            ["categorias", categoriesRes],
            ["datas", datesRes],
            ["facetas", facetsRes],
            ["contagens", countsRes],
            ["kits", kitsRes],
          ] as const) {
            if (res.error) {
              throw Object.assign(new Error(`sitemap-vitrines: falha em ${rotulo}`), {
                cause: res.error,
              });
            }
          }

          const entries: string[] = [];

          for (const c of categoriesRes.data ?? []) {
            entries.push(urlEntry(`${SITE_URL}/categoria/${c.slug}`, undefined, "weekly", "0.7"));
            entries.push(
              urlEntry(`${SITE_URL}/fornecedores/${c.slug}`, undefined, "weekly", "0.6"),
            );
          }

          for (const d of datesRes.data ?? []) {
            entries.push(
              urlEntry(
                `${SITE_URL}/datas-comemorativas/${d.slug}`,
                d.updated_at ? new Date(d.updated_at).toISOString() : undefined,
                "monthly",
                "0.7",
              ),
            );
          }

          const counts = new Map<string, number>(
            ((countsRes.data ?? []) as Array<{ term_slug: string; products_count: number }>).map(
              (r) => [r.term_slug, Number(r.products_count) || 0],
            ),
          );

          for (const t of facetsRes.data ?? []) {
            const axis = (t as { axis: { slug: string } | null }).axis;
            const base = axis ? FACET_AXIS_PATH[axis.slug] : undefined;
            if (!base) continue;
            const count = counts.get(t.slug) ?? 0;
            if (count === 0) continue;

            const lastmod = t.updated_at ? new Date(t.updated_at).toISOString() : undefined;
            entries.push(
              urlEntry(
                `${SITE_URL}${base}/${t.slug}`,
                lastmod,
                "weekly",
                count >= 20 ? "0.8" : count >= 5 ? "0.7" : "0.6",
              ),
            );

            // Páginas 2..N têm canonical próprio, então precisam ser descobertas.
            const pageCount = Math.min(
              MAX_FACET_PAGES,
              Math.max(1, Math.ceil(count / FACET_PAGE_SIZE)),
            );
            for (let p = 2; p <= pageCount; p++) {
              entries.push(
                urlEntry(`${SITE_URL}${base}/${t.slug}?page=${p}`, lastmod, "weekly", "0.5"),
              );
            }
          }

          for (const k of kitsRes.data ?? []) {
            // `kit_items(count)` volta como [{ count: n }]. Kit sem item fica
            // de fora, pela mesma regra de thin content das outras vitrines —
            // a tabela foi semeada com 4 kits VAZIOS para o admin popular.
            const itens = Number(
              (k as { kit_items?: { count: number }[] }).kit_items?.[0]?.count ?? 0,
            );

            if (itens === 0) continue;

            entries.push(
              urlEntry(
                `${SITE_URL}/kit/${k.slug}`,

                k.updated_at ? new Date(k.updated_at).toISOString() : undefined,

                "monthly",

                itens >= 4 ? "0.7" : "0.6",
              ),
            );
          }

          return xmlResponse(request, urlset(entries));
        } catch {
          return xmlFallback(urlset([]));
        }
      },
    },
  },
});
