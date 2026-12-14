import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { isSafeObjectPath } from "@/lib/media-path";
import { serverSupabaseKey, serverSupabaseUrl } from "@/integrations/supabase/env.server";

/**
 * Proxy de mídia com URL estável: `/i/<bucket>/<path>`.
 *
 * Motivação: os buckets são privados, então até aqui cada imagem dependia de
 * `createSignedUrl` no cliente (useEffect). Isso significava:
 *   - nenhuma <img> no HTML de SSR → imagens invisíveis para crawlers;
 *   - LCP atrasado por um round-trip extra após a hidratação;
 *   - N chamadas de assinatura por grade renderizada.
 *
 * Com esta rota, o HTML já sai com `src="/i/product-images/…"`, o navegador
 * inicia o download no parser e a assinatura acontece no servidor (uma vez,
 * cacheável na borda).
 *
 * Sobre privilégio: a assinatura roda com a chave PUBLICÁVEL, nunca com
 * service_role — então o que esta rota consegue assinar é exatamente o que o
 * RLS de `storage.objects` libera para anônimo. Isso só é uma garantia útil
 * desde que o RLS seja por OBJETO: enquanto a policy era
 * `bucket_id = 'product-images'` (até 02/12/2026), esta rota assinava por 24h
 * a foto de qualquer produto reprovado, desativado ou excluído, e o logo de
 * empresa ainda pendente. Ver `20261202150000_storage_rls_por_objeto.sql`;
 * `storage_object_is_public()` é a fonte dessa decisão. Objeto não público faz
 * `createSignedUrl` falhar e a rota responder 404 com `no-store`.
 */

// Allow-list rígida: impede que a rota vire um oráculo genérico de storage.
const ALLOWED_BUCKETS = new Set(["product-images", "company-assets", "kit-assets"]);

/**
 * Larguras permitidas para redimensionamento (`?w=`). Uma allow-list evita
 * que crawlers/atacantes gerem infinitas variantes e destruam o cache de borda
 * (cache poisoning por cardinalidade).
 */
const ALLOWED_WIDTHS = new Set([160, 240, 320, 400, 640, 800, 1200, 1600]);
const DEFAULT_QUALITY = 72;

const SIGNED_TTL_SECONDS = 60 * 60 * 24; // 24h
// Cache do redirect abaixo do TTL da assinatura, com folga para revalidação.
const EDGE_CACHE_SECONDS = 60 * 60 * 6; // 6h
// Janela em que a borda pode servir a resposta vencida enquanto revalida em
// background. Mantida dentro do TTL restante da assinatura (24h - 6h = 18h)
// para nunca entregar um redirect já expirado.
const STALE_WHILE_REVALIDATE_SECONDS = 60 * 60 * 6; // 6h
// Se a origem cair, a borda continua servindo o último redirect válido em vez
// de propagar erro — imagem antiga é infinitamente melhor que imagem quebrada.
const STALE_IF_ERROR_SECONDS = 60 * 60 * 6; // 6h

function badRequest(message: string, status = 400) {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export const Route = createFileRoute("/i/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const splat = (params as { _splat?: string })._splat ?? "";
        const slashIndex = splat.indexOf("/");
        if (slashIndex <= 0) return badRequest("Caminho de mídia inválido");

        const bucket = splat.slice(0, slashIndex);
        const objectPath = splat.slice(slashIndex + 1);

        if (!ALLOWED_BUCKETS.has(bucket)) return badRequest("Bucket não permitido", 403);

        // O `_splat` do roteador já chega decodificado: ele É o object key do
        // storage. Antes havia um `decodeURIComponent` extra DEPOIS desta
        // validação, o que abria duas falhas (ver src/lib/media-path.ts):
        // `%252e%252e%252f` passava pelo guard e só então virava `../`, e uma
        // chave com `%` literal fazia o decode lançar URIError -> 500.
        if (!isSafeObjectPath(objectPath)) return badRequest("Caminho de mídia inválido");

        // Redimensionamento opcional: `?w=400`. Fora da allow-list, ignoramos
        // silenciosamente (serve o original) em vez de responder erro — uma
        // imagem quebrada é pior que uma imagem grande.
        const requestUrl = new URL(request.url);
        const widthParam = Number(requestUrl.searchParams.get("w"));
        const width = ALLOWED_WIDTHS.has(widthParam) ? widthParam : undefined;

        const url = serverSupabaseUrl();
        const key = serverSupabaseKey();
        if (!url || !key) return badRequest("Storage indisponível", 503);

        const supabase = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              // Chaves sb_ são opacas (não são JWT): enviar só como apikey.
              if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
                headers.delete("Authorization");
              }
              headers.set("apikey", key);
              return fetch(input, { ...init, headers });
            },
          },
        });

        // Tentativa 1: URL assinada com transformação (o render do storage
        // devolve WebP/AVIF automaticamente conforme o Accept do cliente).
        let signedUrl: string | null = null;
        if (width) {
          const { data } = await supabase.storage
            .from(bucket)
            .createSignedUrl(objectPath, SIGNED_TTL_SECONDS, {
              transform: { width, resize: "contain", quality: DEFAULT_QUALITY },
            });
          signedUrl = data?.signedUrl ?? null;
        }

        // Tentativa 2 (fallback): original. Cobre o caso de transformação de
        // imagem indisponível no projeto — nunca degradamos para 404.
        if (!signedUrl) {
          const { data } = await supabase.storage
            .from(bucket)
            .createSignedUrl(objectPath, SIGNED_TTL_SECONDS);
          signedUrl = data?.signedUrl ?? null;
        }

        if (!signedUrl) return badRequest("Imagem não encontrada", 404);

        return new Response(null, {
          status: 302,
          headers: {
            location: signedUrl,
            // `stale-while-revalidate` mantém o LCP rápido na virada do TTL: a
            // borda entrega o redirect vencido imediatamente e renova em
            // background. `stale-if-error` protege contra indisponibilidade da
            // origem. Não usamos `immutable` porque a URL assinada muda a cada
            // renovação — o recurso final no storage é que é imutável.
            "cache-control": [
              "public",
              `max-age=${EDGE_CACHE_SECONDS}`,
              `s-maxage=${EDGE_CACHE_SECONDS}`,
              `stale-while-revalidate=${STALE_WHILE_REVALIDATE_SECONDS}`,
              `stale-if-error=${STALE_IF_ERROR_SECONDS}`,
            ].join(", "),
            // A resposta varia conforme o formato aceito pelo cliente.
            vary: "Accept",
          },
        });
      },
    },
  },
});
