import { useQuery } from "@tanstack/react-query";
import { VariantsEditor } from "@/components/variants-editor";
import {
  CommemorativeDatesPicker,
  MAX_DATES_PER_PRODUCT,
} from "@/components/commemorative-dates-picker";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { ProductInput } from "@/lib/schemas";
import { PriceTiersEditor } from "@/components/price-tiers-editor";
import { FacetsPicker } from "@/components/facets-picker";
import { Loader2 } from "lucide-react";
import { useProductDraft } from "@/hooks/use-product-draft";
import { ProductPhotosCard } from "@/components/product-form/product-photos-card";
import { ProductPriceCard } from "@/components/product-form/product-price-card";
import { ProductClassificationCard } from "@/components/product-form/product-classification-card";
import { ProductInfoCard } from "@/components/product-form/product-info-card";
import { ProductSpecsCard } from "@/components/product-form/product-specs-card";
import { salvarProduto } from "@/components/product-form/use-product-save";
import { toFormValues, type ProdutoFormValues } from "@/lib/product-form";

type FormValues = ProdutoFormValues;

export function ProductForm({
  companyId,
  initial,
  productId,
  moderationStatus,
}: {
  companyId: string;
  initial?: Partial<ProductInput>;
  productId?: string;
  /**
   * Status de moderação atual, quando se está editando. Usado para reenviar
   * à análise um produto rejeitado — ver a chamada de
   * `request_product_remoderation` no submit.
   */
  moderationStatus?: "pending" | "approved" | "rejected" | null;
}) {
  const navigate = useNavigate();

  const { data: categories } = useQuery({
    queryKey: ["all-categories"],
    queryFn: async () => {
      // `is_active`: sem o filtro, o admin logado via categoria desativada na
      // lista e podia cadastrar produto nela.
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, parent_id")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const draft = useProductDraft(productId);
  const {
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
  } = draft;

  const form = useForm<FormValues>({
    defaultValues: toFormValues(initial),
  });
  const {
    handleSubmit,
    watch,
    setError,
    clearErrors,
    formState: { isSubmitting },
  } = form;

  const priceOnRequest = watch("price_on_request");
  // Conferência do que a tela entendeu. "1.500" já foi salvo como 1,50 uma
  // vez; agora o vendedor vê "R$ 1.500,00" antes de clicar em salvar.
  const precoDigitado = watch("price");
  const promoDigitado = watch("promo_price");

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const img = prev[idx];
      if (!img) return prev;
      // Foto nova (ainda não subiu): sai da lista e o object URL é revogado,
      // senão o blob fica preso na memória até a aba fechar.
      if (img.isNew) {
        if (img.previewUrl) URL.revokeObjectURL(img.previewUrl);
        return prev.filter((_, i) => i !== idx);
      }
      // Foto já salva: marcada para remover, aplicada no salvar. Assim
      // "Cancelar" de fato desfaz.
      return prev.map((it, i) => (i === idx ? { ...it, removed: true } : it));
    });
  };

  const onSubmit = handleSubmit(async (values) => {
    // Sem a leitura completa do produto, salvar apagaria faixas, variações,
    // facetas e datas que não estão na tela. Melhor recusar e pedir recarga.
    if (cargaFalhou) {
      toast.error("Não é possível salvar: o produto não carregou por completo.", {
        description: "Recarregue a página. Salvar agora apagaria os dados que não apareceram.",
      });
      return;
    }
    clearErrors();
    await salvarProduto(values, {
      companyId,
      productId,
      moderationStatus,
      tierDrafts,
      variantDrafts,
      facetIds,
      dateIds,
      images,
      maxDates: MAX_DATES_PER_PRODUCT,
      aoErrarCampo: (campo, mensagem) =>
        setError(campo as keyof FormValues, { type: "validate", message: mensagem }),
    });
  });

  if (!initialLoaded) return <div className="h-64 animate-pulse rounded-lg bg-card" />;

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {cargaFalhou && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm"
        >
          <p className="font-medium">O produto não carregou por completo.</p>
          <p className="mt-1 text-muted-foreground">
            {cargaFalhou} O salvamento está bloqueado para não apagar o que não apareceu aqui.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => window.location.reload()}
          >
            Recarregar a página
          </Button>
        </div>
      )}
      <ProductPhotosCard
        companyId={companyId}
        images={images}
        onAdd={(novas) => setImages((prev) => [...prev, ...novas])}
        onRemove={removeImage}
      />

      <ProductInfoCard form={form} categories={categories} />

      <ProductPriceCard
        form={form}
        priceOnRequest={priceOnRequest}
        precoDigitado={precoDigitado}
        promoDigitado={promoDigitado}
      />

      <PriceTiersEditor drafts={tierDrafts} onChange={setTierDrafts} />

      <FacetsPicker
        value={facetIds}
        onChange={setFacetIds}
        disabled={isSubmitting}
        suggestText={`${watch("name") ?? ""} ${watch("description") ?? ""}`}
      />

      <VariantsEditor drafts={variantDrafts} onChange={setVariantDrafts} />

      <CommemorativeDatesPicker value={dateIds} onChange={setDateIds} disabled={isSubmitting} />

      <ProductSpecsCard form={form} />

      <ProductClassificationCard form={form} />

      <div className="sticky bottom-16 z-10 flex justify-end gap-2 md:bottom-0">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate({ to: "/painel/produtos" })}
        >
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting || Boolean(cargaFalhou)}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {productId ? "Salvar alterações" : "Criar produto"}
        </Button>
      </div>
    </form>
  );
}
