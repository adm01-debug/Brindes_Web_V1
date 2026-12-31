import { beforeAll, describe, expect, it } from "vitest";
import { appDisponivel, SERVER_BASE, SERVIDOR_AUSENTE } from "./contract-test-server";

/**
 * Contrato HTTP do health (etapa E055, rastreio CICD-05).
 *
 * O workflow de deploy consulta `/api/public/health` para saber se a produção
 * subiu (`.github/workflows/deploy-producao.yml`), mas a resposta não dizia
 * qual versão estava no ar: com o Vercel parado em 07/12 e a `main` avançando,
 * o deploy "passava" sem prova de que a versão nova estava servindo.
 */

const BASE = SERVER_BASE;

type Corpo = Record<string, unknown>;

beforeAll(async () => {
  if (!(await appDisponivel())) throw new Error(SERVIDOR_AUSENTE);
});

describe("GET /api/public/health", () => {
  it("traz a chave commit, com SHA ou null", async () => {
    const res = await fetch(`${BASE}/api/public/health`);
    const corpo = (await res.json()) as Corpo;

    expect(res.status).toBe(200);
    expect(corpo).toHaveProperty("commit");
    expect(corpo.commit === null || typeof corpo.commit === "string").toBe(true);
  });

  it("traz server_writes como booleano", async () => {
    const corpo = (await (await fetch(`${BASE}/api/public/health`)).json()) as Corpo;
    expect(typeof corpo.server_writes).toBe("boolean");
  });

  it("HEAD devolve o mesmo status do GET e nenhum corpo", async () => {
    const get = await fetch(`${BASE}/api/public/health`);
    const head = await fetch(`${BASE}/api/public/health`, { method: "HEAD" });

    expect(head.status).toBe(get.status);
    expect(await head.text()).toBe("");
  });
});
