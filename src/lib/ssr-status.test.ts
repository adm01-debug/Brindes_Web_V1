import { describe, expect, it } from "vitest";
import { normalizeCatastrophicSsrResponse } from "../server";
import { captureSsrError, consumeLastCapturedError } from "./error-capture";

/**
 * Contrato do status de resposta quando o SSR falha.
 *
 * Travado depois da queda de 02/12/2026: o backend saiu do ar e o portal
 * respondeu 500. Para um crawler, 500 numa queda longa significa "quebrado";
 * 503 + Retry-After significa "volte depois" e preserva o ranking. O corpo já
 * renderizado (nossa página pt-BR) tem de ser mantido.
 */

function erroDeRede() {
  return Object.assign(new TypeError("fetch failed"), {
    cause: Object.assign(new Error("getaddrinfo ENOTFOUND db.supabase.co"), { code: "ENOTFOUND" }),
  });
}

function htmlResponse(status: number, body = "<html>Esta página não carregou</html>") {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

describe("normalizeCatastrophicSsrResponse", () => {
  it("promove 500 para 503 quando a causa foi dependência fora do ar", async () => {
    captureSsrError(erroDeRede());
    const res = await normalizeCatastrophicSsrResponse(htmlResponse(500));

    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(res.headers.get("cache-control")).toBe("no-store");
    // O HTML renderizado pelo boundary é preservado, não substituído.
    expect(await res.text()).toContain("Esta página não carregou");
  });

  it("mantém 500 quando o erro é defeito nosso", async () => {
    captureSsrError(new TypeError("x.map is not a function"));
    const res = await normalizeCatastrophicSsrResponse(htmlResponse(500));

    expect(res.status).toBe(500);
    expect(res.headers.get("retry-after")).toBeNull();
  });

  it("mantém 500 quando não há erro capturado", async () => {
    consumeLastCapturedError();
    const res = await normalizeCatastrophicSsrResponse(htmlResponse(500));
    expect(res.status).toBe(500);
  });

  it("não toca em resposta de sucesso", async () => {
    captureSsrError(erroDeRede());
    const ok = htmlResponse(200, "<html>home</html>");
    const res = await normalizeCatastrophicSsrResponse(ok);

    expect(res).toBe(ok);
    expect(res.status).toBe(200);
  });

  it("não toca em 404", async () => {
    const res = await normalizeCatastrophicSsrResponse(htmlResponse(404));
    expect(res.status).toBe(404);
  });

  it("substitui o 500 JSON genérico que o h3 deixa passar por uma página de verdade", async () => {
    consumeLastCapturedError();
    const h3 = new Response(JSON.stringify({ unhandled: true, message: "HTTPError" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
    const res = await normalizeCatastrophicSsrResponse(h3);

    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain("noindex");
  });

  it("classifica como 503 o 500 JSON do h3 cuja causa foi queda de dependência", async () => {
    captureSsrError(erroDeRede());
    const h3 = new Response(JSON.stringify({ unhandled: true, message: "HTTPError" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
    const res = await normalizeCatastrophicSsrResponse(h3);

    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
  });

  it("deixa passar 500 JSON que não é o envelope do h3", async () => {
    const outro = new Response(JSON.stringify({ error: "algo da api" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
    const res = await normalizeCatastrophicSsrResponse(outro);
    expect(res.status).toBe(500);
    expect(await res.text()).toContain("algo da api");
  });
});
