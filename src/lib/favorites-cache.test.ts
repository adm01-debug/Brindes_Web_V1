const resposta: { data: { product_id: string | null }[] | null; error: unknown } = {
  data: [],
  error: null,
};
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const { fromMock } = vi.hoisted(() => {
  const fn = (() => {
    const f = vi.fn((..._a: unknown[]) => f);
    for (const m of ["select", "eq", "not", "insert", "delete"])
      (f as unknown as Record<string, unknown>)[m] = () => f;
    (f as unknown as Record<string, unknown>).then = (
      res: (v: unknown) => unknown,
      rej?: (e: unknown) => unknown,
    ) => Promise.resolve(resposta).then(res, rej);
    return f;
  })();
  return { fromMock: fn };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (...a: unknown[]) => fromMock(...a) },
}));

import {
  FAVORITES_STALE_MS,
  favoritesKey,
  fetchRemoteFavorites,
  migrateLocalFavoritesToRemote,
  toggleFavoriteInCache,
} from "@/lib/favorites-cache";

const mem = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

afterEach(() => {
  fromMock.mockClear();
  resposta.data = [];
  resposta.error = null;
  mem.clear();
});

describe("cache \u00fanico de favoritos (E132)", () => {
  it("24 pedidos simult\u00e2neos da mesma chave leem o servidor uma vez s\u00f3", async () => {
    resposta.data = [{ product_id: "p1" }, { product_id: "p2" }];
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: FAVORITES_STALE_MS } } });
    const key = favoritesKey("u1");
    const res = await Promise.all(
      Array.from({ length: 24 }, () =>
        qc.fetchQuery({ queryKey: key, queryFn: () => fetchRemoteFavorites("u1") }),
      ),
    );
    expect(res.every((r) => r.length === 2)).toBe(true);
    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  it("chaves diferentes n\u00e3o colidem com a lista de produtos de /favoritos", () => {
    expect(favoritesKey("u1")).toEqual(["favorites", "u1"]);
    expect(favoritesKey(null)).toEqual(["favorites", "anon"]);
    expect(favoritesKey("u1")[0]).not.toBe("favorite-products");
  });

  it("falha de leitura lan\u00e7a erro e n\u00e3o apaga os favoritos do navegador", async () => {
    resposta.error = { message: "rede" };
    resposta.data = null;
    mem.set("brindeshub:favorites:v1", JSON.stringify(["p9"]));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await expect(
      qc.fetchQuery({ queryKey: favoritesKey("u1"), queryFn: () => fetchRemoteFavorites("u1") }),
    ).rejects.toBeTruthy();
    expect(JSON.parse(mem.get("brindeshub:favorites:v1") ?? "[]")).toEqual(["p9"]);
    // Migra\u00e7\u00e3o com leitura falha devolve false e preserva o local.
    expect(await migrateLocalFavoritesToRemote("u1")).toBe(false);
    expect(mem.get("brindeshub:favorites:v1")).toBe(JSON.stringify(["p9"]));
  });

  it("toggle otimista: adiciona, desfaz quando o servidor recusa", async () => {
    const qc = new QueryClient();
    qc.setQueryData(favoritesKey("u1"), ["p1"]);
    resposta.error = null;
    expect(await toggleFavoriteInCache(qc, "u1", "p2")).toBe(true);
    expect(qc.getQueryData(favoritesKey("u1"))).toEqual(["p1", "p2"]);

    resposta.error = { code: "42501", message: "negado" };
    expect(await toggleFavoriteInCache(qc, "u1", "p3")).toBe(false);
    expect(qc.getQueryData(favoritesKey("u1"))).toEqual(["p1", "p2"]);
  });
});
