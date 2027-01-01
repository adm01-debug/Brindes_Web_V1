/**
 * Salvamento do produto (E158).
 *
 * O corpo do `onSubmit` foi extraído de `product-form.tsx` sem mudar a ordem
 * nem a regra de nenhuma gravação: produto, faixas de preço, variações, datas,
 * facetas e só então as fotos; e por último o reenvio à moderação. Serviços
 * (upload, RPC, mensagens) continuam os mesmos; a diferença é que cada etapa
 * fica legível e testável.
 */
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { deleteFile, uploadFile } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";
import { dedupeFacetIds } from "@/lib/facets";
import { draftsToTiers, type PriceTierDraft } from "@/lib/price-tiers";
import { draftsToVariants, type ProductVariantDraft } from "@/lib/product-variants";
import { montarPayload, validarProduto, type ProdutoFormValues } from "@/lib/product-form";
import type { ProductInput } from "@/lib/schemas";
import type { ProductImageState } from "@/hooks/use-product-draft";

export type SalvamentoDoProduto = {
  companyId: string;
  productId?: string;
  moderationStatus?: "pending" | "approved" | "rejected" | null;
  tierDrafts: PriceTierDraft[];
  variantDrafts: ProductVariantDraft[];
  facetIds: string[];
  dateIds: string[];
  images: ProductImageState[];
  maxDates: number;
  aoErrarCampo: (campo: string, mensagem: string) => void;
};

async function gravarProduto(campos: ProductInput & { company_id: string }, productId?: string) {
  if (productId) {
    const { error } = await supabase.from("products").update(campos).eq("id", productId);
    if (error) throw error;
    return productId;
  }
  const { data, error } = await supabase.from("products").insert(campos).select("id").single();
  if (error) throw error;
  return data.id;
}

async function substituirFaixas(tiers: ReturnType<typeof draftsToTiers>, productId: string) {
  const { error: tierDelErr } = await supabase
    .from("product_price_tiers")
    .delete()
    .eq("product_id", productId);
  // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
  // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
  // escondendo a causa. O erro real sobe aqui.
  if (tierDelErr) throw tierDelErr;
  if (tiers.length === 0) return;
  const { error: tierErr } = await supabase
    .from("product_price_tiers")
    .insert(tiers.map((t) => ({ ...t, product_id: productId })));
  if (tierErr) throw tierErr;
}

async function substituirVariacoes(
  variants: ReturnType<typeof draftsToVariants>,
  productId: string,
) {
  // Variações: substituição do estado final, como nas faixas. A UNIQUE por
  // (product_id, lower(name)) torna o delete-then-insert mais simples e
  // previsível que tentar casar linha por linha.
  const { error: varDelErr } = await supabase
    .from("product_variants")
    .delete()
    .eq("product_id", productId);
  // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
  // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
  // escondendo a causa. O erro real sobe aqui.
  if (varDelErr) throw varDelErr;
  if (variants.length === 0) return;
  const { error: varErr } = await supabase.from("product_variants").insert(
    variants.map((v) => ({
      product_id: productId,
      name: v.name,
      price_adjustment: v.price_adjustment,
      sort_order: v.sort_order,
    })),
  );
  if (varErr) throw varErr;
}

async function substituirDatas(dates: string[], productId: string) {
  // Datas comemorativas marcadas para este produto.
  const { error: dateDelErr } = await supabase
    .from("product_commemorative_dates")
    .delete()
    .eq("product_id", productId);
  // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
  // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
  // escondendo a causa. O erro real sobe aqui.
  if (dateDelErr) throw dateDelErr;
  if (dates.length === 0) return;
  const { error: dateErr } = await supabase
    .from("product_commemorative_dates")
    .insert(dates.map((date_id) => ({ product_id: productId, date_id })));
  if (dateErr) throw dateErr;
}

async function substituirFacetas(facets: string[], productId: string) {
  // Mesma estratégia para as facetas: estado final substitui o anterior.
  const { error: facetDelErr } = await supabase
    .from("product_facets")
    .delete()
    .eq("product_id", productId);
  // `supabase-js` nao lanca: sem checar, um delete negado por RLS ou por
  // rede deixava as linhas antigas e o insert seguinte falhava no UNIQUE,
  // escondendo a causa. O erro real sobe aqui.
  if (facetDelErr) throw facetDelErr;
  if (facets.length === 0) return;
  const { error: facetErr } = await supabase
    .from("product_facets")
    .insert(facets.map((term_id) => ({ product_id: productId, term_id })));
  if (facetErr) throw facetErr;
}

async function gravarFotos(images: ProductImageState[], productId: string) {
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
          product_id: productId,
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
  return falhas;
}

/**
 * Reenvio à análise. A UI do painel promete, em dois lugares, que salvar
 * um produto rejeitado o devolve para a fila de moderação — e isso nunca
 * existiu: a trigger `products_guard_owner_update` bloqueia (com razão)
 * qualquer alteração de `moderation_status` feita pelo dono, então o
 * produto ficava rejeitado para sempre. A RPC
 * `request_product_remoderation` faz só a transição
 * 'rejected' -> 'pending', e só para produto de quem chama.
 */
async function reenviarParaModeracao(contexto: SalvamentoDoProduto): Promise<boolean> {
  if (!contexto.productId || contexto.moderationStatus !== "rejected") return false;
  const { error } = await supabase.rpc("request_product_remoderation", {
    _product_id: contexto.productId,
  });
  if (error) {
    toast.error(pgErrorMessage(error, "Não foi possível reenviar para análise"));
    return false;
  }
  return true;
}

/** Valida o formulário; devolve o payload pronto ou o primeiro erro. */
function validarParaSalvar(
  values: ProdutoFormValues,
  contexto: SalvamentoDoProduto,
): { ok: false; mensagem: string } | { ok: true; payload: ProductInput } {
  const montado = montarPayload(values);
  if (!montado.ok) {
    if (montado.issues) {
      for (const issue of montado.issues) {
        const campo = issue.path[0];
        if (typeof campo === "string") contexto.aoErrarCampo(campo, issue.message);
      }
    }
    return { ok: false, mensagem: montado.mensagem };
  }

  // Faixas de preço: valida cada linha isoladamente e depois o conjunto
  // (ordem, sobreposição e limite), espelhando as regras do banco.
  // Variações: mesma estratégia das faixas. Facetas: deduplica e valida o
  // limite antes de chamar o banco (ver src/lib/product-form.ts).
  const tiers = draftsToTiers(contexto.tierDrafts);
  const variants = draftsToVariants(contexto.variantDrafts);
  const facets = dedupeFacetIds(contexto.facetIds);
  const invalido = validarProduto({ tiers, variants, facets });
  if (invalido) return { ok: false, mensagem: invalido.mensagem };
  return { ok: true, payload: montado.payload };
}

/** Grava o produto e todos os seus filhos; dispara o reenvio à moderação. */
export async function salvarProduto(
  values: ProdutoFormValues,
  contexto: SalvamentoDoProduto,
): Promise<void> {
  const validado = validarParaSalvar(values, contexto);
  if (!validado.ok) {
    toast.error(validado.mensagem);
    return;
  }
  const tiers = draftsToTiers(contexto.tierDrafts);
  const variants = draftsToVariants(contexto.variantDrafts);
  const facets = dedupeFacetIds(contexto.facetIds);
  const dates = [...new Set(contexto.dateIds)].slice(0, contexto.maxDates);
  const payload = { ...validado.payload, company_id: contexto.companyId };

  try {
    const finalProductId = await gravarProduto(payload, contexto.productId);
    await substituirFaixas(tiers, finalProductId);
    await substituirVariacoes(variants, finalProductId);
    await substituirDatas(dates, finalProductId);
    await substituirFacetas(facets, finalProductId);
    const falhas = await gravarFotos(contexto.images, finalProductId);
    const reenviado = await reenviarParaModeracao(contexto);

    if (falhas.length > 0) {
      toast.warning(
        `Produto ${contexto.productId ? "atualizado" : "criado"}, mas ${falhas.length} foto(s) não subiram.`,
        { description: `${falhas[0]} Você pode tentar de novo editando o produto.` },
      );
    } else if (reenviado) {
      toast.success("Produto atualizado e reenviado para análise!", {
        description: "A curadoria revisa em até 24 horas úteis.",
      });
    } else {
      toast.success(contexto.productId ? "Produto atualizado!" : "Produto criado!");
    }
  } catch (err: unknown) {
    toast.error(pgErrorMessage(err, "Erro ao salvar produto"));
  }
}
