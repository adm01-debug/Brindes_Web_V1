import { createFileRoute } from "@tanstack/react-router";
import { withRetry } from "@/lib/fetch-retry";

// O fallback era um SVG: Facebook, LinkedIn, WhatsApp e X recusam SVG em
// `og:image`, então a prévia de toda empresa sem banner/logo saía sem imagem.
// `/og-default.png` é o PNG 1200x630 que o site já usa como padrão nas demais
// páginas, então o crawler recebe imagem válida em vez de nada.
function placeholderResponse(request: Request): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL("/og-default.png", request.url).toString(),
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function sha1Hex(bytes: Uint8Array): Promise<string> {
  const buf = bytes.slice().buffer as ArrayBuffer;
  const hash = await crypto.subtle.digest("SHA-1", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const Route = createFileRoute("/api/public/og/empresa/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          const company = await withRetry(
            async () => {
              const { data, error } = await supabaseAdmin
                .from("companies")
                .select("banner_url, logo_url, status")
                .eq("slug", params.slug)
                .maybeSingle();
              if (error) throw error;
              return data;
            },
            { retries: 1, timeoutMs: 3_000, totalBudgetMs: 6_000, label: "og.empresa.select" },
          );

          if (!company || company.status !== "approved") return placeholderResponse(request);
          const path = company.banner_url ?? company.logo_url;
          if (!path) return placeholderResponse(request);

          const file = await withRetry(
            async () => {
              const { data, error } = await supabaseAdmin.storage
                .from("company-assets")
                .download(path);
              if (error || !data) throw error ?? new Error("no file");
              return data;
            },
            { retries: 2, timeoutMs: 4_000, totalBudgetMs: 9_000, label: "og.empresa.download" },
          );

          const bytes = new Uint8Array(await file.arrayBuffer());
          const type = file.type || "image/jpeg";
          const etag = `"${await sha1Hex(bytes)}"`;
          const inm = request.headers.get("if-none-match");
          if (inm && inm === etag) {
            return new Response(null, {
              status: 304,
              headers: {
                ETag: etag,
                "Cache-Control":
                  "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
                "X-Robots-Tag": "noindex",
              },
            });
          }
          return new Response(bytes, {
            status: 200,
            headers: {
              "Content-Type": type,
              "Cache-Control":
                "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
              "X-Content-Type-Options": "nosniff",
              "X-Robots-Tag": "noindex",
              ETag: etag,
            },
          });
        } catch {
          return placeholderResponse(request);
        }
      },
    },
  },
});
