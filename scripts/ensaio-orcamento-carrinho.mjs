#!/usr/bin/env node
/**
 * Ensaio do orçamento pelo carrinho contra um Postgres DESCARTÁVEL.
 *
 * Prova o que a migration 20261226234500 corrige: um visitante sem login (`anon`)
 * envia o carrinho pela RPC `public.submit_quote_cart` e a linha CHEGA em
 * `public.leads`. Antes da correção, a função rodava como SECURITY INVOKER e o
 * `INSERT ... RETURNING id` interno exigia do visitante leitura em `leads`, que
 * ele não tem; o envio morria com 42501.
 *
 * Uso (o pacote `pg` não é dependência do projeto; instale só para o ensaio):
 *   npm i --no-save pg
 *   DATABASE_URL_INVOKER=... DATABASE_URL_DEFINER=... node scripts/ensaio-orcamento-carrinho.mjs
 *
 * As duas URLs apontam para o MESMO banco descartável, obtido com `pg-descartavel`:
 *   * DATABASE_URL_INVOKER — banco com as migrations até 20261225150000 (estado que
 *     está em produção: `prosecdef = false`) e SEM a correção.
 *   * DATABASE_URL_DEFINER — banco com as mesmas migrations mais a
 *     20261226234500_orcamento_volta_a_gravar_lead.sql.
 *
 * O schema de `auth` e os papéis `anon`/`authenticated` não existem num Postgres
 * limpo: quem os cria é o Supabase. O ensaio os reproduz no mínimo necessário
 * (role sem LOGIN, schema com `auth.uid()`), porque sem eles não dá para medir a
 * fronteira de privilégio que é o objeto do teste.
 *
 * Saída: uma linha por verificação, e exit 0 só se TODAS passarem.
 */
import { Client } from "pg";

const INVOKER_URL = process.env.DATABASE_URL_INVOKER;
const DEFINER_URL = process.env.DATABASE_URL_DEFINER;

if (!INVOKER_URL || !DEFINER_URL) {
  console.error(
    "Informe DATABASE_URL_INVOKER e DATABASE_URL_DEFINER (bancos descartáveis do pg-descartavel).",
  );
  process.exit(2);
}

const TEXTO_VALIDO =
  "Olá! Gostaria de receber um orçamento para os brindes personalizados do carrinho.";
const EMAIL_ESCAPE = "escape-do-limite@cliente.invalid";

let falhas = 0;
function conferir(ok, descricao, detalhe = "") {
  if (!ok) falhas += 1;
  const marca = ok ? "PASS" : "FAIL";
  console.log(`${marca}  ${descricao}${detalhe ? ` — ${detalhe}` : ""}`);
}

async function conectar(url) {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

/**
 * O que o `supabase start` cria e o ensaio precisa: papéis sem LOGIN e
 * `auth.uid()`. Na imagem do Supabase tudo isso já vem pronto.
 */
async function prepararFronteiraDePrivilegio(client) {
  await client.query("CREATE SCHEMA IF NOT EXISTS auth");
  await client.query(`
    DO $bloco$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
    END
    $bloco$;
  `);
  await client.query(`
    DO $bloco$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'auth' AND p.proname = 'uid'
      ) THEN
        CREATE FUNCTION auth.uid() RETURNS uuid
          LANGUAGE sql STABLE AS 'SELECT null::uuid';
      END IF;
    END
    $bloco$;
  `);
  await client.query("GRANT USAGE ON SCHEMA public, auth TO anon, authenticated");
  await client.query("GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated");
}

/**
 * Chama a RPC como `anon` (sem login): `SET LOCAL ROLE anon` faz o EXECUTE e o
 * corpo rodar com o privilégio do visitante, que é o caminho real do site.
 */
async function enviarCarrinhoComoVisitante(client, { email = EMAIL_ESCAPE, items }) {
  await client.query("BEGIN");
  try {
    await client.query("SET LOCAL ROLE anon");
    const res = await client.query(
      "SELECT public.submit_quote_cart($1::jsonb, $2::jsonb) AS resultado",
      [
        JSON.stringify({
          name: "Visitante Sem Login",
          email,
          phone: "(11) 98888-7777",
          message: TEXTO_VALIDO,
        }),
        JSON.stringify(items),
      ],
    );
    await client.query("COMMIT");
    return { ok: true, resultado: res.rows[0].resultado };
  } catch (erro) {
    await client.query("ROLLBACK");
    return { ok: false, codigo: erro.code, mensagem: erro.message };
  }
}

async function atributosDaFuncao(client) {
  const res = await client.query(`
    SELECT p.prosecdef AS definer, p.proconfig AS config
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'submit_quote_cart'
       AND p.pronargs = 2
  `);
  return res.rows[0] ?? null;
}

async function privilegiosDeExecucao(client) {
  const res = await client.query(`
    SELECT coalesce(r.rolname, 'PUBLIC') AS papel
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      LEFT JOIN pg_roles r ON r.oid = a.grantee
     WHERE n.nspname = 'public'
       AND p.proname = 'submit_quote_cart'
       AND p.pronargs = 2
       AND a.privilege_type = 'EXECUTE'
  `);
  return res.rows.map((r) => r.papel).sort();
}

async function produtoAprovado(client) {
  const res = await client.query(`
    SELECT p.id::text AS id, p.company_id::text AS company_id
      FROM public.products p
      JOIN public.companies c ON c.id = p.company_id
     WHERE p.is_active = true AND p.deleted_at IS NULL
       AND p.moderation_status = 'approved' AND c.status = 'approved'
     LIMIT 1
  `);
  if (!res.rows[0]) throw new Error("seed sem produto aprovado de empresa aprovada");
  return res.rows[0];
}

/**
 * Cria produto aprovado para as provas de limite e de autorização. Roda como o
 * dono do schema (aqui, `postgres`), não como visitante.
 */
async function criarProdutoDeProva(client, sufixo) {
  // O insert sempre nasce `pending` (products_guard_owner_insert_trg); a
  // aprovação exige um admin, então o ensaio sobe o dono do seed a admin
  // por um instante e desfaz em seguida.
  const empresa = await client.query(`
    SELECT id::text AS id FROM public.companies WHERE status = 'approved' LIMIT 1
  `);
  const companyId = empresa.rows[0].id;
  const produto = await client.query(
    `INSERT INTO public.products (company_id, name, slug, is_active, moderation_status, price)
     VALUES ($1, $2, $3, true, 'approved', 1.00)
     RETURNING id::text AS id`,
    [companyId, `Ensaio ${sufixo}`, `ensaio-${sufixo}-${Date.now()}`],
  );
  const id = produto.rows[0].id;
  // `auth.uid()` lê `request.jwt.claim.sub` (sessão inteira, não a transação);
  // assim o UPDATE passa pela guarda como se fosse um admin.
  await client.query(`
    INSERT INTO public.user_roles (user_id, role)
    SELECT user_id, 'admin' FROM public.user_roles WHERE role = 'company_owner'
    ON CONFLICT DO NOTHING
  `);
  await client.query(
    `SELECT set_config('request.jwt.claim.sub', (
       SELECT user_id::text FROM public.user_roles
        WHERE role = 'company_owner' LIMIT 1
     ), false)`,
  );
  await client.query(`UPDATE public.products SET moderation_status = 'approved' WHERE id = $1`, [
    id,
  ]);
  await client.query("SELECT set_config('request.jwt.claim.sub', '', false)");
  await client.query(`
    DELETE FROM public.user_roles
     WHERE role = 'admin'
       AND user_id IN (SELECT user_id FROM public.user_roles WHERE role = 'company_owner')
  `);
  return id;
}

async function contarLeadsDoEmail(client, email) {
  const res = await client.query("SELECT count(*)::int AS n FROM public.leads WHERE email = $1", [
    email,
  ]);
  return res.rows[0].n;
}

async function ensaio(url, { rotulo, esperaDefiner }) {
  const client = await conectar(url);
  console.log(`\n=== ${rotulo} ===`);
  try {
    await prepararFronteiraDePrivilegio(client);
    const produto = await produtoAprovado(client);
    const atributos = await atributosDaFuncao(client);

    conferir(
      atributos?.definer === esperaDefiner,
      `pg_proc.prosecdef = ${esperaDefiner}`,
      `medido: ${JSON.stringify(atributos)}`,
    );

    const itens = [
      {
        product_id: produto.id,
        quantity: 3,
        notes: "Gravação a laser",
        customer_notes: "Preciso para o dia 20",
      },
    ];

    // 1. O caminho do site: visitante sem login envia o carrinho.
    await client.query("DELETE FROM public.leads");
    const envio = await enviarCarrinhoComoVisitante(client, { items: itens });
    const leads = await contarLeadsDoEmail(client, EMAIL_ESCAPE);
    const esperaLead = esperaDefiner;
    conferir(
      envio.ok === esperaLead && leads === (esperaLead ? 1 : 0),
      esperaLead
        ? "visitante sem login envia o carrinho e a linha chega em leads"
        : "sem a correção, o envio do visitante FALHA (defeito reproduzido)",
      envio.ok
        ? `RPC ok, leads=${leads}, retorno=${JSON.stringify(envio.resultado)}`
        : `erro=${envio.codigo} ${envio.mensagem}`,
    );

    if (!esperaDefiner) {
      conferir(
        envio.codigo === "42501",
        "a falha é de privilégio (42501), não de validação",
        `código=${envio.codigo}`,
      );
      return;
    }

    // 2. Conteúdo continua validado dentro da função SECURITY DEFINER.
    const invalidos = [
      ["nome curto", { name: "A", email: "v@x.invalid", message: TEXTO_VALIDO }],
      ["e-mail inválido", { name: "Visitante", email: "sem-arroba", message: TEXTO_VALIDO }],
      [
        "telefone inválido",
        { name: "Visitante", email: "v2@x.invalid", phone: "abc", message: TEXTO_VALIDO },
      ],
      ["mensagem curta", { name: "Visitante", email: "v3@x.invalid", message: "oi" }],
    ];
    for (const [caso, customer] of invalidos) {
      await client.query("BEGIN");
      let codigo = null;
      try {
        await client.query("SET LOCAL ROLE anon");
        await client.query("SELECT public.submit_quote_cart($1::jsonb, $2::jsonb)", [
          JSON.stringify(customer),
          JSON.stringify(itens),
        ]);
        await client.query("COMMIT");
      } catch (erro) {
        await client.query("ROLLBACK");
        codigo = erro.code;
      }
      conferir(codigo === "22023", `recusa ${caso} com 22023`, `código=${codigo}`);
    }

    // Item inexistente / não aprovado não vira lead.
    await client.query("BEGIN");
    let codigoItem = null;
    try {
      await client.query("SET LOCAL ROLE anon");
      await client.query("SELECT public.submit_quote_cart($1::jsonb, $2::jsonb)", [
        JSON.stringify({ name: "Visitante", email: "v4@x.invalid", message: TEXTO_VALIDO }),
        JSON.stringify([{ product_id: "00000000-0000-4000-8000-000000000000", quantity: 1 }]),
      ]);
      await client.query("COMMIT");
    } catch (erro) {
      await client.query("ROLLBACK");
      codigoItem = erro.code;
    }
    conferir(codigoItem === "22023", "recusa produto indisponível", `código=${codigoItem}`);

    // 3. O limite de envios que já existe continua valendo.
    const produtoLimite = await criarProdutoDeProva(client, "limite");
    const envios = [];
    for (let i = 0; i < 6; i += 1) {
      envios.push(
        await enviarCarrinhoComoVisitante(client, {
          email: "limite@cliente.invalid",
          items: [{ product_id: produtoLimite, quantity: 1 }],
        }),
      );
    }
    const aceitos = envios.filter((e) => e.ok).length;
    const recusado = envios.at(-1);
    conferir(
      aceitos === 5 && recusado.ok === false && /limite/i.test(recusado.mensagem ?? ""),
      "o 6º envio no mesmo minuto para a mesma empresa é barrado pelo leads_rate_limit",
      `aceitos=${aceitos}/6; 6º: ${recusado.codigo} ${recusado.mensagem ?? ""}`,
    );

    // 4. A RPC não abre leitura de leads nem escrita por outro caminho.
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE anon");
    let leituraNegada = null;
    try {
      await client.query("SELECT count(*) FROM public.leads");
    } catch (erro) {
      leituraNegada = erro.code;
    }
    await client.query("ROLLBACK");
    conferir(
      leituraNegada === "42501",
      "anon continua sem SELECT em leads (a função não abre leitura)",
      `código=${leituraNegada}`,
    );

    // 5. EXECUTE só para quem precisa.
    // O dono do schema sempre aparece na ACL; o que importa é a lista para os
    // papéis do site — e que `PUBLIC` (sem login nenhum) não esteja nela.
    const papeis = await privilegiosDeExecucao(client);
    const doSite = papeis.filter((p) => p === "anon" || p === "authenticated");
    conferir(
      JSON.stringify(doSite) === JSON.stringify(["anon", "authenticated"]) &&
        !papeis.includes("PUBLIC"),
      "EXECUTE concedido só a anon e authenticated (PUBLIC revogado)",
      `papéis: ${papeis.join(", ")}`,
    );
  } finally {
    await client.end();
  }
}

await ensaio(INVOKER_URL, {
  rotulo: "ANTES (20261225150000, como em produção)",
  esperaDefiner: false,
});
await ensaio(DEFINER_URL, { rotulo: "DEPOIS (com 20261226234500)", esperaDefiner: true });

console.log(`\n${falhas === 0 ? "OK" : "FALHOU"}: ${falhas} verificação(ões) fora do esperado.`);
process.exit(falhas === 0 ? 0 : 1);
