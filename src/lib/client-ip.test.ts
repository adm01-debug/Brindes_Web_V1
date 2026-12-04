import { describe, expect, it } from "vitest";
import { getClientIp } from "./client-ip";

function req(headers: Record<string, string>) {
  return new Request("https://brindeshub.test/api/public/hooks/web-vitals", { headers });
}

describe("getClientIp", () => {
  it("prefere cf-connecting-ip, que a Cloudflare não deixa o cliente forjar", () => {
    expect(
      getClientIp(
        req({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4, 203.0.113.7" }),
      ),
    ).toBe("203.0.113.7");
  });

  it("usa x-real-ip quando não há cf-connecting-ip", () => {
    expect(getClientIp(req({ "x-real-ip": "198.51.100.9" }))).toBe("198.51.100.9");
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
    expect(getClientIp(req({ "cf-connecting-ip": "DROP TABLE leads" }))).toBe("unknown");
    expect(getClientIp(req({ "x-real-ip": "999.999.999.999" }))).toBe("unknown");
  });

  it("cai para unknown sem nenhum header", () => {
    expect(getClientIp(req({}))).toBe("unknown");
  });

  it("aceita IPv6", () => {
    expect(getClientIp(req({ "cf-connecting-ip": "2001:db8::1" }))).toBe("2001:db8::1");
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
