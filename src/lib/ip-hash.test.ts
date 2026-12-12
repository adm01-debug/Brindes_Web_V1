import { afterEach, describe, expect, it, vi } from "vitest";
import { hashIp } from "./ip-hash";

describe("hashIp", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("é determinístico para o mesmo IP e salt", async () => {
    const a = await hashIp("203.0.113.7", "salt-fixo");
    const b = await hashIp("203.0.113.7", "salt-fixo");
    expect(a).toBe(b);
    expect(a).toHaveLength(32);
  });

  it("IPs diferentes geram hashes diferentes", async () => {
    const a = await hashIp("203.0.113.7", "salt-fixo");
    const b = await hashIp("203.0.113.8", "salt-fixo");
    expect(a).not.toBe(b);
  });

  /**
   * O ponto do salt: sem ele, o hash de um IPv4 é reversível por tabela
   * pré-computada. Trocar o salt tem que trocar o resultado.
   */
  it("o salt muda o resultado — hash sem salt é reversível por força bruta", async () => {
    const a = await hashIp("203.0.113.7", "salt-a");
    const b = await hashIp("203.0.113.7", "salt-b");
    expect(a).not.toBe(b);
  });

  it("lê PRODUCT_VIEW_SALT do ambiente quando o salt não é passado", async () => {
    vi.stubEnv("PRODUCT_VIEW_SALT", "do-ambiente");
    const doAmbiente = await hashIp("203.0.113.7");
    vi.unstubAllEnvs();
    expect(doAmbiente).toBe(await hashIp("203.0.113.7", "do-ambiente"));
  });

  it("não devolve o IP em texto claro", async () => {
    const h = await hashIp("203.0.113.7", "salt-fixo");
    expect(h).not.toContain("203");
    expect(h).not.toContain(".");
  });
});
