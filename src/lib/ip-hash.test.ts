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

  it("avisa uma vez quando PRODUCT_VIEW_SALT falta em produção", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PRODUCT_VIEW_SALT", "");
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const mod = await import("./ip-hash");
      await mod.hashIp("203.0.113.7");
      await mod.hashIp("203.0.113.8");
      expect(erro).toHaveBeenCalledTimes(1);
      expect(String(erro.mock.calls[0][0])).toContain("PRODUCT_VIEW_SALT");
    } finally {
      erro.mockRestore();
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it("não avisa quando PRODUCT_VIEW_SALT está configurada", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PRODUCT_VIEW_SALT", "segredo-real");
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const mod = await import("./ip-hash");
      await mod.hashIp("203.0.113.7");
      expect(erro).not.toHaveBeenCalled();
    } finally {
      erro.mockRestore();
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it("não devolve o IP em texto claro", async () => {
    const h = await hashIp("203.0.113.7", "salt-fixo");
    expect(h).not.toContain("203");
    expect(h).not.toContain(".");
  });
});
