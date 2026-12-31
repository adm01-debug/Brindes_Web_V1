# Operação

## Rodar localmente

O projeto usa **bun** (`bun.lock` é o lockfile de verdade; o Lovable usa bun).
O `npm` também funciona, mas precisa de `--legacy-peer-deps`: há um conflito
conhecido entre `@tanstack/zod-adapter@1.167` (que pede `zod@^3`) e o `zod@^4`
do projeto.

```bash
bun install --frozen-lockfile
```

```bash
npm install --legacy-peer-deps
```

```bash
npx vite dev --port 8080
```

## Testar

```bash
npx vitest run
```

São 587 testes em 41 arquivos, de duas naturezas:

- **Offline** (32 arquivos) — lógica pura, contratos de código e lint estático
  das migrations. Rodam sem nada de pé: `error-page`, `ssr-status`,
  `schema-guards`, `edge-security`, `a11y-contract`, `safe-redirect`,
  `safe-url`, `media-path`, `client-ip`, `search-state`, `admin-gate`,
  `price-tiers`, `product-variants`, `facet-seo`, `sitemap-xml`,
  `articles-contract`, `breadcrumb-jsonld`, `color-contrast`, `csp-policy`,
  `embeddings`, `env-single-source`, `google-oauth`, `quote-cart-notes-contract`,
  `retry-and-cache`, `robots-rules`, `schemas`, `ui-overlay-contract`,
  `video-embed`, `zod-import`, `facet-icon-contract`, `ip-hash`, `uuid`.
- **De integração** (9 arquivos) — 8 exigem o app servindo em
  `localhost:8080` **com banco de pé**: `ssr-integrity`, `crawl-coverage`,
  `performance-budget`, `preload-contract`, `image-cls`, `media-route`,
  `search-url`, `seo-arquivos`. O nono é `rls-contract`, que bate no PostgREST
  real. Rodando fora do CI, se não houver backend alcançável ele se pula
  sozinho com aviso; **no CI (`CI=1`), backend inalcançável falha o job** com
  "RLS não testada" — a verificação de vazamento não pode sumir em silêncio.

Para a suíte completa passar: subir o dev server e rodar o vitest com o banco
acessível.

## Aplicar migrations

1. Criar `supabase/migrations/<timestamp>_<descricao>.sql`.
2. Aplicar no banco.
3. **Registrar a versão** em `supabase_migrations.schema_migrations`.
4. Rodar `npx vitest run src/lib/schema-guards.test.ts`.
5. **Conferir no banco** que a mudança surtiu efeito.

O passo 5 não é zelo excessivo: em 02/12/2026 havia 7 migrations no repositório
que nunca tinham sido aplicadas, incluindo correções de segurança. Arquivo no
repo não é mudança no banco.

## Ambientes e credenciais

| Onde                | O quê                                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env` (versionado) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e equivalentes `VITE_`. Só chave pública                                                                      |
| Vari?veis do host   | `SUPABASE_SERVICE_ROLE_KEY` (ignora RLS ? nunca no repo), `INDEXNOW_HOOK_SECRET` (opcional), `PRODUCT_VIEW_SALT` (salt do hash de IP em `product_views`) |
| Supabase            | Projeto `styrwgbaiexckidrmnha`, organização `Promo \| TI02`, região `us-east-2`                                                                          |
| Produção            | `brindes-web-v1.vercel.app` (Vercel — deploy automático na `main`)                                                                                       |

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
- O `bun install` não funciona atrás do proxy neste ambiente (403 nos tarballs);
  use `npm install --legacy-peer-deps`.
- Exclusão de branch pela API ou por `git push --delete` pode ser bloqueada pelo
  proxy (403). Nesse caso o comando fica para o dono rodar.
