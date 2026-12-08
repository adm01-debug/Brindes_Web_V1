import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Por que este teste existe: `fetchWithRetry` e `getSignedUrlCached` ficaram
 * escritos e sem nenhum consumidor por semanas. Agora que estão ligados (hook
 * do IndexNow e painéis de produto), o comportamento que eles prometem passou a
 * ser contrato: retry em status transitório e dedup de URL assinada.
 */

describe("fetchWithRetry", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    vi.restoreAllMocks();
  });

  it("repete um 429 e devolve a resposta boa da tentativa seguinte", async () => {
    const { fetchWithRetry } = await import("./fetch-retry");
    let chamadas = 0;
    globalThis.fetch = vi.fn(async () => {
      chamadas += 1;
      if (chamadas === 1) {
        return new Response("throttled", { status: 429, headers: { "retry-after": "0" } });
      }
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    const res = await fetchWithRetry("https://exemplo.test/x", {}, { baseDelayMs: 1 });
    expect(res.status).toBe(200);
    expect(chamadas).toBe(2);
  });

  it("nao repete um 400, que e recusa definitiva", async () => {
    const { fetchWithRetry } = await import("./fetch-retry");
    let chamadas = 0;
    globalThis.fetch = vi.fn(async () => {
      chamadas += 1;
      return new Response("bad", { status: 400 });
    }) as unknown as typeof fetch;

    const res = await fetchWithRetry("https://exemplo.test/x", {}, { baseDelayMs: 1 });
    expect(res.status).toBe(400);
    expect(chamadas).toBe(1);
  });
});

describe("getSignedUrlCached", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("deduplica chamadas simultaneas do mesmo objeto numa unica requisicao", async () => {
    const createSignedUrl = vi.fn(async () => ({
      data: { signedUrl: "https://storage.test/a.jpg?sig=1" },
      error: null,
    }));
    vi.doMock("@/integrations/supabase/client", () => ({
      supabase: { storage: { from: () => ({ createSignedUrl }) } },
    }));

    const { getSignedUrlCached } = await import("./portal");
    // Três linhas do painel pedem a MESMA imagem ao mesmo tempo: é exatamente o
    // cenário que disparava uma requisição de assinatura por linha.
    const urls = await Promise.all([
      getSignedUrlCached("product-images", "empresa/foto.jpg"),
      getSignedUrlCached("product-images", "empresa/foto.jpg"),
      getSignedUrlCached("product-images", "empresa/foto.jpg"),
    ]);

    expect(urls).toEqual([
      "https://storage.test/a.jpg?sig=1",
      "https://storage.test/a.jpg?sig=1",
      "https://storage.test/a.jpg?sig=1",
    ]);
    expect(createSignedUrl).toHaveBeenCalledTimes(1);
  });
});
