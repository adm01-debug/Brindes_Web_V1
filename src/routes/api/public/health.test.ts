import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O /api/public/health é o que o monitor de uptime e o workflow de deploy
 * consultam. Três defeitos foram corrigidos juntos (etapa E055):
 *
 * - `HEAD` respondia 200 fixo: passava com o banco fora do ar.
 * - O `catch` marcava `db: down` sem registrar a causa no log.
 * - Usava só a chave pública, então passava mesmo sem a chave de serviço, com
 *   a gravação de métricas parada — o monitor não via diferença.
 */

const estado = vi.hoisted(() => ({
  banco: "ok" as "ok" | "falha",
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        limit: async () =>
          estado.banco === "ok" ? { error: null, count: 1 } : { error: new Error("boom") },
      }),
    }),
  }),
}));

vi.stubEnv("VITE_SUPABASE_URL", "https://projeto-de-teste.supabase.co");
vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "chave-publica-de-teste");

const { Route, gravacaoDisponivel, relatorioDeSaude } = await import("./health");
const handlers = (
  Route as unknown as { options: { server: { handlers: Record<string, () => Promise<Response>> } } }
).options.server.handlers;

const ENV_ADMIN = [
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "APP_COMMIT",
  "VERCEL_GIT_COMMIT_SHA",
];

beforeEach(() => {
  for (const chave of ENV_ADMIN) vi.stubEnv(chave, "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  estado.banco = "ok";
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("HEAD /api/public/health", () => {
  it("devolve 200 quando o banco responde", async () => {
    const res = await handlers.HEAD();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-health-db")).toBe("ok");
    expect(await res.text()).toBe("");
  });

  it("devolve 503 quando o banco está fora, igual ao GET", async () => {
    estado.banco = "falha";

    const head = await handlers.HEAD();
    const get = await handlers.GET();

    expect(head.status).toBe(503);
    expect(get.status).toBe(503);
    expect(head.headers.get("x-health-db")).toBe("down");
    expect(await head.text()).toBe("");
  });
});

describe("GET /api/public/health", () => {
  it("registra a causa no log antes de marcar db: down", async () => {
    estado.banco = "falha";

    await handlers.GET();

    expect(console.error).toHaveBeenCalledWith("[health] banco:", expect.any(Error));
  });

  it("sem chave administrativa: server_writes false", async () => {
    const res = await handlers.GET();
    const corpo = await res.json();

    expect(res.status).toBe(200);
    expect(corpo.server_writes).toBe(false);
    expect(JSON.stringify(corpo)).not.toContain("chave-publica-de-teste");
  });

  it("com chave administrativa: server_writes true, sem expor o valor", async () => {
    vi.stubEnv("SUPABASE_URL", "https://projeto-de-teste.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "segredo-que-nao-pode-vazar");

    const corpo = await (await handlers.GET()).json();

    expect(corpo.server_writes).toBe(true);
    expect(JSON.stringify(corpo)).not.toContain("segredo-que-nao-pode-vazar");
  });

  it("traz commit da versão no ar, quando existe", async () => {
    vi.stubEnv("APP_COMMIT", "abc1234");

    const corpo = await (await handlers.GET()).json();

    expect(corpo.commit).toBe("abc1234");
  });
});

describe("peças isoladas", () => {
  it("gravacaoDisponivel aceita a chave legacy e a moderna", () => {
    const url = { SUPABASE_URL: "https://x.supabase.co" } as NodeJS.ProcessEnv;
    expect(gravacaoDisponivel({ ...url })).toBe(false);
    expect(gravacaoDisponivel({ ...url, SUPABASE_SERVICE_ROLE_KEY: "s" })).toBe(true);
    expect(gravacaoDisponivel({ ...url, SUPABASE_SECRET_KEY: "s" })).toBe(true);
  });

  it("relatorioDeSaude não promete status ok com o banco fora", () => {
    const relatorio = relatorioDeSaude(false, Date.now());
    expect(relatorio.status).toBe("degraded");
    expect(relatorio.db).toBe("down");
    expect(typeof relatorio.latency_ms).toBe("number");
  });
});
