import { describe, expect, it, vi } from "vitest";
import { getClientIp } from "./client-ip";

function req(headers: Record<string, string>) {
  return new Request("https://brindeshub.test/api/public/hooks/web-vitals", { headers });
}

describe("getClientIp", () => {
  it("prefere x-vercel-forwarded-for, escrito pela borda da Vercel", () => {
    expect(
      getClientIp(
        req({
          "x-vercel-forwarded-for": "203.0.113.7",
          "x-forwarded-for": "9.9.9.9, 203.0.113.7",
        }),
      ),
    ).toBe("203.0.113.7");
  });

  it("usa x-real-ip quando não há x-vercel-forwarded-for", () => {
    expect(getClientIp(req({ "x-real-ip": "198.51.100.9" }))).toBe("198.51.100.9");
  });

  /**
   * A Vercel não descarta `cf-connecting-ip` mandado pelo cliente: aceitá-lo
   * dava cota infinita a quem troca o cabeçalho a cada requisição.
   */
  it("ignora cf-connecting-ip forjado: mesmo IP com ou sem o cabeçalho", () => {
    const base = { "x-real-ip": "198.51.100.9" };
    const sem = getClientIp(req(base));
    const forjado = getClientIp(req({ ...base, "cf-connecting-ip": "203.0.113.250" }));
    expect(forjado).toBe(sem);
    expect(getClientIp(req({ "cf-connecting-ip": "203.0.113.250" }))).toBe("unknown");
  });

  it("só aceita cf-connecting-ip com TRUST_CF_CONNECTING_IP explícita", () => {
    vi.stubEnv("TRUST_CF_CONNECTING_IP", "1");
    try {
      expect(getClientIp(req({ "cf-connecting-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  /**
   * O bug que isto corrige: o primeiro elemento do XFF é o valor que o CLIENTE
   * mandou. Usá-lo como chave de rate limit é dar cota infinita a quem troca o
   * header — e permitir queimar a cota de um IP escolhido.
   */
  it("usa o ÚLTIMO elemento do x-forwarded-for, não o primeiro", () => {
    expect(getClientIp(req({ "x-forwarded-for": "9.9.9.9, 10.0.0.1, 203.0.113.7" }))).toBe(
      "203.0.113.7",
    );
  });

  it("ignora XFF forjado quando o proxy já informou o IP real", () => {
    const forjado = "evil-key-" + "1";
    expect(getClientIp(req({ "x-forwarded-for": `${forjado}, 203.0.113.7` }))).toBe("203.0.113.7");
  });

  it("não aceita valor sem forma de IP como chave de balde", () => {
    expect(getClientIp(req({ "x-forwarded-for": "não-um-ip" }))).toBe("unknown");
    expect(getClientIp(req({ "x-vercel-forwarded-for": "DROP TABLE leads" }))).toBe("unknown");
    expect(getClientIp(req({ "x-real-ip": "999.999.999.999" }))).toBe("unknown");
  });

  it("cai para unknown sem nenhum header", () => {
    expect(getClientIp(req({}))).toBe("unknown");
  });

  it("aceita IPv6", () => {
    expect(getClientIp(req({ "x-vercel-forwarded-for": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(getClientIp(req({ "x-forwarded-for": "1.2.3.4, 2001:db8::ff" }))).toBe("2001:db8::ff");
  });

  it("tolera espaço em volta dos elementos", () => {
    expect(getClientIp(req({ "x-forwarded-for": "  1.2.3.4 ,  203.0.113.7  " }))).toBe(
      "203.0.113.7",
    );
  });

  it("ignora elementos vazios no fim da lista", () => {
    expect(getClientIp(req({ "x-forwarded-for": "203.0.113.7, ," }))).toBe("203.0.113.7");
  });
});
