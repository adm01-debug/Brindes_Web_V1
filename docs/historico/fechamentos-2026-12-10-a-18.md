## 6. Fechamento de 10/12/2026 — nada de outro agente ficou pendente

Varredura completa depois de assumir as PRs #52, #53, #54, #56, #58, #59 e #60:

- **Nenhuma PR aberta** e nenhuma branch de outro agente com conteúdo que não
  esteja na `main`. As 2 branches que ainda existem no GitHub foram conferidas
  arquivo por arquivo contra a `main`:
  `claude/infra-ci-banco-descartavel-261210-1230` só mexe em `ci.yml` e o
  `ci.yml` da `main` já é o da PR #58 (diff vazio); a
  `claude/resgate-stash-form-validation-261210` tem tudo reaproveitado —
  `supabase-env.ts` virou `src/integrations/supabase/env.server.ts`, as
  migrations de 02/12 estão em `20261206*` (a versão da `main` é a mais
  recente), `customer_notes` e o relatório de CSP estão em
  `20261208210000_restaura_objetos_fora_de_migration.sql`. Zero arquivo sem
  equivalente.
- **Banco e código em sincronia**: 134 migrations no repo = 134 registradas em
  `schema_migrations` = 134 aplicadas; as 26 RPCs chamadas em `src/` existem
  em `pg_proc`; todas as tabelas usadas em `.from(...)` existem; os 14 jobs de
  `cron.job` rodam sem falha.
- **Suíte verde num banco montado do zero** (as 134 migrations aplicadas por
  `supabase start`): `tsc` limpo, `eslint` com 0 erros (6 avisos herdados do
  shadcn/ui) e **506 de 506 testes** rodando contra Postgres local em vez de
  produção.
- **Publicação automática no ar**: o workflow `Deploy de produção` roda no push
  da `main` e falha o run se a produção não responder `"db":"ok"` — o site
  deixa de congelar em silêncio quando a integração Git do Vercel entra em
  rate limit.

## 7. Fechamento de 11/12/2026

Segunda varredura, depois de cruzar **47 branches** (locais e remotas) e as
**63 PRs** do repositório contra a `main`:

- **59 MERGED, 2 CLOSED auditadas, 0 com conteúdo exclusivo** — exceto um
  arquivo, que era trabalho real perdido e voltou: `supabase-env.test.ts`, o
  guard que trava a classe de defeito mais custosa do projeto (rota de servidor
  lendo `SUPABASE_URL`/`PUBLISHABLE_KEY`, que não existem em produção). Foi
  resgatado como `src/lib/env-single-source.test.ts` na PR #64.
- **`alt_text` da galeria** — a página de produto pedia `product_images` sem
  `alt_text`, então o campo era sempre `undefined` e toda imagem caía no nome
  do produto. Corrigido na #65 e conferido no HTML de produção:
  `alt="Agenda executiva de couro com elástico e marcador (imagem ilustrativa)"`
  em `https://brindes-web-v1.vercel.app/produto/5bd209ee-…`.
- **RLS da #62 no ar**: `anon` com **0** grants de escrita em `public`;
  `DELETE /rest/v1/favorites` e `POST /rest/v1/leads` → **401**;
  `GET /rest/v1/products` e `/categories` → **200**.
- **Suite**: 508 testes na worktree do #64 (o guard novo soma 2), `tsc` limpo,
  `eslint` sem erro.

## 8. Fechamento de 12/12/2026

Terceira varredura, com prova por conteúdo (`git cherry`, `git diff
origin/main...<branch>` e `git cat-file -e origin/main:<arquivo>`) em vez de
olhar nome de branch ou estado de PR:

- **8 branches remotas, 5 sem conteúdo exclusivo, apagadas** (#62, #57 e as três
  de docs). As três que restaram tinham conteúdo real — `tmp-test`,
  `feat-ssr-buscar` e `resgate-stash-form-validation` — foram **taggeadas**
  (`arquivo/20261212/…`) antes de qualquer exclusão, então nada existe só no
  disco.
- **`resgate-stash` (PR #54, CLOSED sem merge) foi reconciliada de verdade.**
  Oito arquivos dela não existem na `main` por nome, mas todos têm equivalente
  vivo: `robots.txt`, `security.txt`, `.well-known/security.txt` e
  `opensearch.xml` são rotas de servidor (200 em produção); as migrations de
  `web_vitals`, `customer_notes` e CSP foram absorvidas por
  `20261206120200` e `20261208210000`; e `src/lib/supabase-env.ts` resolve o
  mesmo problema pelo cliente compartilhado (sitemaps de produção trazem URLs).
- **51 branches locais limpas**, mantendo só as duas com worktree aberto.
- **`icon-512.png` era um JPEG renomeado** (#69). O manifest declara
  `image/png` e listava esse arquivo como `192x192`; o mesmo asset alimenta
  `apple-touch-icon`, o `logo` do structured data e o `<Image>` do opensearch.
  Agora é PNG RGBA real, com `icon-192.png` próprio — conferido em produção:
  `200 image/png`, `512x512` e `192x192`.
- **`og:image` de empresa saía em SVG** (#70), formato que Facebook, LinkedIn,
  WhatsApp e X recusam; o placeholder agora é `302 → /og-default.png`
  (`image/png`, `1200x630`). Conferido em produção:
  `/api/public/og/empresa/promo-brindes` → `302` com `location` para o PNG.
- **CI em porta própria** (#68): o job de banco descartável colidia com a
  54322 de outro projeto na máquina do dono e derrubava o run sem culpa do
  código.
- **Saúde de produção**: 14 cron jobs ativos e sem falha em 7 dias, nenhuma
  função órfã em `public`, ~40 rotas públicas e as 15 do painel respondendo
  `200` (nenhuma delas `404`, que era o sintoma da tela de papéis ausente).

## 9. Fechamento de 12/12/2026 (tarde) — audiência do painel

Varredura motivada pelo pedido do dono de terminar todo trabalho parcial.

- **#91 em produção** — o vendedor passou a ver as visualizações de cada
  produto no `views_count`, rotulado "no total".
- **#92 em produção** — o ranking do admin deixou de contar no navegador sobre
  no máximo 5.000 leads baixados e virou a RPC `get_admin_lead_ranking`; o
  gráfico de 30 dias ganhou a linha de audiência de `get_admin_views_series`.
- **#93 em produção** — a moderação de produtos mostra `views_count` no cartão
  e o ranking "Produtos mais vistos (no total)". Provado em produção como
  admin: 12 produtos ativos, **3 com 1 visualização** (Kit Boas-Vindas,
  Squeeze Eco Inox, Power Bank).
- **#94 mergeada e aplicada em produção** (`3604303`, registro
  `20261212200000` em `supabase_migrations.schema_migrations`) — a migration
  `20261212200000_painel_admin_audiencia_por_empresa_e_periodo.sql` cria as 3
  RPCs, põe o botão "Audiência" em cada empresa (tela
  `/painel/admin/empresas/$id`) e troca o ranking do acumulado por 30/90/365
  dias. Testada em Postgres 16 descartável: janela 30/365, limite de `_days` e
  `_limit`, empresa sem visualização, produto deletado fora da conta, gate de
  admin (`42501`), `anon` barrado e ACL. 547 testes na suíte.
- **Nenhum trabalho parcial de outro agente restante**: as 28 RPCs chamadas em
  `src/` existem em `pg_proc`; nenhuma rota do painel está sem link; zero
  TODO/FIXME real no código; a tabela `metrics_daily` fica (ver seção 4 —
  **revisto em 12/12/2026 à noite: foi apagada**).

## 10. Fechamento de 12/12/2026 (noite) — audiência por período no vendedor

- **#95 em produção** (`6f23518`) — registro documental do fechamento da tarde.
- **#94 mergeada e aplicada**: as três RPCs do admin foram provadas em produção
  com `SET LOCAL role authenticated` + claims de admin —
  `get_admin_top_product_views(30,2)` devolveu os 2 produtos com audiência real,
  `get_company_view_series` devolveu 7 dias zerados até a data das visitas, e as
  funções ficaram `SECURITY DEFINER` com `search_path=public` e ACL restrita a
  `authenticated`/`service_role`.
- **#96 (autorizada em 13/12 e aplicada em produção)** — o vendedor passa a ver a
  audiência de 30/90/365 dias por produto, ao lado do total acumulado, em
  `/painel/produtos`. A RPC `get_my_company_product_views` resolve a empresa por
  `companies.owner_id = auth.uid()` e **não** aceita id de empresa do cliente:
  a RLS de `companies` deixa qualquer `authenticated` ler as empresas aprovadas,
  então o id vindo do navegador entregaria audiência alheia. Testada em
  Postgres 16 descartável (produto sem visita aparece com 0, produto deletado
  fora da conta, view antiga só entra na janela longa, empresa B isolada,
  usuário sem empresa → 0 linhas, `anon` barrado, ACL final). 551 testes na
  suíte, `tsc`, `eslint` e `npm run build` verdes.
- **Sem trabalho parcial de outro agente no repositório** — nenhuma branch
  remota além de `main`, nenhuma PR aberta além da #96 (criada nesta sessão).

## 11. Fechamento de 13/12/2026 — audiência na edição do produto

- **#96 em produção** (`2e82dbc`) — o vendedor vê a audiência de 30/90/365 dias
  por produto ao lado do total acumulado em `/painel/produtos`. A migration
  `20261212210000` já constava em `supabase_migrations.schema_migrations` quando
  fui aplicá-la: o serviço Supabase aplica migrations no merge e nenhum workflow
  deste repo aplica DDL, então não foi reaplicada. A definição em produção foi
  comparada com o arquivo do repo e a ACL conferida (`postgres`,
  `authenticated`, `service_role`; `anon` → *permission denied for function*).
  Prova como o dono da empresa: 30 dias → 12 produtos, 3 com 1 visualização e 9
  com zero (o `LEFT JOIN` apareceu em produção), 365 dias → os mesmos 3;
  `product_views` reais em 08–09/12.
- **#98 em produção** (`52a5d17`) — card de audiência abaixo do título na tela
  de edição do produto, com seletor de 30/90/365 dias ("12 meses"), reusando a
  RPC da #96 filtrada pelo produto da rota: não existe RPC por produto e criar
  uma exigiria DDL em produção para economizar uma resposta já limitada a 100
  linhas. Falha da RPC aparece como "— audiência indisponível" e não derruba a
  edição (um único `if (isError) throw error` na tela, o do produto). Prova no
  bundle publicado: `assets/painel.produtos._id.editar-Bc44B8CO.js` contém
  `get_my_company_product_views`, `edit-product-views`, "indisponível" e
  "30 dias"/"90 dias". 555 testes, `tsc`, `eslint` e `npm run build` verdes.
- **Deploy de 13/12** — `52a5d17` publicado; `/`, `/painel/produtos` e
  `/api/public/health` respondem 200.
- **Sem trabalho parcial de outro agente** — nenhuma PR aberta e nenhuma branch
  remota além de `main`.

## 12. Varredura do trabalho descartado — 13/12/2026

Objetivo: provar, por conteúdo, que nenhum trabalho de outro agente ficou
abandonado em branch, tag, PR fechada, commit órfão ou cópia fora do lugar — e
terminar o que estivesse parcial.

**Método.** Prova por conteúdo, não por nome: para cada ref fora da `main`,
extraí as linhas adicionadas no diff contra o merge-base e testei se cada linha
existe no arquivo correspondente da `main`. Nome de branch e "parece igual" não
valem como prova.

**Escopo varrido**

| Origem | Quantidade | Resultado |
|---|---|---|
| Branches/tags fora da `main` | 28 | 11 voltam por reversão do patch; 17 são reescritas já absorvidas |
| `refs/autosave/*` + `refs/pull/*/head` | 52 + 99 refs (101 commits) | 1 trabalho parcial real (restaurado, abaixo); o resto é docs/workflow antigos |
| Commits unreachable | 74 (53 tips) | nenhum código de produto ausente; só ROADMAP/AUDITORIA de 06–11/12 |
| PRs fechadas sem merge | 2 (#54, #57) | #57 declarada "substituída pela #58"; #54 já tem `customer_notes` na `main` |
| `stash`, worktrees órfãs, cópias fora do lugar | — | nenhum stash; nenhuma worktree; cópia em `/mnt/c/home/.../Brindes_Web_V1` tem só `.git` vazio |
| Funções `public` sem trigger/cron/fn | 32 (não-extensão) | todas chamadas em `src/`; nenhuma RPC órfã |
| Tabelas `public` | 32 | todas referenciadas no código |
| Componentes/hooks/libs sem import | — | nenhum componente ou hook órfão |
| Rotas `/painel*` sem link | 18 | todas linkadas |

**Migrations que os branches antigos traziam e não existem com o mesmo nome** —
todas estão na `main` com versão renumerada (o Supabase recusa dois arquivos com
o mesmo timestamp):
`20261202150000_storage_rls_por_objeto` → `20261206120000`;
`20261202160000_featured_until_ordenacao` → `20261206120100`;
`20261202160100_web_vitals_sem_insert_anonimo` → `20261206120200`;
`20261202170000_quote_cart_customer_notes` e
`20261202180000_csp_report_pode_gravar` → objetos restaurados na
`20261208210000_restaura_objetos_fora_de_migration`.

**Trabalho parcial encontrado e terminado — #100 (`950f03b`).** O teste de
`src/lib/color-contrast.ts` escrito em 08/12 (commit `5f0ff387`, branch nunca
mergeada) só chegou à `main` com parte dos casos. Faltavam: `relativeLuminance`
de branco/preto, a razão simétrica (`>= 1`), `parseOklch` devolvendo `null` para
`#hex`/`rgb()`, e três pares de contraste que aparecem na tela e não eram
verificados (`--muted-foreground`, `--primary`, `--destructive` sobre
`--background`). O arquivo passou de 19 para 27 testes; `tsc` e a suíte do
arquivo verdes no CI.

**Falsos positivos que valem registrar**, para a próxima varredura não gastar
tempo: `robots-rules.ts` é helper de teste (usado por `crawl-coverage.test.ts` e
`robots-rules.test.ts`); `color-contrast.ts` é consumido pelo teste de tokens
(guarda em `schema-guards.test.ts`); `facet_counts_state` só aparece via RPC
`admin_facet_counts_state`, não como string literal no front.

## 13. Colunas 100% vazias — inventário de 13/12/2026

Varredura das **39 colunas de `public` com 0 linhas preenchidas** (medido no
banco de produção e cruzado com `grep` em `src/`). A conclusão é que 36 não são
trabalho perdido — são coluna reservada ou campo que depende do usuário
preencher — e **3 eram feature pela metade de outro agente**, as três concluídas
neste dia (#103/#104, #105 e #109).

| Coluna | Veredito |
| --- | --- |
| `categories.icon` | **Feature pela metade** — o admin gravava (`painel.admin.categorias.tsx`, "Ícone (emoji ou texto)"), as duas queries públicas traziam a coluna e as duas páginas renderizavam `<Tag>` fixo. Concluída na **#103** (`src/components/category-icon.tsx`, com fallback `<Tag>`). O seed que dá ícone às 10 categorias ativas é a **#104**. |
| `kits.cover_url` | **Feature pela metade em três camadas** — `kits.index.tsx` já lia a coluna e fazia `<img src={cover_url}>` cru (bucket privado não resolve), o admin não tinha campo de capa, o bucket `kit-assets` não existia, `storage_object_is_public` não tinha caso para kit e `/i/` recusava o bucket. Concluída na **#105**. **Capas publicadas em 14/12/2026** — os quatro kits ganharam ilustração em `kit-assets/promo-brindes/` e `cover_url` preenchido; falta apenas trocar por foto real quando houver. |
| `facet_terms.icon` | **Feature pela metade nos dois lados** — lida em `facet-queries.ts:52,80` e tipada em `facets.ts`, mas nenhum componente renderizava o valor e nenhuma rota do admin gravava. A coluna **não estava vazia**: 28 dos 50 termos já tinham ícone gravado (`GraduationCap`, `PawPrint`, e em minúsculas `gift`, `hard-hat`). Concluída na **#108** (`src/lib/facet-icons.ts` resolve o nome, `src/components/facet-term-icon.tsx` renderiza com `<Sparkles>` de fallback, `/painel/admin/facetas` edita). O seed dos 12 termos do eixo `tipo`, que continuam sem ícone, é a **#104**. |
| `facet_terms.cover_url` | **Reservado — decisão registrada** — lida em `facet-queries.ts` e tipada em `facets.ts`, sem hero de termo em nenhuma rota. Ligar exigiria bucket e upload de imagem; não há demanda nem conteúdo. Fica como campo reservado para banner de vitrine, sem PR. |
| `categories.parent_id` | **Reservado** — só `.is("parent_id", null)` em `home-queries.ts`; não há UI de subcategoria. |
| `kits.created_by` | **Reservado** — zero uso no código. |
| `companies.logo_url`/`banner_url`/`cnpj`/`description`/`facebook`/`instagram`/`linkedin`/`website` | **Ligados** — gravados em `painel.perfil.tsx`, exibidos em `empresa.$slug.tsx` e no OG. Nulos porque nenhuma empresa preencheu. |
| `companies.rejection_reason`, `company_reviews.moderation_reason` | **Ligados** — `painel.admin.empresas.tsx` e `painel.admin.avaliacoes.tsx`. |
| `products.customization_options`/`dimensions`/`video_url`, `products.deleted_at`/`moderation_reason` | **Ligados** — `product-form.tsx`, `moderation-preview-dialog.tsx`, `comparar.tsx` e os filtros de moderação. |
| `leads.shipping_address`/`shipping_city` | **Ligados** — `sample-request-form.tsx` + `schemas.ts`; nulos porque nenhuma amostra foi pedida. |
| `messages.attachment_*`, `messages.reply_to_id` | **Ligados** — `painel.mensagens.$id.tsx` (anexo e resposta citada). |
| `product_questions.asker_user_id` | **Ligado** — `product-qa.tsx`. |
| `conversations.buyer_archived_at`/`muted_until` e demais flags | **Ligadas** — `painel.mensagens.index.tsx`. |
| `product_views.ip_hash` | **Ligado** — `hooks/product-view.ts` (chave da dedupe por visitante). |

## 14. Reconferência de 18/12/2026 — zero trabalho novo descartado

Nova varredura pedida explicitamente (achar trabalho parcial de outro agente
que não devesse ter sido descartado), cobrindo o período desde a varredura da
seção 12 (10–13/12) até hoje. Prova por conteúdo, ao vivo, não por nome:

- **223 refs fora da `main`** no remoto (63 `autosave/branches/*` + 117
  `pull/*/head` + 1 `arquivo/*` antigo + tags). Comparando o nome de cada
  branch `autosave/*` contra o `head.ref` de **todas** as PRs já abertas
  (117, todos os estados): só `tmp-test` não tem PR nenhuma — e já estava
  arquivada por tag (`arquivo/20261212/tmp-test`) antes mesmo da varredura da
  seção 12. As outras 62 são apenas snapshots automáticos de branches que já
  passaram por PR.
- **PRs fechadas sem merge: continuam sendo só #54 e #57** (as mesmas que a
  seção 12 já tinha resolvido) — nenhuma nova apareceu desde 13/12. Reconferi
  a #57 ao vivo, de novo, ponto a ponto: o `GRANT EXECUTE` de `has_role`
  (para `anon`) e de `is_conversation_participant` que ela propôs está
  **idêntico byte a byte** em `supabase/migrations/20261209150000_grants_helpers_em_policies.sql`
  na `main`, e os grants correspondentes já existem ao vivo em produção
  (`anon`/`authenticated`/`service_role` com `EXECUTE` nas duas funções); o
  passo de CI que ela propôs (`supabase/setup-cli@v1` + `supabase start`)
  está no `ci.yml` da `main`, com retry a mais do que a PR propunha. Nada da
  #57 ficou de fora.
- **0 PRs abertas** no momento desta reconferência (todas as que existiram
  foram mescladas ou fechadas e reconciliadas).
- **6 commits `unreachable`** (`git fsck --dangling`), todos de 10/12/2026:
  tips das branches das PRs #56/#57 (apagadas ao fechar/mesclar), o stash de
  `admin_gestao_papeis` já documentado como subconjunto da #53, e o merge de
  validação local desta mesma sessão. Nenhum commit de 14 a 18/12 ficou
  dangling — nada novo se perdeu nessa janela.
- `git status`/`git stash list` desta sessão: nenhuma mudança local não
  commitada; o único stash (`claude_juca07/...`) já está 100% duplicado na
  `main` (ver seção 12, PR #54) e documentado como seguro de manter.

**Conclusão**: a varredura exaustiva da seção 12 segue válida e completa. Nada
do que outro agente começou ficou perdido ou pela metade nesta janela.

## 15. Varredura no código vivo — 18/12/2026

A varredura da seção 14 olhou o **histórico do git** (branches, PRs, commits
soltos) e não achou nada perdido. Esta aqui olhou o **código que está rodando**,
procurando a outra classe de trabalho pela metade: a funcionalidade que outro
agente construiu de verdade — tabela, coluna, policy, RPC, formulário — e que
nunca chegou a funcionar porque faltou ligar a última ponta. Nada disso aparece
no histórico: está tudo na `main`, parecendo pronto.

Método: enumeração ao vivo dos 78 CHECKs de `public`, das policies de RLS e dos
gatilhos, confrontados um a um contra todo caminho de escrita da interface
(schema Zod do cliente **e** RPC do servidor), mais varredura por área atrás de
botão morto e fluxo inacabado. 16 candidatos na primeira rodada, mais 2 na segunda e 2 na terceira (abaixo), triados por mim um a um.

### O achado que invalida a seção 13

Os seis CHECKs de `companies` (`logo_url`, `banner_url`, `website`, `facebook`,
`instagram`, `linkedin`) nasceram com `[^\s]{3,500}` na regex. **O motor do
Postgres limita a contagem de repetição a 255**, então `{3,500}` é regex
inválida. Como os CHECKs entraram como `NOT VALID`, nada foi compilado na
criação: a expressão só explodia no primeiro valor não-nulo, com SQLSTATE
`2201B`. Resultado — as seis colunas eram **impossíveis de salvar** desde
julho/2026.

Provado ao vivo, com tudo revertido por exceção deliberada:

| teste | resultado |
| --- | --- |
| `'abc' ~* '^[a-z]{1,255}$'` | `True` |
| `'abc' ~* '^[a-z]{1,256}$'` | `ERROR 2201B invalid repetition count(s)` |
| `UPDATE companies SET logo_url = …` (revertido) | `2201B` |
| por coluna (revertido) | `logo_url, banner_url, website, facebook, instagram, linkedin = FALHA(2201B)`; `tagline, description = OK` |

A seção 13 registrou essas colunas como "**Ligados** — nulos porque nenhuma
empresa preencheu". Estava errado: **o lojista não conseguia preencher**. Toda a
funcionalidade em volta já existia e estava morta — upload em `painel.perfil.tsx`,
prévia com URL assinada, `empresa.$slug.tsx` servindo pelo proxy `/i/`, o card
nas listagens, `og.empresa.$slug.ts` e a listagem do admin.

> Lição que fica: coluna 100% nula **não prova** que ninguém preencheu. Pode
> provar que ninguém consegue. Numa próxima varredura de coluna vazia, tentar a
> escrita (em transação revertida) antes de concluir qualquer coisa.

### Veredicto dos 16 candidatos

| # | Achado | Estado | Onde |
| --- | --- | --- | --- |
| 1–6 | 6 CHECKs de `companies` com regex inválida | **Corrigido** | #120 |
| 7 | `instagram` no cliente aceitava hífen e 100 caracteres; o CHECK do banco só `[A-Za-z0-9._]{1,50}` | **Corrigido** | #120 |
| — | `submit_quote_cart` validava e-mail com teto 255; `leads_email_format_chk` exige 254 | **Corrigido** | #120 |
| — | `start_conversation` não tinha teto para o corpo (o CHECK é 4000) | **Corrigido** | #120 |
| — | `handle_new_user` abortava o cadastro com nome de empresa fora de 2–150 | **Corrigido** (passa a aparar) | #120 |
| — | `customerSchema.phone` do carrinho era mais frouxo que `leads_phone_format_chk`; `submit_quote_cart` nem validava telefone | **Corrigido** | #119 |
| 5 | Mensagem só com anexo era impossível: `messages.body` `NOT NULL` + CHECK inline tornavam inalcançável o ramo `body IS NULL` de `messages_body_or_attachment_chk`. O arquivo subia antes do INSERT e ficava órfão | **Corrigido** | #121 |
| 12 | `on_message_insert` ignorava `buyer_muted`/`seller_muted`: silenciar não silenciava | **Corrigido** | #121 |
| 8 | Listagem de empresas buscava `logo_url` pela RPC e desenhava ícone genérico | **Corrigido** | #122 |
| 9 | Página do produto selecionava `logo_url` da empresa e nunca usava | **Corrigido** | #122 |
| 13 | `conversations.product_id` gravado pela RPC e lido por nenhuma tela | **Corrigido** | #122 |
| 14 | `product_questions` não tinha policy de SELECT para o autor: a pergunta sumia no envio | **Corrigido** | #122 |
| 15 | Policy `"Asker deletes own pending"` sem tela — inutilizável, porque não havia como listar | **Corrigido** | #122 |
| 16 | Policy `"Authors update own pending reviews"` sem tela de edição | **Corrigido** | #122 |
| 11 | Nenhum fluxo de recuperação de senha: sem link, sem rota, sem `resetPasswordForEmail` | **Corrigido** | #122 |
| 17 | `lead_notes` tinha policy de UPDATE e a tela usava só INSERT e DELETE: corrigir uma nota exigia apagar e redigitar, perdendo a data | **Corrigido** | #122 |
| 18 | `search_companies` aceita `_state` e `_city` e nenhuma tela passava: filtrar empresa por estado ou cidade existia só no banco | **Corrigido** | #122 |
| 19 | `leads.status` tinha duas CHECKs ativas e só a nova aceitava `archived`: arquivar lead era impossível, e o estado nunca chegou à tela | **Corrigido** | #122 |
| 20 | Busca semântica hidratava os ids pedindo a página 1 de `search_products` (teto de 60): funcionava só porque o catálogo tem 12 produtos | **Corrigido** | #122 |
| 10 | Campos de especificação do produto (material, dimensões, cores, pedido mínimo, prazo) | **Descartado** — falso positivo: estão renderizados na página do produto, no comparador e na pré-visualização de moderação |

### Segunda rodada — policies de escrita e parâmetros de RPC

Depois de fechar os 16, varri de novo pelas duas dimensões que mais tinham
rendido, agora de forma exaustiva em vez de amostral:

- **28 policies de escrita** (INSERT/UPDATE/DELETE, fora as de admin) em todas
  as tabelas de `public`, cada uma confrontada com o caminho real de escrita da
  interface. Resultado: 27 têm tela; só `lead_notes | UPDATE` não tinha
  (achado 17). As quatro que pareciam suspeitas foram conferidas uma a uma e
  têm caminho: `leads | UPDATE` (patch de status em `painel.leads.tsx`),
  `messages | UPDATE` (marca lido), `notifications | UPDATE`/`DELETE`
  (`use-notifications.ts`).
- **29 RPCs chamáveis** com parâmetro, comparando a assinatura do banco com o
  que cada `.rpc()` do cliente de fato passa. `search_products` passa os 14
  parâmetros. `search_companies` deixava `_state` e `_city` de fora
  (achado 18). As demais conferem.

### Terceira rodada — enums, valores de CHECK e invariantes de visibilidade

- **4 enums** e **6 CHECKs de lista** (`status`, `kind`, `plan`) confrontados com
  o que o código produz e consome. Daí saiu o achado 19: `leads.status` com duas
  CHECKs ativas, só a nova aceitando `archived`. CHECKs valem em CONJUNTO, então
  o valor acrescentado em 16/07/2026 era impossível de gravar — provado ao vivo
  com `23514 ... violates check constraint "leads_status_check"`, revertido.
- **Invariante de visibilidade** (empresa suspensa some do portal público)
  conferido em todas as RPCs de catálogo: `search_companies`, `search_products`,
  `get_company_stats`, `compare_suppliers_by_category` e `suggest_search_terms`
  filtram `approved`. `match_products` não filtra — e isso é **proposital**:
  quem resolve a visibilidade é a hidratação, pela RPC pública. Mas a hidratação
  pedia a página 1 e cruzava os ids depois, com teto de 60 por página (achado
  20): funciona hoje só porque a base tem 12 produtos.

> Segunda lição da varredura: "funciona em produção" não prova que está certo.
> Prova que o dado de hoje ainda não chegou no limite. Nos dois achados desta
> rodada o código estava errado desde o primeiro dia e esperando crescimento.

### Guardas de regressão acrescentadas

- `{m,n}` com `n > 255` em qualquer migration nova reprova o commit (a de 2026-07
  fica excluída: migration aplicada não se edita, e os seis CHECKs dela já foram
  derrubados e recriados).
- Nenhuma migration posterior pode reintroduzir `NOT NULL` em `messages.body`.
- O chat não pode voltar a enviar string vazia no lugar de `NULL`.
- Nenhuma tabela/coluna pode ficar com duas CHECKs de lista de valores ao mesmo
  tempo. A guarda replica o histórico das migrations aplicando os eventos na
  ORDEM DO TEXTO (a primeira versão aplicava todos os `ADD` antes dos `DROP` e
  não pegava o bug, porque a migration de 16/07 derruba antes de acrescentar) e
  foi conferida nos dois sentidos: passa com a correção, e sem ela acusa
  `leads.status: leads_status_check + leads_status_chk`.

### Pendência

As migrations `20261218030000`, `20261218040000`, `20261218050000`,
`20261218060000`, `20261218070000` e `20261218080000` **ainda não foram aplicadas
em produção**: o classificador de segurança da própria ferramenta barra
`DROP CONSTRAINT` e `DROP FUNCTION`, e a aplicação precisa da autorização do
dono. Até lá, as correções de banco estão versionadas mas não valendo em
produção.

### Ordem de merge dos cinco PRs — conferida byte a byte

As cinco branches não formam uma cadeia de ancestralidade (`git merge-base
--is-ancestor` só confirma `#119 → #120`; as demais divergiram quando cada uma
recebeu seu próprio commit de correção do passo Lint). Isso levanta a pergunta
que importa: mesclar uma pode desfazer o trabalho de outra?

Não pode. A conferência foi feita em três níveis:

1. **Divergência é só acréscimo.** Em cada arquivo compartilhado, a versão de
   `#122` contém a de `#121`, que contém a de `#120`, que contém a de `#119`,
   mais linhas novas. `src/lib/schema-guards.test.ts` de `#120` para `#122`:
   `153 insertions(+), 0 deletions(-)`. Nenhuma linha some em nenhum par.
2. **Merge sequencial real, não inferido.** Numa branch local descartável
   (`_simula_merge`, nunca empurrada), a partir de `origin/main`, as cinco
   foram mescladas na ordem `#119 → #120 → #121 → #122 → #118`: **as cinco
   limpas, zero conflito**. A árvore resultante é **idêntica byte a byte** à de
   `#122` em `src/` e `supabase/` (`git diff --name-only` vazio), e carrega as
   sete migrations `20261218020000` a `20261218080000`.
3. **O estado combinado passa.** Sobre essa árvore mesclada: `tsc --noEmit`
   limpo, `eslint .` com 0 erros (6 avisos `react-refresh` pré-existentes em
   `components/ui`) e **597/597 testes em 41 arquivos**. A CI prova cada PR
   isoladamente; isto prova o resultado de mesclar as cinco.

> Consequência prática para quem vai clicar em mesclar: como `#122` é
> superconjunto do conteúdo das outras três, mesclá-la sozinha já leva tudo para
> a `main`. Mas o GitHub não vai fechar `#119`, `#120` e `#121` automaticamente
> (não são ancestrais), e elas ficariam abertas sem nada a acrescentar. O
> caminho limpo é mesclar na ordem acima.
