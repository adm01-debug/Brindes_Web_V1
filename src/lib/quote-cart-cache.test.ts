/**
 * E133 (PERF-01): estado unico do carrinho.
 *
 * Antes cada instancia de useQuoteCart chamava getQuoteCart ao montar (um
 * botao por cartao de produto). Agora a leitura e uma query unica por
 * ["quote-cart", user.id] compartilhada por todas as instancias.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getQuoteCartMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/quote-cart.functions", () => ({
  getQuoteCart: getQuoteCartMock,
  syncQuoteCart: vi.fn(),
  removeFromQuoteCart: vi.fn(),
  clearQuoteCart: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(), auth: { onAuthStateChange: vi.fn(), getSession: vi.fn() } },
}));

import { cartQueryOptions, quoteCartKey } from "@/hooks/quote-cart-cache";

const REMOTO = [
  {
    product_id: "p-1",
    quantity: 10,
    notes: "ref",
    customer_notes: null,
    added_at: "2026-12-01T10:00:00.000Z",
  },
];

describe("carrinho com estado unico (E133)", () => {
  beforeEach(() => {
    getQuoteCartMock.mockReset();
    getQuoteCartMock.mockResolvedValue(REMOTO);
  });

  it("26 leitores do carrinho com usuario logado geram 1 chamada a getQuoteCart", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const userId = "user-1";
    const chave = quoteCartKey(userId);
    const opcoes = cartQueryOptions(userId, chave);

    const observadores = Array.from({ length: 26 }, () => {
      const obs = new QueryObserver(client, opcoes);
      const unsubscribe = obs.subscribe(() => {});
      return { obs, unsubscribe };
    });

    await vi.waitFor(() => {
      for (const { obs } of observadores) expect(obs.getCurrentResult().data).toEqual(REMOTO);
    });

    expect(getQuoteCartMock).toHaveBeenCalledTimes(1);
    for (const { unsubscribe } of observadores) unsubscribe();
  });

  it("o item que so existe no servidor aparece na lista local depois da inicializacao", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const userId = "user-2";
    const dados = await client.fetchQuery(cartQueryOptions(userId, quoteCartKey(userId)));
    expect(dados).toHaveLength(1);
    expect(dados[0].product_id).toBe("p-1");
  });

  it("a chave e unica por usuario: anon nao colide com logado", () => {
    expect(quoteCartKey(null)).toEqual(["quote-cart", "anon"]);
    expect(quoteCartKey("user-a")).toEqual(["quote-cart", "user-a"]);
    expect(quoteCartKey("user-a")).not.toEqual(quoteCartKey("user-b"));
  });

  it("o hook deixa de guardar itens em estado proprio e le do cache unico", () => {
    const hook = readFileSync(resolve(process.cwd(), "src/hooks/use-quote-cart.ts"), "utf8");
    expect(hook).not.toMatch(/useState<QuoteCartItem/);
    expect(hook).toMatch(/useLocalCartItems\(\)/);
    expect(hook).toMatch(/useCartUser\(\)/);
    const cache = readFileSync(resolve(process.cwd(), "src/hooks/quote-cart-cache.ts"), "utf8");
    expect(cache).toMatch(/useSyncExternalStore/);
    expect(cache).toMatch(/cartQueryOptions/);
  });
});
