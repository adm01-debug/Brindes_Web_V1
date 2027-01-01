import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getSignedUrlCached, formatBRL } from "@/lib/portal";
import { variantLabel } from "@/lib/product-variants";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ImageOff } from "lucide-react";
import { PRODUCT_PRICE_TIERS_FIELDS } from "@/lib/product-queries";

/**
 * Pré-visualização de produto para a fila de moderação.
 *
 * Por que existe: o botão "Ver" do painel apontava para `/produto/$id`, que
 * filtra `moderation_status = 'approved'`. Na fila (cujo filtro padrão é
 * justamente `pending`) o link caía SEMPRE em 404 — ou seja, o admin aprovava
 * ou reprovava sem ver descrição, fotos, material ou personalização. Era o
 * gargalo real da moderação, não um detalhe de UI.
 *
 * Por que um Dialog e não `?preview=1` na rota pública: `/produto/$id` é SSR e
 * o client compartilhado usa só a chave publicável, então o loader roda sempre
 * como anônimo e `useIsAdmin()` (hook de cliente) não protegeria nada. O
 * resultado seria uma URL pública que renderiza no servidor produto não
 * aprovado, com canonical e JSON-LD de Product — vazamento e risco de
 * indexação. Aqui a leitura acontece no cliente, com o JWT do admin, coberta
 * pelas policies "Admins can view all products" / "Admins can manage all
 * product images".
 */

type PreviewImage = { id: string; url: string; sort_order: number; is_primary: boolean };

type PreviewProduct = {
  id: string;
  name: string;
  short_description: string | null;
  description: string | null;
  price: number | null;
  price_on_request: boolean;
  promo_price: number | null;
  material: string | null;
  dimensions: string | null;
  colors: string[] | null;
  min_order_quantity: number | null;
  production_time_days: number | null;
  customization_options: string | null;
  video_url: string | null;
  is_clearance: boolean;
  is_unusual: boolean;
  images: PreviewImage[] | null;
  variants: { id: string; name: string; price_adjustment: number | null }[] | null;
  tiers: { min_qty: number; max_qty: number | null; unit_price: number }[] | null;
};

function SignedImage({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelado = false;
    void getSignedUrlCached("product-images", path).then((u) => {
      if (!cancelado) setSrc(u);
    });
    return () => {
      cancelado = true;
    };
  }, [path]);
  if (!src) return <div className="aspect-square animate-pulse rounded-md bg-muted" />;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="aspect-square w-full rounded-md object-cover"
    />
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{rotulo}</dt>
      <dd className="whitespace-pre-wrap text-sm">{valor}</dd>
    </div>
  );
}

export function ModerationPreviewDialog({
  productId,
  productName,
  onOpenChange,
}: {
  /** `null` fecha o diálogo. */
  productId: string | null;
  productName: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["moderation-preview", productId],
    enabled: !!productId,
    staleTime: 30_000,
    queryFn: async (): Promise<PreviewProduct> => {
      const { data, error } = await supabase
        .from("products")
        .select(
          `id, name, short_description, description, price, price_on_request, promo_price,
           material, dimensions, colors, min_order_quantity, production_time_days,
           customization_options, video_url, is_clearance, is_unusual,
           images:product_images(id, url, sort_order, is_primary),
           variants:product_variants(id, name, price_adjustment),
           ${PRODUCT_PRICE_TIERS_FIELDS}`,
        )
        .eq("id", productId!)
        .single();
      if (error) throw error;
      return data as unknown as PreviewProduct;
    },
  });

  // `is_primary` primeiro, depois `sort_order` — a mesma convenção da vitrine,
  // senão o admin vê uma capa diferente da que o comprador vai ver.
  const imagens = [...(data?.images ?? [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order,
  );

  return (
    <Dialog open={!!productId} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.name ?? productName}</DialogTitle>
          <DialogDescription>
            O que o comprador verá se este produto for aprovado.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <div className="h-64 animate-pulse rounded-md bg-muted" />}
        {isError && (
          <p className="text-sm text-destructive">
            Não foi possível carregar o produto: {String(error?.message ?? error)}
          </p>
        )}

        {data && (
          <div className="space-y-5">
            {imagens.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {imagens.map((img, i) => (
                  <SignedImage key={img.id} path={img.url} alt={`${data.name} — foto ${i + 1}`} />
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                <ImageOff className="h-4 w-4" aria-hidden />
                Nenhuma foto cadastrada — produto sem imagem aparece como placeholder na vitrine.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                {data.price_on_request
                  ? "Preço sob consulta"
                  : data.price != null
                    ? formatBRL(data.price)
                    : "Sem preço"}
              </Badge>
              {data.promo_price != null && (
                <Badge variant="destructive">Promo {formatBRL(data.promo_price)}</Badge>
              )}
              {data.is_clearance && <Badge variant="outline">Ponta de estoque</Badge>}
              {data.is_unusual && <Badge variant="outline">Inusitado</Badge>}
            </div>

            {(data.tiers?.length ?? 0) > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Faixas de preço</p>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {[...data.tiers!]
                    .sort((a, b) => a.min_qty - b.min_qty)
                    .map((t) => (
                      <li key={`${t.min_qty}-${t.unit_price}`}>
                        {t.min_qty}
                        {t.max_qty ? `–${t.max_qty}` : "+"} un. · {formatBRL(t.unit_price)}/un.
                      </li>
                    ))}
                </ul>
              </div>
            )}

            {(data.variants?.length ?? 0) > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Variações</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {data.variants!.map((v) => (
                    <Badge key={v.id} variant="outline">
                      {variantLabel(v.name, v.price_adjustment)}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <dl className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Resumo" valor={data.short_description} />
              <Campo rotulo="Material" valor={data.material} />
              <Campo rotulo="Dimensões" valor={data.dimensions} />
              <Campo rotulo="Cores" valor={data.colors?.join(", ") ?? null} />
              <Campo
                rotulo="Pedido mínimo"
                valor={data.min_order_quantity ? `${data.min_order_quantity} un.` : null}
              />
              <Campo
                rotulo="Prazo de produção"
                valor={data.production_time_days ? `${data.production_time_days} dias` : null}
              />
              <Campo rotulo="Vídeo" valor={data.video_url} />
            </dl>

            <Campo rotulo="Descrição" valor={data.description} />
            <Campo rotulo="Opções de personalização" valor={data.customization_options} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
