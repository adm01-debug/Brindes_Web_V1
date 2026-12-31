import { useSyncExternalStore } from "react";
import { queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import type { RemoteQuoteCartItem } from "@/lib/quote-cart.functions";
import { useAuth } from "./use-auth";

/**
 * E133 (PERF-01): estado unico do carrinho de orcamento.
 *
 * Antes, cada instancia de `useQuoteCart` (um botao por cartao de produto)
 * chamava `getQuoteCart` ao montar. Agora o id do usuario e os itens vivem
 * num cache fora do React, com uma assinatura so de localStorage/CustomEvent,
 * e a leitura do servidor e uma query com chave ["quote-cart", user.id].
 */
export const STORAGE_KEY = "brindeshub:quote-cart:v1";
export const EVENT = "brindeshub:quote-cart-change";
export const MAX_ITEMS = 50;

/**
 * Aviso de que a alteração ficou só neste aparelho (E131 / QUAL-06).
 *
 * Os seis pontos de sincronização com a conta só mandavam o erro para o
 * relatório; o comprador não sabia que a mudança não chegou ao servidor. Uma
 * sequência seguida de falhas (rede caindo, troca de tecla a cada segundo)
 * mostra **um** aviso, e o id fixo substitui o anterior em vez de empilhar.
 */
const SYNC_AVISO_ID = "quote-cart-sync-aviso";
let syncAvisoVisivel = false;

export function avisarCarrinhoSoLocal(): void {
  if (syncAvisoVisivel) return;
  syncAvisoVisivel = true;
  toast.warning(
    "Sua alteração ficou só neste aparelho. O carrinho não sincronizou com a sua conta; assim que a conexão voltar, tente de novo.",
    {
      id: SYNC_AVISO_ID,
      duration: 6000,
      onDismiss: () => {
        syncAvisoVisivel = false;
      },
      onAutoClose: () => {
        syncAvisoVisivel = false;
      },
    },
  );
}

/** Sincronizou de novo: a próxima falha volta a avisar. */
export function limparAvisoCarrinho(): void {
  syncAvisoVisivel = false;
}

export type QuoteCartItem = {
  product_id: string;
  product_name: string;
  company_id: string;
  company_name: string | null;
  image_url: string | null;
  quantity: number | null;
  /** Automático: referência de preço de tabela (ver add-to-quote-cart-button). */
  notes: string | null;
  /** Texto livre do comprador para este item. */
  customer_notes: string | null;
  /** Pedido mínimo do fornecedor (só para aviso; não vai para o servidor). */
  min_order_quantity?: number | null;
  added_at: number;
};

export function readLocal(): QuoteCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (
      parsed
        .filter(
          (x) =>
            !!x &&
            typeof x.product_id === "string" &&
            typeof x.product_name === "string" &&
            typeof x.company_id === "string",
        )
        // Carrinho já salvo no navegador (de antes deste campo existir) não tem
        // `customer_notes`: normaliza na leitura, senão o campo chega
        // `undefined` e vaza como tal para o JSON enviado ao servidor.
        .map((x): QuoteCartItem => ({
          ...(x as QuoteCartItem),
          customer_notes: (x as QuoteCartItem).customer_notes ?? null,
        }))
        .slice(0, MAX_ITEMS)
    );
  } catch {
    return [];
  }
}

export function writeLocal(items: QuoteCartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* quota / modo privado — silencioso */
  }
}


/** Chave unica do carrinho por usuario (`anon` quando deslogado). */
export function quoteCartKey(userId: string | null | undefined): readonly unknown[] {
  return ["quote-cart", userId ?? "anon"];
}

export const QUOTE_CART_STORAGE_KEY = STORAGE_KEY;

let usuarioDoCarrinho: string | null = null;

/** E133 (PERF-01): o id do usuario logado e guardado fora do React para o cache ser lido por todas as instancias do hook sem cada uma refazer a leitura. */
export function useCartUser() {
  const { user } = useAuth();
  usuarioDoCarrinho = user?.id ?? null;
  return user;
}

type CarrinhoSnapshot = { chave: string; itens: QuoteCartItem[] };
let snapshot: CarrinhoSnapshot = { chave: "anon", itens: [] };

function lerSnapshot(userId: string | null): CarrinhoSnapshot {
  const chave = quoteCartKey(userId)[1] as string;
  if (snapshot.chave !== chave) snapshot = { chave, itens: readLocal() };
  return snapshot;
}

function assinarCarrinho(aoMudar: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const aoEvento = () => aoMudar();
  window.addEventListener(EVENT, aoEvento);
  window.addEventListener("storage", aoEvento);
  return () => {
    window.removeEventListener(EVENT, aoEvento);
    window.removeEventListener("storage", aoEvento);
  };
}

/** Itens do carrinho lidos da copia local (uma assinatura para todas as instancias do hook). */
export function useLocalCartItems(): QuoteCartItem[] {
  const userId = usuarioDoCarrinho;
  return useSyncExternalStore(
    assinarCarrinho,
    () => lerSnapshot(userId).itens,
    () => snapshot.itens,
  );
}

/** Opcoes de leitura do carrinho: logado busca a lista do servidor uma vez por sessao; deslogado nao busca. */
export function cartQueryOptions(
  userId: string | null,
  chave: readonly unknown[] = quoteCartKey(userId),
) {
  return queryOptions<RemoteQuoteCartItem[]>({
    queryKey: chave,
    queryFn: async (): Promise<RemoteQuoteCartItem[]> => {
      const { getQuoteCart } = await import("@/lib/quote-cart.functions");
      return (await getQuoteCart()) as RemoteQuoteCartItem[];
    },
    enabled: userId !== null,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}
