# Operação

## Rodar localmente

Instala??o ?nica, a mesma da esteira (`ci.yml`): `npm ci` l? o `package-lock.json`
e falha em vez de gerar lock divergente. Node.js e npm s?o o requisito.

```bash
npm ci
```

```bash
npx vite dev --port 8080
```

## Testar

```bash
npx vitest run
```

A contagem de arquivos e testes muda a cada PR; a fonte ? a pr?pria `main`
(`git ls-files 'src/**/*.test.ts' | wc -l` e a sa?da de `npx vitest run`), n?o
uma lista copiada aqui ? foi assim que 550 testes em 39 arquivos ficou velho.
Hoje a su?te tem duas naturezas:

- **Offline** ? l?gica pura, contratos de c?digo e lint est?tico das migrations.
  Rodam sem nada de p?.
- **De integra??o** ? oito arquivos exigem o app servindo em `localhost:8080`
  **com banco de p?** (`ssr-integrity`, `crawl-coverage`, `performance-budget`,
  `preload-contract`, `image-cls`, `media-route`, `search-url`,
  `seo-arquivos`). Al?m deles, `rls-contract` bate no PostgREST real; desde
  a PR #210 ele **falha** no CI sem banco alcan??vel, em vez de se pular em
  sil?ncio.

Para a suíte completa passar: subir o dev server e rodar o vitest com o banco
acessível.

## Aplicar migrations

1. Criar `supabase/migrations/<timestamp>_<descricao>.sql`.
2. Escrever o cabeçalho de volta: `-- VOLTA: <SQL>` ou `-- VOLTA: sem volta (<motivo>)`
   — exigido por `src/lib/schema-guards.test.ts` (BD-03, E098).
3. Aplicar no banco.
4. **Registrar a versão** em `supabase_migrations.schema_migrations`.
5. Rodar `npx vitest run src/lib/schema-guards.test.ts`.
6. **Conferir no banco** que a mudança surtiu efeito.

Migration **destrutiva** (`DROP COLUMN`, `DROP TABLE`, `DELETE` de dado) só sai em PR
posterior à publicação do código que deixou de usar o objeto: primeiro o código para
de ler, depois o banco apaga. Na mesma PR que remove o código, o banco não muda.

O passo 5 não é zelo excessivo: em 02/12/2026 havia 7 migrations no repositório
que nunca tinham sido aplicadas, incluindo correções de segurança. Arquivo no
repo não é mudança no banco.

## Ambientes e credenciais

Inventariado em **31/12/2026** lendo: a API da Vercel do projeto `brindes-web-v1`
(`/v9/projects/<id>/env`, sem decifrar valor), `gh secret list`/`gh variable list`
do reposit?rio, o `.env` versionado e o c?digo (`process.env` / `import.meta.env`
em `src/`). Os nomes abaixo s?o tudo o que existe nesses lugares.

### Vari?veis da Vercel (nomes, sem valor)

| Vari?vel | Ambiente | Lida pelo c?digo | O que acontece sem ela | Conferida em |
| --- | --- | --- | --- | --- |
| `SUPABASE_URL` | produ??o | sim ? `integrations/supabase/env.server.ts`, `integrations/supabase/client.ts` | servidor sem acesso ao banco (`/api/public/health` responde `db: down`); o navegador tem o `.env` | 31/12/2026, API Vercel |
| `SUPABASE_PUBLISHABLE_KEY` | produ??o | sim ? mesmos dois arquivos | idem, nos dois lados | 31/12/2026, API Vercel |
| `SUPABASE_SECRET_KEY` | produ??o | sim ? `integrations/supabase/client.server.ts:41` (preferida) | cai para a legacy; sem nenhuma das duas, `supabaseAdmin` lan?a ? grava??o administrativa e relat?rios CSP somem | 31/12/2026, API Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` | produ??o | sim ? `client.server.ts:41` (fallback) | inofensiva enquanto a moderna existir | 31/12/2026, API Vercel |
| `EMBEDDINGS_HOOK_SECRET` | produ??o | sim ? `routes/api/public/hooks/embeddings.ts:45` | a rota recusa com 503 "EMBEDDINGS_HOOK_SECRET n?o configurado": busca sem?ntica nunca atualiza | 31/12/2026, API Vercel |
| `PRODUCT_VIEW_SALT` | produ??o, pr?via, desenvolvimento | sim ? `lib/ip-hash.ts:19` | hash de IP usa o salt p?blico de reserva e registra aviso no log | 31/12/2026, API Vercel |
| `POSTGRES_PASSWORD` | produ??o | **n?o** | nada | 31/12/2026, API Vercel |
| `POSTGRES_PRISMA_URL` | produ??o | **n?o** | nada | 31/12/2026, API Vercel |
| `POSTGRES_URL` | produ??o | **n?o** | nada | 31/12/2026, API Vercel |
| `POSTGRES_URL_NON_POOLING` | produ??o | **n?o** | nada | 31/12/2026, API Vercel |

As quatro `POSTGRES_*` e a `SUPABASE_SERVICE_ROLE_KEY` s?o credenciais de banco
paradas s? para ningu?m usar; a `SUPABASE_SERVICE_ROLE_KEY` ainda ? fallback ?til.
Quem quiser limpar, apaga pela Vercel (a??o do dono, n?o muda comportamento).
`SUPABASE_JWT_SECRET` **n?o existe mais** no projeto (conferido em 31/12/2026).

### Vari?veis lidas pelo c?digo e que n?o est?o na Vercel

| Vari?vel | Lida em | Situa??o |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, `SUPABASE_PROJECT_ID` | `integrations/supabase/client.ts`, `env.server.ts`, `lib/google-oauth.ts`, `routes/__root.tsx` | v?m do `.env` versionado (chave p?blica), n?o da Vercel |
| `INDEXNOW_HOOK_SECRET` | `routes/api/public/hooks/indexnow.ts:98` | opcional: sem ela a rota ? p?blica e idempotente (E029 decide se configura) |
| `TRUST_CF_CONNECTING_IP` | `lib/client-ip.ts:40` | s? com Cloudflare na frente (ver abaixo) |
| `APP_COMMIT` | `routes/api/public/health.ts:61` | fallback; a Vercel fornece `VERCEL_GIT_COMMIT_SHA` sozinha |
| `SUPABASE_SECRET_KEY` | `client.server.ts:41` | est? na Vercel; em ambiente local vem do `.env.local` |

### Vari?veis s? de teste (nunca na Vercel)

`CRAWL_BASE_URL` e `TEST_BASE_URL` (`lib/contract-test-server.ts:7`) apontam as
su?tes de contrato para outro servidor; `RLS_TEST_SUPABASE_URL`,
`RLS_TEST_SUPABASE_ANON_KEY`, `RLS_TEST_ANON_KEY`,
`RLS_TEST_SUPABASE_SERVICE_KEY` s? valem no `rls-contract.test.ts`; `NODE_ENV`
? do runtime.

### Secrets e vari?veis do GitHub Actions

| Nome | Tipo | Onde ? lido |
| --- | --- | --- |
| `VERCEL_TOKEN` | secret | `.github/workflows/deploy-producao.yml` (publica no lugar da integra??o Git) |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | variable | mesmo workflow |
| `SUPABASE_PROJECT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL` | secret de 08/09/2026, **sem leitor** (o CI l? s? `VERCEL_TOKEN` e `vars.VERCEL_*`) | nada: nenhuma leitura, nenhum comportamento. Conferido em 31/12/2026 com `gh secret list` |

### Infraestrutura

| Onde | O qu? |
| --- | --- |
| `.env` (versionado) | `SUPABASE_*` e `VITE_SUPABASE_*` ? s? chave p?blica, serve para rodar local |
| Supabase | Projeto `styrwgbaiexckidrmnha`, organiza??o `Promo \| TI02`, regi?o `us-east-2` |
| Produ??o | `brindes-web-v1.vercel.app` (Vercel ? deploy autom?tico na `main`) |

`TRUST_CF_CONNECTING_IP=1` só deve ser definida quando houver Cloudflare na frente do site: o padrão
(Vercel) lê `x-vercel-forwarded-for`, `x-real-ip` e o último `x-forwarded-for` e ignora Com `PRODUCT_VIEW_SALT` ausente em produ??o, o servidor registra `[ip-hash] PRODUCT_VIEW_SALT ausente` uma vez por inst?ncia no log de runtime.
`cf-connecting-ip` (que o cliente consegue forjar na Vercel).

## Deploy quando a integração Git do Vercel está em rate limit

O plano Hobby da Vercel carimba `Vercel: failure — Deployment rate limited — retry in 24 hours`
nos commits — o deploy da integração Git simplesmente não sai e o site fica na versão
anterior, mesmo com a `main` correta. Aconteceu em 09/12/2026 com `b3c5393`, `f56e54e`
e `ae2fdb1`.

**O rate limit é da integração Git, não da conta.** O CLI publica normalmente:

```bash
cd <worktree na main>
# o alvo é o id do projeto (VERCEL_PROJECT_ID), não o nome: nome errado responde
# "You do not have access to the specified account" mesmo com token válido.
vercel link --project prj_vyHt1KF1jCzHuwrAiD3cGgK9jypM </dev/null
vercel deploy --prod --yes      # build remoto, ~45 s
```

O CLI 59 ignora `--yes` no `link`; stdin fechado (`</dev/null`) faz as perguntas
caírem no padrão. A forma anterior — `--project brindes-web-v1 --scope
promo-brindes-2027` — depende do apelido do time e falha com `You do not have
access to the specified account` quando o nome não confere, mesmo com token
válido.

**Automático desde 10/12/2026.** O workflow [`Deploy de produção`](../.github/workflows/deploy-producao.yml)
roda a cada push na `main` (`link` → `deploy --prod`) e termina com um
smoke em `/api/public/health`: se o site não estiver servindo com banco ok, o job fica
vermelho. Congelamento deixa de ser silencioso. Credenciais: segredo `VERCEL_TOKEN` e
variáveis `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID`. O caminho manual abaixo continua válido
como plano B.

Saída esperada: `✓ Aliased https://brindes-web-v1.vercel.app`. Confira depois
`vercel ls brindes-web-v1 --prod` (o primeiro item deve estar `● Ready` em
`Production`) e um smoke nas rotas.

Cuidados:

- `.vercel/` e `.env.local` criados pelo `link` são ignorados pelo git — não comite.
- O deploy pelo CLI **não** registra commit/branch no painel; o status do GitHub
  continua vermelho. É publicação, não correção do rate limit.
- O CLI exige login ativo (`vercel whoami`). Sem sessão, o caminho volta a ser o
  painel da Vercel ou esperar a janela de 24 h.

## P?gina de incidente e runbook

Se o site caiu ou uma chave precisa ser trocada, comece por [`INCIDENTE.md`](./INCIDENTE.md)
(quem recebe, 10 primeiros minutos, quando pedir ajuda) e siga o cen?rio em
[`RUNBOOK.md`](./RUNBOOK.md) (site fora do ar, trocar chave, desligar rotina agendada).

## O incidente do backend — 02/12/2026

**Sintoma.** Produção em HTTP 500. O HTML de erro trazia `error code: 1016`
(Cloudflare _Origin DNS error_), e o host do `.env`
(`atphsqbixdfqwobhiaoz.supabase.co`) não resolvia DNS.

**Diagnóstico errado que quase foi tomado como verdade.** "O projeto Supabase
foi deletado; é preciso recriar o banco." Isso levaria a recriar o schema do
zero e **perder todos os dados**.

**O que era de fato.** O backend havia sido recriado em **outro projeto**
(`styrwgbaiexckidrmnha`, em outra organização) e o `.env` do repositório ficou
apontando para o ref antigo. O projeto estava `ACTIVE_HEALTHY`, com as 33
tabelas e os dados intactos.

**Como se confirmou, antes de mexer em qualquer coisa.** Listando os projetos
pela Management API com um token que tivesse alcance na organização certa, e
comparando o schema do candidato com as migrations: as 33 tabelas, exatas.

**Lição operacional.** Antes de concluir que um banco morreu:

1. liste os projetos da conta — o token em uso pode não ver a organização certa;
2. compare o schema do candidato com as migrations;
3. só então toque no `.env`.

E a lição de prevenção: **o ref do Supabase não deve ficar escrito no código**.
O `preconnect` do `__root.tsx` tinha o ref antigo fixo, e o teste de RLS também
— os dois passaram a ler do ambiente.

## Notas sobre ambiente de agente (sessão em nuvem)

- O `fetch` embutido do Node **não usa** `HTTPS_PROXY`. Para o SSR alcançar o
  Supabase num container com proxy, rode com `NODE_USE_ENV_PROXY=1`. Sem isso o
  sintoma é `ENOTFOUND` no host do Supabase, que se confunde com "o projeto não
  existe".
- Use `npm ci` (o mesmo da esteira); se a rede do agente derrubar um tarball,
  tente de novo antes de trocar de gerenciador.
- Exclusão de branch pela API ou por `git push --delete` pode ser bloqueada pelo
  proxy (403). Nesse caso o comando fica para o dono rodar.
