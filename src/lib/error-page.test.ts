import { describe, expect, it } from "vitest";
import { errorResponse, isUpstreamUnavailable, renderErrorPage } from "./error-page";

/**
 * Contrato da página de erro de último recurso.
 *
 * O que estes testes travam é a lição da queda real de 02/12: o backend saiu do
 * ar (DNS do projeto Supabase deixou de resolver) e o site respondeu 500 com
 * uma página em inglês e sem `noindex`. Para um crawler, 500 numa queda
 * prolongada é "quebrado"; o certo é 503 com Retry-After, que significa
 * "volte depois" e preserva o ranking.
 */

describe("isUpstreamUnavailable", () => {
  it("reconhece ENOTFOUND dentro da cadeia de cause do fetch do Node", () => {
    // Formato exato que o Node produz: topo genérico, motivo no cause.
    const causa = Object.assign(new Error("getaddrinfo ENOTFOUND db.supabase.co"), {
      code: "ENOTFOUND",
    });
    const erro = Object.assign(new TypeError("fetch failed"), { cause: causa });
    expect(isUpstreamUnavailable(erro)).toBe(true);
  });

  it("reconhece cause aninhado em mais de um nível", () => {
    const raiz = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), {
      code: "ECONNREFUSED",
    });
    const meio = Object.assign(new Error("supabase request failed"), { cause: raiz });
    const topo = Object.assign(new TypeError("fetch failed"), { cause: meio });
    expect(isUpstreamUnavailable(topo)).toBe(true);
  });

  it.each(["EAI_AGAIN", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "ECONNRESET"])(
    "reconhece %s",
    (code) => {
      expect(isUpstreamUnavailable(Object.assign(new Error("falhou"), { code }))).toBe(true);
    },
  );

  it("reconhece o error code 1016 do Cloudflare (origin DNS error)", () => {
    expect(isUpstreamUnavailable(new Error("error code: 1016"))).toBe(true);
  });

  it("NÃO classifica bug nosso como indisponibilidade", () => {
    expect(isUpstreamUnavailable(new TypeError("x.map is not a function"))).toBe(false);
    expect(isUpstreamUnavailable(new Error("Invalid product id"))).toBe(false);
    expect(isUpstreamUnavailable(null)).toBe(false);
    expect(isUpstreamUnavailable(undefined)).toBe(false);
    expect(isUpstreamUnavailable("qualquer coisa")).toBe(false);
  });

  it("não entra em loop com cause circular", () => {
    const a: { message: string; cause?: unknown } = { message: "a" };
    a.cause = a;
    expect(isUpstreamUnavailable(a)).toBe(false);
  });
});

describe("errorResponse", () => {
  it("devolve 503 com Retry-After quando a dependência está fora do ar", () => {
    const erro = Object.assign(new TypeError("fetch failed"), {
      cause: Object.assign(new Error("getaddrinfo ENOTFOUND db.supabase.co"), {
        code: "ENOTFOUND",
      }),
    });
    const res = errorResponse(erro);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("devolve 500 sem Retry-After para defeito nosso", () => {
    const res = errorResponse(new TypeError("x.map is not a function"));
    expect(res.status).toBe(500);
    expect(res.headers.get("retry-after")).toBeNull();
  });

  it("nunca deixa a página de erro em cache de CDN", () => {
    expect(errorResponse(new Error("qualquer")).headers.get("cache-control")).toBe("no-store");
  });
});

describe("renderErrorPage", () => {
  it.each(["erro", "indisponivel"] as const)("variante %s é pt-BR e noindex", (kind) => {
    const html = renderErrorPage(kind);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain("BrindesHub");
    // Sem nenhuma dependência externa: é a página do último recurso.
    expect(html).not.toMatch(/<script\s+src=|<link\s+rel="stylesheet"/);
  });

  it("não vaza inglês na página servida ao usuário", () => {
    for (const kind of ["erro", "indisponivel"] as const) {
      const html = renderErrorPage(kind);
      expect(html).not.toContain("Something went wrong");
      expect(html).not.toContain("Try again");
      expect(html).not.toContain("Go home");
    }
  });

  it("diferencia a mensagem de queda de dependência da de erro genérico", () => {
    expect(renderErrorPage("indisponivel")).toContain("banco de dados");
    expect(renderErrorPage("erro")).toContain("inesperado");
  });
});
