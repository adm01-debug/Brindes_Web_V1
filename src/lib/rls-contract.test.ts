/**
 * Testes de contrato de RLS (papel anônimo).
 *
 * Diferente de um lint de schema, estes testes batem no PostgREST real com a
 * chave publishable — exatamente o que qualquer visitante (ou robô) da
 * internet pode fazer. Eles travam duas classes de regressão:
 *
 *  1. Vazamento: uma policy nova ou afrouxada exponho dados sensíveis ao anon.
 *  2. Quebra silenciosa de catálogo: uma policy endurecida demais derruba as
 *     leituras públicas que o SSR e o sitemap dependem.
 *
 * A chave usada é publishable por definição (é a mesma embarcada no bundle do
 * navegador), então não há segredo neste arquivo — e ela vem do ambiente, não
 * fixa no código.
 */
import { describe, expect, it } from "vitest";

/**
 * URL e chave vêm do ambiente, não do código.
 *
 * Antes estavam fixas aqui, apontando para um projeto que foi REMOVIDO (o DNS
 * não resolve mais). Como não havia nem try/catch nem guarda de skip, os 17
 * casos falhavam com `TypeError: fetch failed` antes de chegar a qualquer
 * expect — ou seja, o único guardrail automático de policies do projeto estava
 * morto e, pior, barulhento: falha constante treina o time a ignorar o
 * vermelho. Agora o arquivo aponta para o backend que estiver configurado e se
 * pula sozinho quando não há backend alcançável.
 */
const SUPABASE_URL =
  process.env.RLS_TEST_SUPABASE_URL ??
  process.env.SUPABASE_URL ??
  import.meta.env.VITE_SUPABASE_URL ??
  "";
const ANON_KEY =
  process.env.RLS_TEST_ANON_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  "";

/**
 * Sonda de alcance. Um backend fora do ar não é regressão de policy, e não
 * pode ser reportado como tal: aqui o teste vira "skipped", visível no
 * relatório, em vez de "failed".
 */
const backendAlcancavel = await (async () => {
  if (!SUPABASE_URL || !ANON_KEY) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: { apikey: ANON_KEY },
      signal: AbortSignal.timeout(10_000),
    });
    return res.status < 500;
  } catch {
    return false;
  }
})();

if (!backendAlcancavel) {
  console.warn(
    "[rls-contract] backend inalcançável — testes de RLS pulados. " +
      "Configure RLS_TEST_SUPABASE_URL e RLS_TEST_ANON_KEY (ou SUPABASE_URL / " +
      "SUPABASE_PUBLISHABLE_KEY) apontando para um projeto de pé para rodá-los.",
  );
}

type RestResult = { status: number; body: unknown };

async function anonSelect(table: string, query = "select=*&limit=1"): Promise<RestResult> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

/** Leitura negada = erro de permissão (401/403) OU conjunto vazio via RLS. */
function expectNoRowsLeaked(result: RestResult, table: string) {
  if (result.status === 200) {
    expect(
      Array.isArray(result.body) ? result.body.length : -1,
      `${table} devolveu linhas para o papel anônimo`,
    ).toBe(0);
  } else {
    expect([401, 403, 404]).toContain(result.status);
  }
}

/** Tabelas que jamais podem devolver linha alguma sem autenticação. */
const SENSITIVE_TABLES = [
  "leads",
  "lead_notes",
  "conversations",
  "messages",
  "message_reactions",
  "notifications",
  "favorites",
  "user_roles",
  "audit_log",
  "security_events",
  "metrics_daily",
  "web_vitals_events",
  "storage_cleanup_queue",
];

describe.skipIf(!backendAlcancavel)("RLS — superfície anônima", () => {
  it.each(SENSITIVE_TABLES)(
    "não vaza dados de %s",
    async (table) => {
      expectNoRowsLeaked(await anonSelect(table), table);
    },
    20_000,
  );

  it("não permite escrita anônima em leads sem passar pelas regras", async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/user_roles`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ user_id: "00000000-0000-0000-0000-000000000000", role: "admin" }),
    });
    // Escalada de privilégio precisa falhar — nunca 201.
    expect(res.status).not.toBe(201);
    expect(res.status).toBeGreaterThanOrEqual(400);
  }, 20_000);
});

describe.skipIf(!backendAlcancavel)("RLS — catálogo público continua legível", () => {
  it("expõe produtos aprovados para SSR e sitemap", async () => {
    const res = await anonSelect(
      "products",
      "select=id&is_active=eq.true&moderation_status=eq.approved&limit=1",
    );
    expect(res.status).toBe(200);
  }, 20_000);

  it("expõe empresas aprovadas", async () => {
    const res = await anonSelect("companies", "select=slug&status=eq.approved&limit=1");
    expect(res.status).toBe(200);
  }, 20_000);

  it("expõe a taxonomia de facetas usada nas vitrines", async () => {
    for (const table of ["facet_axes", "facet_terms", "categories", "commemorative_dates"]) {
      const res = await anonSelect(table, "select=id&limit=1");
      expect(res.status, `${table} deveria ser legível publicamente`).toBe(200);
    }
  }, 30_000);
});

/**
 * RLS do STORAGE.
 *
 * Até 02/12/2026 a policy de leitura era `bucket_id = 'product-images'` para
 * anon: moderação valia para a linha do banco, não para o arquivo. Estes casos
 * batem na API de storage com a mesma chave do navegador.
 */
describe.skipIf(!backendAlcancavel)("contrato de RLS — storage", () => {
  async function storageList(bucket: string) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ prefix: "", limit: 100 }),
    });
    return { status: res.status, body: (await res.json().catch(() => null)) as unknown };
  }

  it("anônimo não enumera objetos não públicos dos buckets de mídia", async () => {
    for (const bucket of ["product-images", "company-assets"]) {
      const { status, body } = await storageList(bucket);
      // Pode responder 200 com lista vazia (RLS filtrou) ou 4xx. O que NÃO
      // pode é devolver objeto cujo conteúdo não seja público.
      if (status === 200 && Array.isArray(body)) {
        expect(
          body.length,
          `${bucket}: anon enumerou ${body.length} objeto(s) — a policy voltou a ser por bucket?`,
        ).toBe(0);
      } else {
        expect(status, `${bucket}: resposta inesperada`).toBeGreaterThanOrEqual(400);
      }
    }
  });

  it("anônimo não assina objeto inexistente (nem vira oráculo de caminho)", async () => {
    const res = await fetch(
      `${SUPABASE_URL}/storage/v1/object/sign/product-images/nao-existe.jpg`,
      {
        method: "POST",
        headers: {
          apikey: ANON_KEY,
          Authorization: `Bearer ${ANON_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 60 }),
      },
    );
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("os buckets de mídia continuam privados", async () => {
    // Bucket público entrega o arquivo sem assinatura e torna todo o RLS
    // acima decorativo.
    const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
    });
    if (res.status !== 200) return; // listar buckets como anon pode ser negado
    const buckets = (await res.json().catch(() => [])) as Array<{ name: string; public: boolean }>;
    for (const b of buckets) {
      if (b.name === "product-images" || b.name === "company-assets") {
        expect(b.public, `bucket ${b.name} está público`).toBe(false);
      }
    }
  });
});
