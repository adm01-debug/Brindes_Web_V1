import { useQuery, useQueryClient } from "@tanstack/react-query";
import { VariantsEditor } from "@/components/variants-editor";
import {
  CommemorativeDatesPicker,
  MAX_DATES_PER_PRODUCT,
} from "@/components/commemorative-dates-picker";
import {
  draftsToVariants,
  validateVariants,
  type ProductVariantDraft,
} from "@/lib/product-variants";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useForm, Controller } from "react-hook-form";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  getSignedUrlCached,
  uploadFile,
  deleteFile,
  MAX_UPLOAD_BYTES,
  ALLOWED_IMAGE_MIME,
} from "@/lib/portal";
import { productSchema, priceTierSchema, type ProductInput } from "@/lib/schemas";
import { pgErrorMessage } from "@/lib/pg-errors";
import { PriceTiersEditor } from "@/components/price-tiers-editor";
import { FacetsPicker } from "@/components/facets-picker";
import { dedupeFacetIds, facetSelectionSchema } from "@/lib/facets";
import { validateTiers, draftsToTiers, type PriceTierDraft } from "@/lib/price-tiers";
import { precoDoCampo, precoEntendidoBR } from "@/lib/preco";
import { Loader2, Upload, X } from "lucide-react";

/** Limite de fotos por produto, para a grade não virar um catálogo inteiro. */
const MAX_IMAGES = 10;

type ImageState = {
  id?: string;
  path: string;
  previewUrl: string | null;
  sort_order: number;
  isNew?: boolean;
  file?: File;
  /**
   * Marcada para remoção, aplicada só no salvar. Antes o clique no X apagava a
   * linha e o arquivo do storage NA HORA: "Cancelar" não desfazia nada, e um
   * erro depois disso deixava o produto sem a foto sem nenhum aviso.
   */
  removed?: boolean;
};

/** Mensagem de erro ligada ao campo (e não só num toast que some). */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}

type FormValues = {
  name: string;
  sku: string;
  category_id: string | null;
  short_description: string;
  description: string;
  price: string;
  price_on_request: boolean;
  material: string;
  dimensions: string;
  colors: string;
  min_order_quantity: string;
  production_time_days: string;
  customization_options: string;
  is_active: boolean;
  promo_price: string;
  is_clearance: boolean;
  is_unusual: boolean;
  video_url: string;
};

function toFormValues(initial?: Partial<ProductInput>): FormValues {
  return {
    name: initial?.name ?? "",
    sku: initial?.sku ?? "",
    category_id: initial?.category_id ?? null,
    short_description: initial?.short_description ?? "",
    description: initial?.description ?? "",
    price: initial?.price != null ? String(initial.price) : "",
    price_on_request: initial?.price_on_request ?? false,
    material: initial?.material ?? "",
    dimensions: initial?.dimensions ?? "",
    colors: initial?.colors?.join(", ") ?? "",
    min_order_quantity:
      initial?.min_order_quantity != null ? String(initial.min_order_quantity) : "",
    production_time_days:
      initial?.production_time_days != null ? String(initial.production_time_days) : "",
    customization_options: initial?.customization_options ?? "",
    is_active: initial?.is_active ?? true,
    promo_price: initial?.promo_price != null ? String(initial.promo_price) : "",
    is_clearance: initial?.is_clearance ?? false,
    is_unusual: initial?.is_unusual ?? false,
    video_url: initial?.video_url ?? "",
  };
}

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
  const qc = useQueryClient();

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

  const [images, setImages] = useState<ImageState[]>([]);
  const [tierDrafts, setTierDrafts] = useState<PriceTierDraft[]>([]);
  const [facetIds, setFacetIds] = useState<string[]>([]);
  const [variantDrafts, setVariantDrafts] = useState<ProductVariantDraft[]>([]);
  const [dateIds, setDateIds] = useState<string[]>([]);
  const [initialLoaded, setInitialLoaded] = useState(!productId);
  // Uma leitura que falha não pode virar "campo vazio e salvo por cima": o
  // formulário abria sem as faixas (ou facetas, ou variações) e o salvamento
  // apagava o que existia no banco. Com a marca ligada, o salvamento fica
  // bloqueado até a leitura funcionar.
  const [cargaFalhou, setCargaFalhou] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: toFormValues(initial),
  });

  const priceOnRequest = watch("price_on_request");
  // Conferência do que a tela entendeu. "1.500" já foi salvo como 1,50 uma
  // vez; agora o vendedor vê "R$ 1.500,00" antes de clicar em salvar.
  const precoDigitado = watch("price");
  const promoDigitado = watch("promo_price");
  const precoLido = precoEntendidoBR(precoDigitado ?? "");
  const promoLido = precoEntendidoBR(promoDigitado ?? "");

  useEffect(() => {
    if (!productId) return;
    setCargaFalhou(null);
    (async () => {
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
            unit_price: String(t.unit_price),
          })),
        );
        setFacetIds((facetsRes.data ?? []).map((f) => f.term_id));
        setVariantDrafts(
          (variantsRes.data ?? []).map((v) => ({
            key: v.id,
            id: v.id,
            name: v.name,
            price_adjustment: v.price_adjustment == null ? "" : String(v.price_adjustment),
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

  const handleAddImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";

    // Validação NA ESCOLHA do arquivo. Antes o tamanho e o formato só eram
    // checados dentro do `uploadFile`, durante o salvamento — e o produto já
    // tinha sido criado nesse ponto. O vendedor via "Arquivo excede o limite",
    // não sabia que o produto havia sido salvo, e cadastrava de novo.
    const visiveis = images.filter((i) => !i.removed);
    const aceitos: File[] = [];
    for (const file of files) {
      if (visiveis.length + aceitos.length >= MAX_IMAGES) {
        toast.error(`Máximo de ${MAX_IMAGES} fotos por produto.`);
        break;
      }
      if (!ALLOWED_IMAGE_MIME.includes(file.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
        toast.error(`"${file.name}": formato não suportado. Use JPG, PNG, WebP, AVIF ou GIF.`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        const mb = (MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0);
        toast.error(`"${file.name}": acima de ${mb} MB.`);
        continue;
      }
      aceitos.push(file);
    }
    if (aceitos.length === 0) return;

    const startOrder = visiveis.length;
    const newOnes: ImageState[] = aceitos.map((file, i) => ({
      path: `${companyId}/${crypto.randomUUID()}.${file.name.split(".").pop() ?? "jpg"}`,
      previewUrl: URL.createObjectURL(file),
      sort_order: startOrder + i,
      isNew: true,
      file,
    }));
    setImages((prev) => [...prev, ...newOnes]);
  };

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
    // Leitura única (src/lib/preco.ts): número vazio é "sem preço"; texto
    // ambíguo vira NaN e é recusado, em vez de virar um preço inventado.
    const priceNum = values.price_on_request ? null : precoDoCampo(values.price);
    if (priceNum !== null && (Number.isNaN(priceNum) || priceNum < 0)) {
      return toast.error("Preço inválido");
    }

    const promoNum = values.price_on_request ? null : precoDoCampo(values.promo_price);
    if (promoNum !== null && (Number.isNaN(promoNum) || promoNum < 0)) {
      return toast.error("Preço promocional inválido");
    }

    const parsed = productSchema.safeParse({
      name: values.name,
      sku: values.sku.trim() || null,
      category_id: values.category_id || null,
      short_description: values.short_description.trim() || null,
      description: values.description.trim() || null,
      price: priceNum,
      price_on_request: values.price_on_request,
      material: values.material.trim() || null,
      dimensions: values.dimensions.trim() || null,
      colors: values.colors.trim()
        ? values.colors
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
        : null,
      min_order_quantity: values.min_order_quantity ? Number(values.min_order_quantity) : null,
      production_time_days: values.production_time_days
        ? Number(values.production_time_days)
        : null,
      customization_options: values.customization_options.trim() || null,
      is_active: values.is_active,
      promo_price: promoNum,
      is_clearance: values.is_clearance,
      is_unusual: values.is_unusual,
      video_url: values.video_url.trim() || null,
    });

    if (!parsed.success) {
      // Cada issue do zod vai para o SEU campo, além do toast. Antes só o
      // primeiro erro aparecia, num toast que sumia, e o `errors` do
      // react-hook-form nunca era preenchido — a mensagem embaixo do campo
      // (e o aria-invalid) eram código morto, porque o form não tem resolver.
      for (const issue of parsed.error.issues) {
        const campo = issue.path[0];
        if (typeof campo === "string") {
          setError(campo as keyof FormValues, { type: "validate", message: issue.message });
        }
      }
      const first = parsed.error.issues[0];
      return toast.error(first?.message ?? "Dados inválidos");
    }

    // Faixas de preço: valida cada linha isoladamente e depois o conjunto
    // (ordem, sobreposição e limite), espelhando as regras do banco.
    const tiers = draftsToTiers(tierDrafts);
    for (const tier of tiers) {
      const tierParsed = priceTierSchema.safeParse(tier);
      if (!tierParsed.success) {
        return toast.error(tierParsed.error.issues[0]?.message ?? "Faixa de preço inválida.");
      }
    }
    const tiersError = tiers.length > 0 ? validateTiers(tiers) : null;
    if (tiersError) return toast.error(tiersError);

    // Facetas: deduplica (a PK é composta) e valida o limite antes de chamar
    // o banco, para o vendedor receber a mensagem sem uma ida ao servidor.
    // Variações: mesma estratégia das faixas — valida antes de ir ao banco,
    // espelhando as constraints (nome 1..100, único por nome, ajuste no limite).
    const variants = draftsToVariants(variantDrafts);
    const variantsError = variants.length > 0 ? validateVariants(variants) : null;
    if (variantsError) return toast.error(variantsError);

    const dates = [...new Set(dateIds)].slice(0, MAX_DATES_PER_PRODUCT);

    const facets = dedupeFacetIds(facetIds);
    const facetsParsed = facetSelectionSchema.safeParse(facets);
    if (!facetsParsed.success) {
      return toast.error(facetsParsed.error.issues[0]?.message ?? "Facetas inválidas.");
    }

    const payload = { ...parsed.data, company_id: companyId };

    try {
      let finalProductId = productId;
      if (productId) {
        const { error } = await supabase.from("products").update(payload).eq("id", productId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        finalProductId = data.id;
      }

      // Substituição atômica do ponto de vista do usuário: apaga as faixas
      // antigas e reinsere as atuais em uma única ida ao banco.
      const { error: tierDelErr } = await supabase
        .from("product_price_tiers")
        .delete()
        .eq("product_id", finalProductId!);

      // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
      // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
      // escondendo a causa. O erro real sobe aqui.
      if (tierDelErr) throw tierDelErr;
      if (tiers.length > 0) {
        const { error: tierErr } = await supabase
          .from("product_price_tiers")
          .insert(tiers.map((t) => ({ ...t, product_id: finalProductId! })));
        if (tierErr) throw tierErr;
      }

      // Variações: substituição do estado final, como nas faixas. A UNIQUE por
      // (product_id, lower(name)) torna o delete-then-insert mais simples e
      // previsível que tentar casar linha por linha.
      const { error: varDelErr } = await supabase
        .from("product_variants")
        .delete()
        .eq("product_id", finalProductId!);
      // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
      // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
      // escondendo a causa. O erro real sobe aqui.
      if (varDelErr) throw varDelErr;
      if (variants.length > 0) {
        const { error: varErr } = await supabase.from("product_variants").insert(
          variants.map((v) => ({
            product_id: finalProductId!,
            name: v.name,
            price_adjustment: v.price_adjustment,
            sort_order: v.sort_order,
          })),
        );
        if (varErr) throw varErr;
      }

      // Datas comemorativas marcadas para este produto.
      const { error: dateDelErr } = await supabase
        .from("product_commemorative_dates")
        .delete()
        .eq("product_id", finalProductId!);
      // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
      // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
      // escondendo a causa. O erro real sobe aqui.
      if (dateDelErr) throw dateDelErr;
      if (dates.length > 0) {
        const { error: dateErr } = await supabase
          .from("product_commemorative_dates")
          .insert(dates.map((date_id) => ({ product_id: finalProductId!, date_id })));
        if (dateErr) throw dateErr;
      }

      // Mesma estratégia para as facetas: estado final substitui o anterior.
      const { error: facetDelErr } = await supabase
        .from("product_facets")
        .delete()
        .eq("product_id", finalProductId!);
      // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
      // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
      // escondendo a causa. O erro real sobe aqui.
      if (facetDelErr) throw facetDelErr;
      if (facets.length > 0) {
        const { error: facetErr } = await supabase
          .from("product_facets")
          .insert(facets.map((term_id) => ({ product_id: finalProductId!, term_id })));
        if (facetErr) throw facetErr;
      }

      // As fotos vêm DEPOIS das faixas e das facetas, de propósito. Antes era o
      // contrário: o produto era inserido, as fotos subiam, e um erro de upload
      // caía no catch — deixando o produto salvo SEM faixa de preço e SEM
      // faceta. O vendedor via a mensagem de erro, não percebia que o produto
      // já existia, e cadastrava de novo. Agora o que é dado estruturado é
      // gravado primeiro, e falha de imagem não desfaz nem bloqueia o resto.

      // Remoções pedidas no formulário são aplicadas só aqui.
      const paraRemover = images.filter((i) => i.removed && i.id);
      for (const img of paraRemover) {
        const { error } = await supabase.from("product_images").delete().eq("id", img.id!);
        if (!error) await deleteFile("product-images", img.path);
      }

      // `sort_order` recalculado pela posição atual, para não ficar com buraco
      // nem valor repetido depois de uma remoção.
      const visiveis = images.filter((i) => !i.removed);
      const falhas: string[] = [];
      for (const [ordem, img] of visiveis.entries()) {
        try {
          if (img.isNew && img.file) {
            await uploadFile("product-images", img.path, img.file);
            const { error } = await supabase.from("product_images").insert({
              product_id: finalProductId!,
              url: img.path,
              sort_order: ordem,
              is_primary: ordem === 0,
            });
            if (error) throw error;
          } else if (img.id) {
            const { error } = await supabase
              .from("product_images")
              .update({ sort_order: ordem })
              .eq("id", img.id);
            if (error) throw error;
          }
        } catch (imgErr: unknown) {
          falhas.push(pgErrorMessage(imgErr, "falha ao enviar foto"));
        }
      }

      // Reenvio à análise. A UI do painel promete, em dois lugares, que salvar
      // um produto rejeitado o devolve para a fila de moderação — e isso nunca
      // existiu: a trigger `products_guard_owner_update` bloqueia (com razão)
      // qualquer alteração de `moderation_status` feita pelo dono, então o
      // produto ficava rejeitado para sempre. A RPC
      // `request_product_remoderation` faz só a transição
      // 'rejected' -> 'pending', e só para produto de quem chama.
      let reenviado = false;
      if (productId && moderationStatus === "rejected") {
        const { error: reErr } = await supabase.rpc("request_product_remoderation", {
          _product_id: productId,
        });
        if (reErr) {
          toast.error(pgErrorMessage(reErr, "Não foi possível reenviar para análise"));
        } else {
          reenviado = true;
          qc.invalidateQueries({ queryKey: ["edit-product", productId] });
        }
      }

      qc.invalidateQueries({ queryKey: ["my-products"] });
      if (falhas.length > 0) {
        toast.warning(
          `Produto ${productId ? "atualizado" : "criado"}, mas ${falhas.length} foto(s) não subiram.`,
          { description: `${falhas[0]} Você pode tentar de novo editando o produto.` },
        );
      } else if (reenviado) {
        toast.success("Produto atualizado e reenviado para análise!", {
          description: "A curadoria revisa em até 24 horas úteis.",
        });
      } else {
        toast.success(productId ? "Produto atualizado!" : "Produto criado!");
      }
      navigate({ to: "/painel/produtos" });
    } catch (err: unknown) {
      toast.error(pgErrorMessage(err, "Erro ao salvar produto"));
    }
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
      {/* Images */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fotos do produto</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {images.map((img, i) =>
              img.removed ? null : (
                <div
                  key={i}
                  className="group relative aspect-square overflow-hidden rounded-lg border bg-muted"
                >
                  {img.previewUrl && (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={img.previewUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                  {i === 0 && (
                    <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                      Capa
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute right-1 top-1 rounded-full bg-background/90 p-1 opacity-0 shadow transition-opacity group-hover:opacity-100"
                    aria-label="Remover"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ),
            )}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary">
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={handleAddImages}
              />
              <Upload className="h-5 w-5" />
              <span className="text-xs">Adicionar</span>
            </label>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">A primeira imagem é usada como capa.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações do produto</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              maxLength={200}
              {...register("name")}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
            />
            <FieldError id="name" message={errors.name?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category_id">Categoria</Label>
            <Controller
              control={control}
              name="category_id"
              render={({ field }) => (
                <Select
                  value={field.value ?? undefined}
                  onValueChange={(v) => field.onChange(v || null)}
                >
                  <SelectTrigger id="category_id">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="short_description">Descrição curta (uma linha)</Label>
            <Textarea
              id="short_description"
              rows={2}
              maxLength={300}
              {...register("short_description")}
              aria-invalid={!!errors.short_description}
              aria-describedby={errors.short_description ? "short_description-error" : undefined}
            />
            <FieldError id="short_description" message={errors.short_description?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Descrição completa</Label>
            <Textarea
              id="description"
              rows={6}
              {...register("description")}
              aria-invalid={!!errors.description}
              aria-describedby={errors.description ? "description-error" : undefined}
            />
            <FieldError id="description" message={errors.description?.message} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Preço e pedido</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Controller
              control={control}
              name="price_on_request"
              render={({ field }) => (
                <Switch
                  id="price_on_request"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <Label htmlFor="price_on_request" className="cursor-pointer">
              Preço sob consulta
            </Label>
          </div>
          {!priceOnRequest && (
            <div className="space-y-1.5">
              <Label htmlFor="price">Preço (R$)</Label>
              <Input
                id="price"
                type="text"
                inputMode="decimal"
                placeholder="Ex: 15.90"
                {...register("price")}
                aria-invalid={!!errors.price}
                aria-describedby={errors.price ? "price-error price-lido" : "price-lido"}
              />
              <FieldError id="price" message={errors.price?.message} />
              <p id="price-lido" className="text-xs text-muted-foreground" aria-live="polite">
                {precoDigitado?.trim()
                  ? precoLido
                    ? `Vai salvar ${precoLido}.`
                    : "Não entendi este valor. Use, por exemplo, 1.500,50."
                  : null}
              </p>
            </div>
          )}
          {!priceOnRequest && (
            <div className="space-y-1.5">
              <Label htmlFor="promo_price">Preço promocional (R$)</Label>
              <Input
                id="promo_price"
                type="text"
                inputMode="decimal"
                placeholder="Ex: 12.90"
                {...register("promo_price")}
                aria-invalid={!!errors.promo_price}
                aria-describedby={
                  errors.promo_price ? "promo_price-error promo_price-lido" : "promo_price-lido"
                }
              />
              <FieldError id="promo_price" message={errors.promo_price?.message} />
              <p
                id="promo_price-lido"
                className="text-xs text-muted-foreground"
                aria-live="polite"
              >
                {promoDigitado?.trim()
                  ? promoLido
                    ? `Vai salvar ${promoLido}.`
                    : "Não entendi este valor. Use, por exemplo, 1.500,50."
                  : null}
              </p>
              <p className="text-xs text-muted-foreground">
                Se preenchido, o produto aparece em <strong>/ofertas</strong> com o desconto
                calculado automaticamente.
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="min_order_quantity">Pedido mínimo</Label>
              <Input
                id="min_order_quantity"
                type="number"
                min={1}
                {...register("min_order_quantity")}
                aria-invalid={!!errors.min_order_quantity}
                aria-describedby={
                  errors.min_order_quantity ? "min_order_quantity-error" : undefined
                }
              />
              <FieldError id="min_order_quantity" message={errors.min_order_quantity?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="production_time_days">Prazo de produção (dias)</Label>
              <Input
                id="production_time_days"
                type="number"
                min={1}
                {...register("production_time_days")}
                aria-invalid={!!errors.production_time_days}
                aria-describedby={
                  errors.production_time_days ? "production_time_days-error" : undefined
                }
              />
              <FieldError
                id="production_time_days"
                message={errors.production_time_days?.message}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <PriceTiersEditor drafts={tierDrafts} onChange={setTierDrafts} />

      <FacetsPicker
        value={facetIds}
        onChange={setFacetIds}
        disabled={isSubmitting}
        suggestText={`${watch("name") ?? ""} ${watch("description") ?? ""}`}
      />

      <VariantsEditor drafts={variantDrafts} onChange={setVariantDrafts} />

      <CommemorativeDatesPicker value={dateIds} onChange={setDateIds} disabled={isSubmitting} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Especificações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sku">SKU (referência do fornecedor)</Label>
            <Input id="sku" placeholder="Ex: PR-1234" {...register("sku")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="material">Material</Label>
            <Input id="material" placeholder="Ex: Plástico ABS" {...register("material")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dimensions">Dimensões</Label>
            <Input id="dimensions" placeholder="Ex: 10 x 5 x 2 cm" {...register("dimensions")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="colors">Cores (separadas por vírgula)</Label>
            <Input id="colors" placeholder="Ex: Azul, Vermelho, Preto" {...register("colors")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customization_options">Opções de personalização</Label>
            <Textarea
              id="customization_options"
              rows={3}
              placeholder="Ex: Logo em silk-screen, gravação a laser..."
              {...register("customization_options")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Vitrines e mídia</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Controller
              control={control}
              name="is_clearance"
              render={({ field }) => (
                <Switch id="is_clearance" checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
            <Label htmlFor="is_clearance" className="cursor-pointer">
              Ponta de estoque <span className="text-muted-foreground">(exibe em /ofertas)</span>
            </Label>
          </div>
          <div className="flex items-center gap-3">
            <Controller
              control={control}
              name="is_unusual"
              render={({ field }) => (
                <Switch id="is_unusual" checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
            <Label htmlFor="is_unusual" className="cursor-pointer">
              Brinde inusitado <span className="text-muted-foreground">(exibe em /inusitados)</span>
            </Label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="video_url">Vídeo do produto (URL)</Label>
            <Input
              id="video_url"
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              {...register("video_url")}
              aria-invalid={!!errors.video_url}
              aria-describedby={errors.video_url ? "video_url-error" : undefined}
            />
            <FieldError id="video_url" message={errors.video_url?.message} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center gap-3 p-5">
          <Controller
            control={control}
            name="is_active"
            render={({ field }) => (
              <Switch id="is_active" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <Label htmlFor="is_active" className="cursor-pointer">
            Produto ativo (visível no portal)
          </Label>
        </CardContent>
      </Card>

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
