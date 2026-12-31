import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import type { RemoteQuoteCartItem } from "@/lib/quote-cart.functions";
import {
  getQuoteCart as getQuoteCartFn,
  syncQuoteCart as syncQuoteCartFn,
  removeFromQuoteCart as removeFromQuoteCartFn,
  clearQuoteCart as clearQuoteCartFn,
} from "@/lib/quote-cart.functions";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { agendarPorItem, dispararPendentes, type FilaAgendada } from "@/lib/quote-cart-debounce";
import {
  MAX_ITEMS,
  EVENT,
  avisarCarrinhoSoLocal,
  limparAvisoCarrinho,
  cartQueryOptions,
  quoteCartKey,
  readLocal,
  useCartUser,
  useLocalCartItems,
  writeLocal,
  type QuoteCartItem,
} from "./quote-cart-cache";

export {
  avisarCarrinhoSoLocal,
  limparAvisoCarrinho,
  QUOTE_CART_STORAGE_KEY,
  type QuoteCartItem,
} from "./quote-cart-cache";
export function useQuoteCart() {
  const user = useCartUser();
  const queryClient = useQueryClient();
  const chave = quoteCartKey(user?.id);
  const local = useQuery({
    queryKey: quoteCartKey(null),
    queryFn: () => readLocal(),
    enabled: !user,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const remoto = useQuery({ ...cartQueryOptions(user?.id ?? null, chave), enabled: !!user });
  const items = useLocalCartItems();
  const hydrated = user ? remoto.isSuccess : local.isSuccess;
  const atualizar = useCallback(
    (next: QuoteCartItem[]) => {
      writeLocal(next);
      queryClient.setQueryData(chave, next);
    },
    [queryClient, chave],
  );

  const getQuoteCart = useServerFn(getQuoteCartFn);
  const syncQuoteCart = useServerFn(syncQuoteCartFn);
  const removeFromQuoteCart = useServerFn(removeFromQuoteCartFn);
  const clearQuoteCart = useServerFn(clearQuoteCartFn);

  // Inicialização e sincronização nos DOIS sentidos.
  //
  // A versão anterior só subia: mandava para o servidor o que existia apenas
  // no localStorage e ignorava o contrário. Quem montava o carrinho no
  // computador e abria o portal no celular via carrinho VAZIO, embora os itens
  // estivessem gravados em `quote_cart_items` — ou seja, a persistência que a
  // tabela existe para oferecer não chegava ao usuário. Agora o que está só no
  // servidor também é trazido para a sessão local.
  useEffect(() => {
    const init = async () => {
      let localItems = readLocal();

      if (user) {
        try {
          const remoteItems = await getQuoteCart();
          const remoteIds = new Set(remoteItems.map((i: RemoteQuoteCartItem) => i.product_id));
          const localIds = new Set(localItems.map((i) => i.product_id));

          // 1) Sobe o que só existe local.
          const localOnly = localItems.filter((i) => !remoteIds.has(i.product_id));
          if (localOnly.length > 0) {
            await syncQuoteCart({
              data: localOnly.map((i) => ({
                product_id: i.product_id,
                quantity: i.quantity,
                notes: i.notes,
                customer_notes: i.customer_notes,
              })),
            });
            limparAvisoCarrinho();
          }

          // 2) Baixa o que só existe no servidor. As server functions devolvem
          // apenas product_id/quantity/notes, então os dados de exibição (nome,
          // empresa, imagem) vêm do catálogo — filtrados pelo que está
          // publicado, para o carrinho não ressuscitar produto despublicado.
          const remoteOnly = remoteItems.filter(
            (r: RemoteQuoteCartItem) => !localIds.has(r.product_id),
          );
          let baixados: QuoteCartItem[] = [];
          if (remoteOnly.length > 0) {
            const { data: produtos, error } = await supabase
              .from("products")
              .select(
                "id, name, company_id, company:companies!inner(name, status), images:product_images(url, alt_text, sort_order, is_primary)",
              )
              .in(
                "id",
                remoteOnly.map((r: RemoteQuoteCartItem) => r.product_id),
              )
              .eq("is_active", true)
              .eq("moderation_status", "approved")
              .is("deleted_at", null)
              .eq("company.status", "approved");
            if (error) throw error;

            baixados = (produtos ?? []).map((prod) => {
              const remoto = remoteOnly.find((r: RemoteQuoteCartItem) => r.product_id === prod.id)!;
              const imagens = [...(prod.images ?? [])].sort(
                (x, y) =>
                  Number(y.is_primary) - Number(x.is_primary) || x.sort_order - y.sort_order,
              );
              return {
                product_id: prod.id,
                product_name: prod.name,
                company_id: prod.company_id,
                company_name: prod.company?.name ?? null,
                image_url: imagens[0]?.url ?? null,
                quantity: remoto.quantity,
                notes: remoto.notes,
                customer_notes: remoto.customer_notes,
                added_at: Date.parse(remoto.added_at) || Date.now(),
              } satisfies QuoteCartItem;
            });
          }

          // 3) Reconcilia. O localStorage é relido AGORA, e não o snapshot do
          // começo: entre os awaits o usuário pode ter adicionado item em outra
          // aba, e usar o snapshot antigo apagaria essa adição.
          const atual = readLocal();
          const porId = new Map(atual.map((i) => [i.product_id, i]));
          for (const b of baixados) if (!porId.has(b.product_id)) porId.set(b.product_id, b);
          // Quantidade e observação do servidor são a fonte de verdade para o
          // que já existia nos dois lados.
          for (const r of remoteItems as RemoteQuoteCartItem[]) {
            const existente = porId.get(r.product_id);
            if (existente)
              porId.set(r.product_id, {
                ...existente,
                quantity: r.quantity,
                notes: r.notes,
                customer_notes: r.customer_notes,
              });
          }

          localItems = [...porId.values()]
            .sort((a, b) => a.added_at - b.added_at)
            .slice(0, MAX_ITEMS);
          writeLocal(localItems);
        } catch (err) {
          reportLovableError(err, { context: "quote_cart_sync_init" });
          avisarCarrinhoSoLocal();
        }
      }

      return localItems;
    };

    const sync = () => {
      queryClient.setQueryData(chave, readLocal());
    };
    void init().then(sync);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
    // `useServerFn` devolve um callback memoizado com deps estáveis (router +
    // import de módulo), então incluí-lo aqui não re-executa o efeito.
  }, [user, getQuoteCart, syncQuoteCart, queryClient, chave]);

  const has = useCallback(
    (productId: string) => items.some((i) => i.product_id === productId),
    [items],
  );

  const agendadas = useRef<FilaAgendada>(new Map());

  const agendar = useCallback((chave: string, executar: () => Promise<void>) => {
    agendarPorItem(agendadas.current, chave, executar);
  }, []);

  /** Dispara agora o que estiver esperando (blur do campo ou fechamento da gaveta). */
  const sincronizarPendentes = useCallback((chave?: string) => {
    dispararPendentes(agendadas.current, chave);
  }, []);

  // Sair da pagina nao pode perder a ultima edicao.
  useEffect(() => {
    const despachar = () => sincronizarPendentes();
    window.addEventListener("beforeunload", despachar);
    return () => {
      window.removeEventListener("beforeunload", despachar);
      despachar();
    };
  }, [sincronizarPendentes]);

  const add = useCallback(
    async (
      item: Omit<QuoteCartItem, "added_at" | "customer_notes"> & { customer_notes?: string | null },
    ) => {
      const current = readLocal();
      if (current.some((i) => i.product_id === item.product_id)) return current;
      if (current.length >= MAX_ITEMS) return current;

      const next = [
        ...current,
        { ...item, customer_notes: item.customer_notes ?? null, added_at: Date.now() },
      ];
      atualizar(next);

      if (user) {
        try {
          await syncQuoteCart({
            data: [
              {
                product_id: item.product_id,
                quantity: item.quantity,
                notes: item.notes,
                customer_notes: item.customer_notes ?? null,
              },
            ],
          });
          limparAvisoCarrinho();
        } catch (err) {
          reportLovableError(err, { context: "quote_cart_add_sync" });
          avisarCarrinhoSoLocal();
        }
      }
      return next;
    },
    [user, syncQuoteCart, atualizar],
  );

  const remove = useCallback(
    async (productId: string) => {
      const next = readLocal().filter((i) => i.product_id !== productId);
      atualizar(next);

      if (user) {
        try {
          await removeFromQuoteCart({ data: { product_id: productId } });
          limparAvisoCarrinho();
        } catch (err) {
          reportLovableError(err, { context: "quote_cart_remove_sync" });
          avisarCarrinhoSoLocal();
        }
      }
      return next;
    },
    [user, removeFromQuoteCart, atualizar],
  );

  /**
   * E136 (PERF-05): gravar a cada tecla gerava um POST por caractere e as
   * respostas podiam chegar fora de ordem. Grava local na hora e sincroniza
   * 600 ms depois da ultima tecla, por item.
   */
  const updateQuantity = useCallback(
    async (productId: string, quantity: number | null) => {
      const next = readLocal().map((i) => (i.product_id === productId ? { ...i, quantity } : i));
      atualizar(next);

      if (user) {
        const atualizado = next.find((i) => i.product_id === productId);
        agendar(`qty:${productId}`, async () => {
          try {
            await syncQuoteCart({
              data: [
                {
                  product_id: productId,
                  quantity,
                  notes: atualizado?.notes || null,
                  customer_notes: atualizado?.customer_notes || null,
                },
              ],
            });
            limparAvisoCarrinho();
          } catch (err) {
            reportLovableError(err, { context: "quote_cart_qty_sync" });
            avisarCarrinhoSoLocal();
          }
        });
      }
      return next;
    },
    [user, syncQuoteCart, atualizar, agendar],
  );

  /**
   * Observação do COMPRADOR, em `customer_notes` — nunca em `notes`.
   *
   * `notes` carrega a referência automática de preço de tabela que
   * `AddToQuoteCartButton` monta na hora de adicionar (ver aquele arquivo).
   * Até esta correção, `QuoteCartDrawer` ligava o campo de texto do comprador
   * direto em `notes`: qualquer edição SOBRESCREVIA essa referência, e o
   * vendedor perdia o preço de tabela que o comprador tinha visto na vitrine.
   */
  const updateNotes = useCallback(
    async (productId: string, notes: string | null) => {
      // O texto é guardado exatamente como o comprador digitou. Aparar aqui, a
      // cada tecla, apagava o espaço antes da letra seguinte: "gravação a
      // laser" virava "gravaçãoalaser" e a instrução chegava ilegível ao
      // fornecedor. O espaço das pontas só sai na hora de enviar ao servidor.
      const texto = notes && notes.trim().length > 0 ? notes.slice(0, 500) : null;
      const clean = texto ? texto.trim() : null;
      const next = readLocal().map((i) =>
        i.product_id === productId ? { ...i, customer_notes: texto } : i,
      );
      atualizar(next);

      if (user) {
        const atualizado = next.find((i) => i.product_id === productId);
        agendar(`notes:${productId}`, async () => {
          try {
            await syncQuoteCart({
              data: [
                {
                  product_id: productId,
                  quantity: atualizado?.quantity || null,
                  notes: atualizado?.notes || null,
                  customer_notes: clean,
                },
              ],
            });
            limparAvisoCarrinho();
          } catch (err) {
            reportLovableError(err, { context: "quote_cart_notes_sync" });
            avisarCarrinhoSoLocal();
          }
        });
      }
      return next;
    },
    [user, syncQuoteCart, atualizar, agendar],
  );

  const clear = useCallback(async () => {
    atualizar([]);

    if (user) {
      try {
        await clearQuoteCart();
        limparAvisoCarrinho();
      } catch (err) {
        reportLovableError(err, { context: "quote_cart_clear_sync" });
        avisarCarrinhoSoLocal();
      }
    }
  }, [user, clearQuoteCart, atualizar]);

  return {
    items,
    hydrated,
    count: items.length,
    has,
    add,
    remove,
    sincronizarPendentes,
    updateQuantity,
    updateNotes,
    clear,
    maxItems: MAX_ITEMS,
  };
}
