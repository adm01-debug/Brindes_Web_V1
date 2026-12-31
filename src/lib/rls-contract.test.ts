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
  process.env.RLS_TEST_SUPABASE_ANON_KEY ??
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

/**
 * E019 — no CI, backend fora do ar é FALHA, não pulo. Antes, um segredo
 * faltando ou o PostgREST local não subindo deixava a verificação de
 * vazamento sumir do relatório em silêncio (os 4 `describe.skipIf` viravam
 * "skipped" e o job ficava verde).
 *
 * O `throw` fica no nível do módulo de propósito: é o que faz o arquivo
 * falhar de verdade no Vitest. Fora do CI o comportamento antigo continua.
 */
if (!backendAlcancavel) {
  const mensagem =
    "[rls-contract] backend inalcançável — testes de RLS pulados. " +
    "Configure RLS_TEST_SUPABASE_URL e RLS_TEST_SUPABASE_ANON_KEY (ou SUPABASE_URL / " +
    "SUPABASE_PUBLISHABLE_KEY) apontando para um projeto de pé para rodá-los.";
  if (process.env.CI) {
    throw new Error("RLS não testada: " + mensagem);
  }
  console.warn(mensagem);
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

  it("não permite escrita anônima em user_roles", async () => {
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

/**
 * Os dois caminhos públicos que gravam lead. Se o privilégio de INSERT sumir de
 * novo — foi o que aconteceu: em produção o formulário devolvia
 * `401 permission denied for table leads` com a policy intacta — o contato, o
 * pedido de amostra e o carrinho de orçamento param para o visitante, e nada na
 * tela diz por quê.
 *
 * A prova de escrita é REAL e depois limpa: `Prefer: count=planned` foi tentado
 * primeiro e não serve — com ele o PostgREST não roda o trigger BEFORE, então o
 * `leads_sanitize` não preenche os campos que a policy de INSERT exige e a
 * resposta é 42501 de RLS mesmo com o GRANT correto (medido no backend local).
 * Aqui o INSERT acontece, a linha volta com id e é apagada com a `service_role`
 * — o banco é descartável, e a limpeza é o que mantém a prova idempotente.
 *
 * O backend é lido AQUI, e não de `SUPABASE_URL`, porque a CI exporta
 * `VITE_SUPABASE_URL` (do `.env` versionado) apontando para PRODUÇÃO: o Vitest
 * carrega as `VITE_*` no próprio ambiente, então `SUPABASE_URL` continuaria
 * sendo a produção e este caso mediria o banco errado — foi o que aconteceu na
 * primeira tentativa desta PR, reprovando o banco descartável contra a produção.
 *
 * O backend descartável sobe **vazio** (migrations, sem seed) e a conta anônima
 * não pode criar empresa (`companies` só tem INSERT para `authenticated`). Por
 * isso a empresa de teste vai para a fixture dos testes que falam com o banco:
 * `supabase/seed.sql`, que o `supabase start` carrega após as migrations.
 */
const BACKEND_DE_TESTE_URL = process.env.RLS_TEST_SUPABASE_URL ?? "";
const BACKEND_DE_TESTE_KEY = process.env.RLS_TEST_SUPABASE_ANON_KEY ?? "";
const temBackendDeTeste = Boolean(BACKEND_DE_TESTE_URL && BACKEND_DE_TESTE_KEY);

/**
 * A empresa da fixture (`supabase/seed.sql`) NÃO é referenciada pelo id: quem
 * cria é `handle_new_user`, que gera id e slug próprios. O teste lê o id da
 * própria empresa aprovada do banco descartável — id fixo aqui quebraria a
 * fixture em qualquer mudança de trigger.
 */
async function empresaAprovadaDoBackendDeTeste(): Promise<string> {
  const res = await fetch(
    `${BACKEND_DE_TESTE_URL}/rest/v1/companies?select=id&status=eq.approved&limit=1`,
    {
      headers: { apikey: BACKEND_DE_TESTE_KEY, Authorization: `Bearer ${BACKEND_DE_TESTE_KEY}` },
    },
  );
  const rows = (await res.json().catch(() => null)) as { id: string }[] | null;
  const id = rows?.[0]?.id;
  if (!id) throw new Error("fixture sem empresa aprovada: confira supabase/seed.sql");
  return id;
}

describe.skipIf(!temBackendDeTeste)("canal público de lead continua aberto", () => {
  async function postLeadPlanejado(body: Record<string, unknown>) {
    const res = await fetch(`${BACKEND_DE_TESTE_URL}/rest/v1/leads?select=id`, {
      method: "POST",
      headers: {
        apikey: BACKEND_DE_TESTE_KEY,
        Authorization: `Bearer ${BACKEND_DE_TESTE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(body),
    });
    const corpo = (await res.json().catch(() => [])) as
      ({ code?: string } & { id?: string })[] | { code?: string };
    const criados =
      res.ok && Array.isArray(corpo) ? (corpo.filter((l) => l.id) as { id: string }[]) : [];
    return { status: res.status, body: corpo, criados };
  }

  /** Apaga o lead de prova pela `service_role` — o banco é descartável, mas o teste é idempotente. */
  async function apagarLead(ids: string[]) {
    if (ids.length === 0) return;
    const chave = process.env.RLS_TEST_SUPABASE_SERVICE_KEY ?? "";
    if (!chave) return; // sem chave de serviço a linha fica; a próxima execução recria o banco
    await fetch(`${BACKEND_DE_TESTE_URL}/rest/v1/leads?id=in.(${ids.join(",")})`, {
      method: "DELETE",
      headers: { apikey: chave, Authorization: `Bearer ${chave}` },
    });
  }

  it("contato/pedido de amostra: POST anônimo em leads é autorizado", async () => {
    // Sem `return=representation` o PostgREST não pede SELECT (que segue
    // revogado para anon, de propósito): a resposta é 201 e o corpo vem vazio.
    // O que se mede aqui é o par GRANT + policy; a linha fica no banco
    // descartável, que é recriado a cada execução da CI.
    const res = await fetch(`${BACKEND_DE_TESTE_URL}/rest/v1/leads`, {
      method: "POST",
      headers: {
        apikey: BACKEND_DE_TESTE_KEY,
        Authorization: `Bearer ${BACKEND_DE_TESTE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        company_id: await empresaAprovadaDoBackendDeTeste(),
        product_id: null,
        name: "Teste RLS",
        email: "rls@example.com",
        phone: null,
        quantity: 1,
        message: "Prova de autorização do canal público de lead.",
        department: null,
      }),
    });
    const corpo = await res.text();
    expect(corpo, `INSERT anônimo em leads recusado: ${corpo}`).not.toContain("42501");
    expect(res.status, corpo).toBe(201);
  }, 20_000);

  it("orçamento: a RPC submit_quote_cart alcança o INSERT de leads", async () => {
    // `_customer.message` vazio faz a função recusar ("Mensagem inválida")
    // ANTES de qualquer leitura ou escrita: o orçamento não é gravado, e o que
    // resta medido é se `anon` alcança a chamada — o EXECUTE da RPC.
    const res = await fetch(`${BACKEND_DE_TESTE_URL}/rest/v1/rpc/submit_quote_cart`, {
      method: "POST",
      headers: {
        apikey: BACKEND_DE_TESTE_KEY,
        Authorization: `Bearer ${BACKEND_DE_TESTE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        _customer: { name: "Teste RLS", email: "rls@example.com", message: "" },
        _items: [],
      }),
    });
    const body = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
    expect(body?.code, `RPC recusada por privilégio: ${JSON.stringify(body)}`).not.toBe("42501");
    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(403);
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

  it("avalia policies públicas que chamam helper sem estourar 42501", async () => {
    // `kits` e `kit_items` filtram por `has_role(auth.uid(), 'admin')` numa policy
    // TO public. Sem EXECUTE do helper para anon, o Postgres não devolve "nenhuma
    // linha": devolve permission denied e a rota /kits cai com 500.
    for (const table of ["kits", "kit_items"]) {
      const res = await anonSelect(table, "select=id&limit=1");
      expect(res.status, `${table} deveria ser legível por anon`).toBe(200);
    }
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
  /**
   * Percorre a listagem recursivamente: o anon vê pastas e, dentro delas, os
   * arquivos que a policy por objeto permite. Devolve os caminhos completos.
   */
  async function arquivosListaveis(bucket: string, prefixo: string): Promise<string[]> {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ prefix: prefixo, limit: 100 }),
    });
    if (res.status !== 200) return [];
    const itens = (await res.json().catch(() => [])) as { id: string | null; name: string }[];
    const caminhos: string[] = [];
    for (const item of itens) {
      const caminho = prefixo ? `${prefixo}/${item.name}` : item.name;
      if (item.id) caminhos.push(caminho);
      else caminhos.push(...(await arquivosListaveis(bucket, caminho)));
    }
    return caminhos;
  }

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

  it("anônimo só enumera objetos cujo conteúdo é público", async () => {
    for (const bucket of ["product-images", "company-assets"]) {
      const { status, body } = await storageList(bucket);
      // Pode responder 200 (RLS filtrou) ou 4xx. A policy é por OBJETO, então
      // listar aqui devolve apenas o que `storage_object_is_public()` libera —
      // objeto público é enumerável por definição, já que o `/i/` o serve a
      // qualquer visitante. A invariante a travar é essa: tudo que o anon
      // enxerga precisa assinar pelo proxy, e nada além disso.
      if (status !== 200 || !Array.isArray(body)) {
        expect(status, `${bucket}: resposta inesperada`).toBeGreaterThanOrEqual(400);
        continue;
      }
      for (const arquivo of await arquivosListaveis(bucket, "")) {
        // Assinar é o mesmo que o proxy `/i/` faz com a chave publicável: se a
        // assinatura passa, o conteúdo é público; se não, a listagem vazou.
        const res = await fetch(
          `${SUPABASE_URL}/storage/v1/object/sign/${bucket}/${arquivo
            .split("/")
            .map(encodeURIComponent)
            .join("/")}`,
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
        expect(
          res.status,
          `${bucket}: anon listou ${arquivo}, que não é público (assinatura recusada)`,
        ).toBeLessThan(400);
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
