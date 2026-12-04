import { describe, expect, it } from "vitest";
import { isHttpUrl, socialUrl } from "./safe-url";

describe("isHttpUrl", () => {
  it.each([
    "https://youtu.be/abc123",
    "http://exemplo.com.br/video",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://vimeo.com/123456789",
    "https://exemplo.com/a?b=c#d",
  ])("aceita %s", (u) => {
    expect(isHttpUrl(u)).toBe(true);
  });

  /**
   * Todos estes passam pelo `z.string().url()` do Zod — é justamente por isso
   * que este módulo existe.
   */
  it.each([
    "javascript:alert(document.cookie)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "blob:https://exemplo.com/uuid",
    "about:blank",
  ])("rejeita esquema perigoso %s", (u) => {
    expect(isHttpUrl(u)).toBe(false);
  });

  it("rejeita caractere de controle usado para furar parser", () => {
    expect(isHttpUrl("java\tscript:alert(1)")).toBe(false);
    expect(isHttpUrl("https://exemplo.com/\u0000")).toBe(false);
  });

  it.each(["", "   ", "exemplo.com", "//exemplo.com", "https://", "http://"])(
    "rejeita entrada malformada %s",
    (u) => {
      expect(isHttpUrl(u)).toBe(false);
    },
  );

  it("rejeita valor que não é string", () => {
    expect(isHttpUrl(null)).toBe(false);
    expect(isHttpUrl(undefined)).toBe(false);
    expect(isHttpUrl(42)).toBe(false);
  });

  it("rejeita URL absurdamente longa", () => {
    expect(isHttpUrl("https://exemplo.com/" + "a".repeat(2100))).toBe(false);
  });
});

describe("socialUrl", () => {
  it("mantém URL completa", () => {
    expect(socialUrl("instagram", "https://instagram.com/brindesabc")).toBe(
      "https://instagram.com/brindesabc",
    );
    expect(socialUrl("linkedin", "https://br.linkedin.com/company/x")).toBe(
      "https://br.linkedin.com/company/x",
    );
  });

  /**
   * Regressão: o CHECK do banco aceita handle, e a página jogava o valor cru
   * no href — `href="@brindesabc"` é link RELATIVO, que cai numa 404 do
   * próprio portal.
   */
  it("converte handle em URL do provedor", () => {
    expect(socialUrl("instagram", "@brindesabc")).toBe("https://instagram.com/brindesabc");
    expect(socialUrl("instagram", "brindesabc")).toBe("https://instagram.com/brindesabc");
    expect(socialUrl("facebook", "@brindes.abc")).toBe("https://facebook.com/brindes.abc");
    expect(socialUrl("linkedin", "brindes-abc")).toBe("https://linkedin.com/in/brindes-abc");
  });

  it("recusa esquema perigoso mesmo vindo do banco", () => {
    expect(socialUrl("instagram", "javascript:alert(1)")).toBe(null);
    expect(socialUrl("facebook", "data:text/html,x")).toBe(null);
  });

  it("recusa valor sem forma de handle nem de URL", () => {
    expect(socialUrl("instagram", "")).toBe(null);
    expect(socialUrl("instagram", "   ")).toBe(null);
    expect(socialUrl("instagram", "tem espaço")).toBe(null);
    expect(socialUrl("instagram", null)).toBe(null);
    expect(socialUrl("instagram", "a".repeat(120))).toBe(null);
  });
});
