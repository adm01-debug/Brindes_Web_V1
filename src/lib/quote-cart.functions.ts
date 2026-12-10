import { createServerFn } from "@tanstack/react-start";
import { z } from "@/lib/zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const QuoteCartItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().int().min(1).nullable(),
  /** Automático: referência de preço de tabela montada na adição. */
  notes: z.string().max(500).nullable(),
  /** Texto livre do comprador para este item. */
  customer_notes: z.string().max(500).nullable().optional(),
});

export type RemoteQuoteCartItem = {
  product_id: string;
  quantity: number | null;
  notes: string | null;
  customer_notes: string | null;
  added_at: string;
};

/**
 * Carrinho de orçamento persistente (tabela `quote_cart_items`).
 *
 * As quatro funções abaixo precisam do middleware `requireSupabaseAuth`: é ele
 * que valida o Bearer token enviado pelo `attachSupabaseAuth` (registrado como
 * `functionMiddleware` global em `src/start.ts`) e injeta no `context` um
 * client Supabase já no escopo do usuário — o que faz a RLS
 * `auth.uid() = user_id` valer de verdade. Sem ele, `context.supabase` e
 * `context.userId` chegavam `undefined` e todas as chamadas falhavam em
 * silêncio: a leitura devolvia lista vazia e as escritas devolviam
 * `{ success: false }`, que o hook não inspecionava. O efeito era o carrinho
 * nunca sincronizar entre dispositivos, sem nenhum erro visível.
 *
 * Erros são propagados (throw) em vez de devolvidos como `{ success: false }`,
 * para que `useQuoteCart` os capture e reporte em vez de os engolir.
 */

export const getQuoteCart = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RemoteQuoteCartItem[]> => {
    const { supabase } = context;

    // A RLS já restringe as linhas ao usuário do token; o filtro explícito por
    // user_id seria redundante.
    const { data, error } = await supabase
      .from("quote_cart_items")
      .select("product_id, quantity, notes, customer_notes, added_at")
      .order("added_at", { ascending: true });

    if (error) throw error;
    return (data ?? []) as RemoteQuoteCartItem[];
  });

export const syncQuoteCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => z.array(QuoteCartItemSchema).max(50).parse(data))
  .handler(async ({ data: items, context }) => {
    const { supabase, userId } = context;
    if (items.length === 0) return { success: true, synced: 0 };

    const toUpsert = items.map((item) => ({ user_id: userId, ...item }));

    const { error } = await supabase
      .from("quote_cart_items")
      .upsert(toUpsert, { onConflict: "user_id,product_id" });

    if (error) throw error;
    return { success: true, synced: items.length };
  });

export const removeFromQuoteCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => z.object({ product_id: z.string().uuid() }).parse(data))
  .handler(async ({ data: { product_id }, context }) => {
    const { supabase, userId } = context;

    const { error } = await supabase
      .from("quote_cart_items")
      .delete()
      .eq("user_id", userId)
      .eq("product_id", product_id);

    if (error) throw error;
    return { success: true };
  });

export const clearQuoteCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { error } = await supabase.from("quote_cart_items").delete().eq("user_id", userId);

    if (error) throw error;
    return { success: true };
  });
