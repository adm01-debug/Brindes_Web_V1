/**
 * Geração fragmentada do sitemap de produtos.
 *
 * O catálogo é a única seção com potencial de estourar o teto de 50.000 URLs
 * por arquivo. Em vez de truncar silenciosamente (perdendo cauda longa), o
 * conjunto é fatiado em páginas determinísticas e o índice publica uma entrada
 * por fatia.
 *
 * Ordenação: `created_at` ascendente + `id` como desempate. Isso mantém cada
 * fatia estável ao longo do tempo — produtos novos entram sempre na última
 * página, em vez de deslocar todo o particionamento (o que aconteceria com
 * ordenação por `updated_at`, invalidando o ETag de todas as fatias a cada
 * edição).
 *
 * Módulo server-only: importado apenas pelas rotas de sitemap.
 */
import {
  SITE_URL,
  SITEMAP_MAX_URLS,
  escapeXml,
  sitemapSupabase,
  urlEntry,
  urlset,
} from "@/lib/sitemap-xml";

/**
 * URLs por fatia. Tem de caber no teto de linhas que a API do PostgREST devolve
 * por requisi??o (1.000 por padr?o): com 5.000, cada `.range` trazia s? as
 * 1.000 primeiras e as outras 4.000 URLs de produtos ficavam fora do sitemap,
 * sem erro nenhum. Tamb?m d? folga no tamanho em bytes.
 */
export const PRODUCTS_CHUNK_SIZE = 1000;

/**
 * `<image:loc>` exige URL absoluta. `product_images.url` guarda o caminho puro
 * dentro do bucket (`promo-brindes/<arquivo>`), então o sitemap emitia
 * `promo-brindes/x.png` — entrada inválida, que o Google descarta. Aqui o
 * caminho vira a URL do proxy de mídia, único endereço estável: os buckets são
 * privados e a assinatura expira em 24h.
 */
function urlAbsolutaDaImagem(url: string): string {
  if (url.startsWith("http")) return url;
  const caminho = url
    .split("/")
    .map((segmento) => encodeURIComponent(segmento))
    .join("/");
  return `${SITE_URL}/i/product-images/${caminho}`;
}
/** Teto defensivo de fatias (50 fatias = 50k URLs, o limite do protocolo). */
export const MAX_PRODUCT_CHUNKS = 50;

type ProductImage = { url: string; is_primary: boolean; sort_order: number };

/** Quantidade de fatias necessárias (mínimo 1, para o sitemap nunca sumir). */
export async function countProductChunks(): Promise<number> {
  const supabase = sitemapSupabase();
  const { count, error } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("is_active", true)
    .is("deleted_at", null)
    .eq("moderation_status", "approved");

  if (error || !count) return 1;
  return Math.min(Math.max(1, Math.ceil(count / PRODUCTS_CHUNK_SIZE)), MAX_PRODUCT_CHUNKS);
}

/**
 * XML de uma fatia (1-indexada). Página fora do intervalo devolve um urlset
 * vazio e válido — melhor que 404 para um crawler que guardou uma URL antiga.
 */
export async function buildProductsSitemap(page: number): Promise<string> {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  if (safePage > MAX_PRODUCT_CHUNKS) return urlset([], true);

  const from = (safePage - 1) * PRODUCTS_CHUNK_SIZE;
  const to = from + PRODUCTS_CHUNK_SIZE - 1;

  const supabase = sitemapSupabase();
  const { data, error } = await supabase
    .from("products")
    .select("id, updated_at, name, product_images(url, is_primary, sort_order)")
    .eq("is_active", true)
    .is("deleted_at", null)
    .eq("moderation_status", "approved")
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  // PGRST103 = range além do fim do conjunto: fatia vazia, não é erro fatal.
  if (error && error.code !== "PGRST103") throw error;

  const entries = (data ?? []).map((p) => {
    const images = ((p.product_images ?? []) as ProductImage[])
      .slice()
      .sort(
        (a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || a.sort_order - b.sort_order,
      )
      .slice(0, 5);

    const imageXml = images
      .map(
        (img) =>
          `    <image:image><image:loc>${escapeXml(urlAbsolutaDaImagem(img.url))}</image:loc>${
            p.name ? `<image:title>${escapeXml(p.name)}</image:title>` : ""
          }</image:image>`,
      )
      .join("\n");

    return urlEntry(
      `${SITE_URL}/produto/${p.id}`,
      p.updated_at ? new Date(p.updated_at).toISOString() : undefined,
      "weekly",
      "0.6",
      imageXml || undefined,
    );
  });

  return urlset(entries, true);
}

/** Linhas por página nas leituras paginadas: o teto que a API devolve. */
export const PAGINA_DE_LEITURA = 1000;

export type EmpresaDoSitemap = { slug: string; updated_at: string | null };

/**
 * Perfis de fornecedores aprovados, lidos em laço de 1.000 até acabar.
 *
 * A rota usava `.limit(5000)`, mas a API devolve no máximo 1.000 linhas por
 * requisição: a partir da 1.001ª empresa aprovada, o resto sumia do sitemap
 * sem erro. O laço pára no primeiro lote incompleto e tem teto de segurança
 * (50 lotes = 50k URLs, o limite do protocolo).
 */
export async function listarEmpresasParaSitemap(): Promise<EmpresaDoSitemap[]> {
  const supabase = sitemapSupabase();
  const empresas: EmpresaDoSitemap[] = [];
  const maxLotes = Math.ceil(SITEMAP_MAX_URLS / PAGINA_DE_LEITURA);

  for (let lote = 0; lote < maxLotes; lote++) {
    const from = lote * PAGINA_DE_LEITURA;
    const { data, error } = await supabase
      .from("companies")
      .select("slug, updated_at")
      .eq("status", "approved")
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGINA_DE_LEITURA - 1);

    // PGRST103 = range além do fim do conjunto: última página, não erro fatal.
    if (error && error.code !== "PGRST103") throw error;

    const pagina = data ?? [];
    empresas.push(...pagina.map((c) => ({ slug: c.slug, updated_at: c.updated_at })));
    if (pagina.length < PAGINA_DE_LEITURA) break;
  }

  return empresas;
}
