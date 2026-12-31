import { SITE_URL } from "@/lib/site-url";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useFavorites } from "@/hooks/use-favorites";
import { ProductCard } from "@/components/product-card";
import { ProductCardSkeleton } from "@/components/product-card-skeleton";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/favoritos")({
  head: () => ({
    meta: [
      { title: "Meus favoritos — BrindesHub" },
      {
        name: "description",
        content: "Produtos que você salvou para consultar depois no BrindesHub.",
      },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "Meus favoritos — BrindesHub" },
      { property: "og:description", content: "Seus produtos favoritos do BrindesHub." },
      { property: "og:url", content: `${SITE_URL}/favoritos` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/favoritos` }],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { ids, hydrated } = useFavorites();
  // `useAuth()`, não `supabase.auth.getUser()` numa query própria: o getUser
  // faz chamada de REDE e, com o backend indisponível, a query falhava e
  // deixava `user` nulo — a página mostrava "Faça login para sincronizar" para
  // quem já estava logado. A sessão local já está em memória.
  const { user } = useAuth();

  const {
    data: products,
    isLoading,
    isError: favoritosErro,
    error: favoritosError,
  } = useQuery({
    // Chave própria da tela: `["favorites", user.id]` é o cache da lista de
    // ids do usuário (E132) e não pode colidir com a lista de produtos.
    queryKey: ["favorite-products", ids],
    enabled: hydrated && ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select(
          "id, name, price, price_on_request, short_description, promo_price, is_clearance, is_unusual, video_url, price_tiers:product_price_tiers(min_qty, max_qty, unit_price), company:companies!inner(id, slug, name, status, plan, featured_until), images:product_images(url, sort_order)",
        )
        .in("id", ids)
        .eq("is_active", true)
        .eq("moderation_status", "approved")
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []).filter((p) => p.company?.status === "approved");
    },
  });

  // Lista vazia por falha de leitura faria o usuário achar que perdeu os
  // favoritos.
  if (favoritosErro) throw favoritosError;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="conteudo" className="container mx-auto flex-1 px-4 py-10">
        <header className="mb-8">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <Heart className="h-7 w-7 text-red-500" aria-hidden />
            Meus favoritos
          </h1>
          {!user && (
            <p className="mt-2 text-muted-foreground">
              Faça login para sincronizar seus favoritos entre dispositivos. Sem login, ficam salvos
              apenas neste navegador.
            </p>
          )}
        </header>

        {!hydrated || isLoading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <ProductCardSkeleton count={8} />
          </div>
        ) : ids.length === 0 ? (
          <EmptyState />
        ) : !products || products.length === 0 ? (
          <EmptyState message="Os produtos favoritados não estão mais disponíveis." />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function EmptyState({ message }: { message?: string }) {
  return (
    <div className="rounded-xl border border-dashed p-12 text-center">
      <Heart className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
      <p className="mt-4 text-muted-foreground">
        {message ?? "Você ainda não favoritou nenhum produto."}
      </p>
      <Button asChild className="mt-6">
        <Link to="/buscar">Explorar produtos</Link>
      </Button>
    </div>
  );
}
