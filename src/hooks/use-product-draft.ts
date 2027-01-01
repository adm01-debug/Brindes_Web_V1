/**
 * Carga do produto em edição (E158).
 *
 * Antes as cinco leituras (fotos, faixas de preço, facetas, variações e datas
 * comemorativas) moravam no `useEffect` de `product-form.tsx`, junto com o
 * estado. Aqui ficam isoladas com o MESMO comportamento: toda leitura que
 * falha marca `cargaFalhou` (o salvamento é bloqueado) e o `finally` sempre
 * libera a tela, para não ficar em esqueleto para sempre.
 */
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getSignedUrlCached } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";
import { precoParaCampo } from "@/lib/preco";
import type { PriceTierDraft } from "@/lib/price-tiers";
import type { ProductVariantDraft } from "@/lib/product-variants";

export type ProductImageState = {
  id?: string;
  path: string;
  previewUrl: string | null;
  sort_order: number;
  isNew?: boolean;
  file?: File;
  removed?: boolean;
};

export type ProductDraft = {
  images: ProductImageState[];
  setImages: React.Dispatch<React.SetStateAction<ProductImageState[]>>;
  tierDrafts: PriceTierDraft[];
  setTierDrafts: React.Dispatch<React.SetStateAction<PriceTierDraft[]>>;
  facetIds: string[];
  setFacetIds: React.Dispatch<React.SetStateAction<string[]>>;
  variantDrafts: ProductVariantDraft[];
  setVariantDrafts: React.Dispatch<React.SetStateAction<ProductVariantDraft[]>>;
  dateIds: string[];
  setDateIds: React.Dispatch<React.SetStateAction<string[]>>;
  initialLoaded: boolean;
  cargaFalhou: string | null;
  setCargaFalhou: React.Dispatch<React.SetStateAction<string | null>>;
};

export function useProductDraft(productId?: string): ProductDraft {
  const [images, setImages] = useState<ProductImageState[]>([]);
  const [tierDrafts, setTierDrafts] = useState<PriceTierDraft[]>([]);
  const [facetIds, setFacetIds] = useState<string[]>([]);
  const [variantDrafts, setVariantDrafts] = useState<ProductVariantDraft[]>([]);
  const [dateIds, setDateIds] = useState<string[]>([]);
  const [initialLoaded, setInitialLoaded] = useState(!productId);
  const [cargaFalhou, setCargaFalhou] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    setCargaFalhou(null);
    void (async () => {
      const [imagesRes, tiersRes, facetsRes, variantsRes, datesRes] = await Promise.all([
        supabase
          .from("product_images")
          .select("id, url, sort_order")
          .eq("product_id", productId)
          .order("sort_order"),
        supabase
          .from("product_price_tiers")
          .select("id, min_qty, max_qty, unit_price")
          .eq("product_id", productId)
          .order("min_qty"),
        supabase.from("product_facets").select("term_id").eq("product_id", productId),
        supabase
          .from("product_variants")
          .select("id, name, price_adjustment")
          .eq("product_id", productId)
          .order("sort_order"),
        supabase.from("product_commemorative_dates").select("date_id").eq("product_id", productId),
      ]);
      // Toda leitura aqui precisa de `data`; `error` era descartado e a tela
      // seguia com `?? []`, como se o produto não tivesse foto, preço nem
      // faceta. É o caminho que apagava dado existente no salvamento.
      const falhasDeLeitura: [string, { message: string } | null][] = [
        ["fotos", imagesRes.error],
        ["faixas de preço", tiersRes.error],
        ["facetas", facetsRes.error],
        ["variações", variantsRes.error],
        ["datas comemorativas", datesRes.error],
      ];
      const primeiraFalha = falhasDeLeitura.find(([, err]) => err);
      if (primeiraFalha) {
        setCargaFalhou(
          pgErrorMessage(
            primeiraFalha[1],
            `Não foi possível carregar as ${primeiraFalha[0]} deste produto.`,
          ),
        );
        // Segue para marcar `initialLoaded` e mostrar o aviso em vez de um
        // esqueleto para sempre — mas o formulário não deixa salvar.
      }
      try {
        const rows = imagesRes.data ?? [];
        const withUrls = await Promise.all(
          rows.map(async (r) => ({
            id: r.id,
            path: r.url,
            previewUrl: await getSignedUrlCached("product-images", r.url),
            sort_order: r.sort_order,
          })),
        );
        setImages(withUrls);
        setTierDrafts(
          (tiersRes.data ?? []).map((t) => ({
            key: t.id,
            min_qty: String(t.min_qty),
            max_qty: t.max_qty == null ? "" : String(t.max_qty),
            unit_price: precoParaCampo(t.unit_price),
          })),
        );
        setFacetIds((facetsRes.data ?? []).map((f) => f.term_id));
        setVariantDrafts(
          (variantsRes.data ?? []).map((v) => ({
            key: v.id,
            id: v.id,
            name: v.name,
            price_adjustment: precoParaCampo(v.price_adjustment),
          })),
        );
        setDateIds((datesRes.data ?? []).map((d) => d.date_id));
      } catch (err) {
        setCargaFalhou(pgErrorMessage(err, "Não foi possível montar os dados deste produto."));
      } finally {
        // Sem o `finally`, uma foto que falha em assinar a URL deixava a tela
        // em esqueleto para sempre, sem erro e sem saída.
        setInitialLoaded(true);
      }
    })();
  }, [productId]);

  return {
    images,
    setImages,
    tierDrafts,
    setTierDrafts,
    facetIds,
    setFacetIds,
    variantDrafts,
    setVariantDrafts,
    dateIds,
    setDateIds,
    initialLoaded,
    cargaFalhou,
    setCargaFalhou,
  };
}
