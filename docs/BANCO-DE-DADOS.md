# Banco de dados

Projeto Supabase: **`styrwgbaiexckidrmnha`** (organização `Promo | TI02`,
região `us-east-2`). O schema inteiro é reproduzível a partir de
`supabase/migrations/`. Estar registrada em
`supabase_migrations.schema_migrations` n?o prova que o SQL rodou: a prova ?
o objeto no banco (ver `AGENTS.md`, "Migration marcada como aplicada n?o prova
que o SQL rodou").

## Tamanho do sistema

<!-- docs-numeros:inicio -->
<!-- gerado por `npm run docs:numeros`; nao editar a mao -->

| Item | Quantidade |
| --- | --- |
| Migrations (`supabase/migrations/*.sql`) | 181 |
| Arquivos de teste (`src/**/*.test.ts(x)`) | 75 |
| Modulos de logica (`src/lib/*.ts(x)`, sem testes) | 57 |
| Hooks (`src/hooks/use-*.ts(x)`) | 12 |

<!-- docs-numeros:fim -->

## Tabelas (32)

**Catálogo e empresas**
`companies`, `products`, `product_images`, `product_price_tiers`,
`product_variants`, `categories`

**Taxonomia e vitrines**
`facet_axes`, `facet_terms`, `product_facets`, `facet_counts_state`,
`commemorative_dates`, `product_commemorative_dates`, `kits`, `kit_items`

**Demanda**
`leads`, `lead_notes`, `quote_cart_items`, `product_questions`,
`company_reviews`, `favorites`

**Conversas**
`conversations`, `messages`, `message_reactions`, `notifications`

**Observabilidade e operação**
`product_views`, `web_vitals_events`, `web_vitals_daily`,
`audit_log`, `security_events`, `storage_cleanup_queue`, `user_roles`,
`product_embeddings`

Duas materialized views: `mv_company_stats` (cron a cada 30 min) e
`mv_facet_term_counts` (cron `refresh-facet-term-counts`, a cada 2 min — alimenta
os selos "N produtos" dos hubs de faceta). Uma view comum, `v_slow_queries`,
lida pela RPC `get_slow_queries(...)` em `/painel/admin/observabilidade`.

## O modelo de autorização, em três camadas

Entender esta separação evita a maior parte dos bugs já encontrados.

### 1. GRANT de tabela e de coluna

RLS **não basta**: o Postgres exige também o `GRANT`. E em `companies` o grant
para o papel `anon` é **por coluna** — uma lista branca de 21 colunas que deixa
`cnpj`, `owner_id` e `rejection_reason` de fora.

> Consequência prática: **nunca use `select("*")` em `companies` numa consulta
> pública.** O PostgREST pede todas as colunas e o Postgres recusa a consulta
> inteira com `42501 permission denied for table companies`. Foi exatamente o
> que derrubava `/empresa/<slug>` com HTTP 500.

### 2. Policies de RLS (91 em `public`)

As policies **se somam**. Um usuário logado que seja dono de empresa casa com a
policy pública _e_ com a do dono. Por isso a consulta da aplicação precisa do
filtro explícito do que ela quer mostrar:

> `homeRecentProductsQO` não filtrava `moderation_status`. A policy pública
> exige `approved`, mas a do dono não — então o dono via o próprio produto
> pendente na vitrine pública da home.

Pontos a lembrar:

- `companies`: leitura pública só de `status = 'approved'`, e isso vale para
  `anon` **e** `authenticated`. Logo, buscar "a minha empresa" sem filtrar por
  `owner_id` e usando `maybeSingle()` **quebra** quando existem 2+ empresas
  aprovadas (erro `PGRST116`). Use o hook `useMyCompany`.
- `products`: leitura pública exige `is_active`, `deleted_at IS NULL`,
  `moderation_status = 'approved'` e empresa aprovada.
- Tabelas de dado privado (`leads`, `messages`, `notifications`, `favorites`,
  `user_roles`, `audit_log`, `security_events`...) não devolvem
  linha alguma para `anon`. Isso é verificado por
  `src/lib/rls-contract.test.ts`, que bate no PostgREST real.

### 3. Triggers de guarda

Policies dizem **quais linhas**; guardas dizem **quais colunas** o dono pode
mudar. Duas, as duas `SECURITY DEFINER` com `search_path` fixo:

- `companies_guard_owner_update` — o dono não altera `status`,
  `rejection_reason`, `owner_id`, `slug`, `plan` nem `featured_until`.
- `products_guard_owner_update` — o dono não altera `moderation_status`,
  `moderation_reason`, `moderated_by`, `moderated_at` nem `company_id`.

> Regra de ouro: **coluna nova com significado comercial ou de moderação precisa
> entrar na guarda na mesma migration.** `plan` e `featured_until` foram
> adicionados depois e ficaram de fora por meses — qualquer dono podia se
> promover a `premium` com um UPDATE. `src/lib/schema-guards.test.ts` passa a
> falhar se isso se repetir.

### Como o dono "reenvia" algo que a guarda bloqueia

Pela porta estreita, nunca afrouxando a guarda:

- `request_product_remoderation(_product_id)` — só `rejected` → `pending`.
- `request_company_remoderation()` — só `rejected` → `pending`.

Nenhuma das duas tem caminho para `approved`.

## Funções e RPCs principais

| RPC                                            | Para quê                                                                                                                                                        |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_products(...)`                         | Busca com filtros, facetas e paginação (fonte única de `/buscar`)                                                                                               |
| `search_companies(...)`                        | Busca difusa de empresas, paginada, com contagem de produtos e ordenação por plano. Usada por `/empresas`                                                       |
| `facet_term_counts(...)`                       | Contagem por termo de faceta (alimenta sitemap e ordenação)                                                                                                     |
| `get_company_stats(_slug)`                     | KPIs da empresa, lendo a materialized view                                                                                                                      |
| `get_company_daily_series(_company_id, _days)` | Série diária de visualizações e leads da empresa (dono ou admin)                                                                                                |
| `get_admin_daily_series(_days)`                | Série diária de leads e produtos novos, para o dashboard admin                                                                                                  |
| `request_product_remoderation(_product_id)`    | Dono devolve produto rejeitado à fila (só `rejected` -> `pending`)                                                                                              |
| `request_company_remoderation()`               | Idem, para a própria empresa                                                                                                                                    |
| `cron_ping_indexnow(_base_url)`                | Dispara a notificação de indexação via `pg_net` (job `indexnow-daily`)                                                                                          |
| `cron_reindex_embeddings()`                    | Chama o hook `EMBEDDINGS_HOOK_SECRET` via `pg_net` e reindexa os embeddings (job `embeddings-reindex-daily`)                                                   |
| `submit_quote_cart(...)`                       | Fecha o carrinho em leads, uma por empresa                                                                                                                      |
| `start_conversation(...)`                      | Abre conversa comprador × empresa                                                                                                                               |
| `mark_leads_read(_ids)`                        | Marca leads como lidos; a tela `/painel/leads` é a única chamadora                                                                                             |
| `match_products(...)`                          | Busca vetorial sobre `product_embeddings`, concluída (embedding lexical, sem custo de API)                                                                       |
| `has_role(uid, role)`                          | Base de toda policy de admin                                                                                                                                    |
| `admin_list_user_roles()`                      | Lista usuários e papéis para `/painel/admin/usuarios`                                                                                                          |
| `admin_set_user_role(...)`                     | Concede/revoga papel (`user_roles` sem escrita direta pelo cliente)                                                                                            |
| `compare_suppliers_by_category(...)`           | Compara fornecedores por categoria em `/fornecedores/<slug>`                                                                                                    |
| `get_company_rating(...)`                      | Nota média da empresa em `/fornecedores/<slug>` e no card de avaliações                                                                                          |
| `suggest_product_facets(...)`                  | Sugestão de facetas no formulário de produto                                                                                                                    |
| `suggest_search_terms(...)`                    | Autocomplete da busca                                                                                                     |
| `get_cron_health(_limit)`                      | Histórico real dos jobs, lido de `cron.job_run_details`                                                                                                        |
| `get_cron_problems()`                          | Diagnóstico por job (mesma fonte do `cron_watchdog`)                                                                                                           |
| `get_slow_queries(_limit)`                     | Top consultas lentas, lendo `extensions.pg_stat_statements` (a view `v_slow_queries` existe mas n?o tem leitor no c?digo; remo??o recomendada, em migration pr?pria com o dono)                                                                                                            |
| `get_security_events(...)`                     | Eventos de segurança para `/painel/admin/observabilidade`                                                                                                      |
| `admin_storage_cleanup_queue_stats()`          | Estado da fila `storage_cleanup_queue`, que não tem policy para `authenticated`                                                                                 |
| `admin_facet_counts_state()`                   | Estado da fila `facet_counts_state`, idem                                                                                                                      |
| `get_admin_views_series(_days)`                 | Audiência diária de `product_views` para o gráfico do dashboard admin                                  |
| `get_admin_lead_ranking(_days, _limit)`         | Top empresas/produtos por lead **no servidor** (antes o navegador contava sobre 5.000 linhas baixadas) |
| `get_admin_top_product_views(_days, _limit)`    | Top produtos por audiência na janela; base de `/painel/admin/produtos`                                 |
| `get_company_view_series(_company_id, _days)`   | Série de audiência de uma empresa no detalhe do admin                                                  |
| `get_company_product_views(_company_id, _days)` | Audiência por produto da empresa, com janela (detalhe do admin)                                        |
| `get_my_company_product_views(_days)`           | Audiência por produto da **própria** empresa, com janela — `/painel/produtos` e a edição do produto    |
| `reset_query_stats()`                           | Zera `pg_stat_statements`, botão de `/painel/admin/observabilidade`                                    |

## Storage

Quatro buckets, **todos privados**, servidos pelo proxy `/i/` (a allow-list da rota
`src/routes/i.$.ts` tem os tr?s de imagem):

| Bucket             | Limite | Tipos                      |
| ------------------ | ------ | -------------------------- |
| `product-images`   | 5 MB   | jpeg, png, webp, avif, gif |
| `company-assets`   | 5 MB   | jpeg, png, webp, avif, gif |
| `kit-assets`       | 5 MB   | jpeg, png, webp, avif, gif |
| `chat-attachments` | 10 MB  | jpeg, png, webp, gif, pdf  |

Os limites espelham o que o cliente valida (`src/lib/portal.ts` e
`painel.mensagens.$id.tsx`), para a rejeição acontecer antes do upload com
mensagem boa — e o storage ser a segunda barreira.

> Até 02/12/2026 **nenhuma migration criava bucket**: existiam só porque alguém
> os criou à mão no painel, sem limite algum. Num banco novo o schema subia
> "sem erro" e todo upload falhava. `schema-guards.test.ts` agora exige que todo
> bucket citado em policy seja criado por migration.

## Realtime

Assinaturas `postgres_changes` no app: `notifications`, `conversations`,
`messages`, `message_reactions`, `leads`.

Para funcionar, a tabela precisa de **duas** coisas: estar na publicação
`supabase_realtime` **e** ter `REPLICA IDENTITY FULL` (necessário para filtro
por coluna). Faltando a publicação, o `.subscribe()` conecta, não dá erro, e
nada chega.

> Três das cinco estavam fora da publicação — o chat interno não tinha tempo
> real. Há teste que lê as tabelas assinadas no código e exige as duas coisas.

## Tarefas agendadas (pg_cron)

Jobs agendados pelas migrations (a lista ? a do reposit?rio; o estado `active`
de cada um s? se confere em `cron.job`, em leitura no banco):

- **Ativos:** `expire-conversation-mutes` (1 min), `refresh-facet-term-counts`
  (a cada 2 min ? a agenda de 10 min foi substitu?da), `cron-watchdog` (15 min),
  `company-stats-refresh` / `refresh_company_stats_job` (30 min),
  `web-vitals-rollup-daily` (02:00), `cron-history-purge-daily` (03:00),
  `indexnow-daily` (04:20), `embeddings-reindex-daily` (04:40),
  `notifications_purge_job` (domingos 04:10), `security-events-purge-weekly`
  (domingos 03:15), `product-views-purge-weekly` (domingos 03:30),
  `audit-log-purge-monthly` (dia 1, 04:00).
- **Pausados pela `20261226210000_pausa_rotinas_de_expurgo.sql`** (expurgo de
  hist?rico): `audit-log-purge-monthly`, `leads_purge_job`,
  `product-views-daily-purge`, `security_events_purge_job`. Os de arquivo foram
  religados pela `20261227200000_religa_limpeza_de_arquivo.sql`:
  `storage-cleanup-worker` (5 min), `storage-purge-orphans-product-images`
  (domingos 04:35), `storage-purge-orphans-company-assets` (domingos 04:50),
  `storage-purge-kit-assets` (domingos 05:05) e `storage-purge-chat-attachments`
  (domingos 05:20) ? a religi?o s? vale se a migration foi aplicada; confira
  `active` em `cron.job`.

Agendas originais das rotinas antigas (UTC), at? a leitura do `cron.job`:

`expire-conversation-mutes` (1 min), `refresh-facet-term-counts` (2 min),
`storage-cleanup-worker` (5 min), `cron-watchdog` (15 min),
`company-stats-refresh` (30 min), `web-vitals-rollup-daily` (02:00),
`cron-history-purge-daily` (03:00), `product-views-daily-purge` (03:30),
`indexnow-daily` (04:20), `embeddings-reindex-daily` (04:40),
`security_events_purge_job` (domingos 04:00),
`storage-purge-orphans-product-images` (domingos 04:35),
`storage-purge-orphans-company-assets` (domingos 04:50),
`leads_purge_job` (dia 1, 03:45), `audit-log-purge-monthly` (dia 1, 04:00).

> `indexnow-daily` foi criado em 02/12/2026. Até então NÃO havia job para o
> IndexNow, apesar de o endpoint dizer "chamado por pg_cron" — a notificação de
> indexação nunca rodou. `embeddings-reindex-daily` (11/12/2026) e os dois
> `storage-purge-orphans-*` (08/12/2026) entraram depois.
>
> Não existe tabela `cron_job_history`. O histórico real de execução é o do
> próprio pg_cron, em `cron.job_run_details`, exposto pela RPC
> `get_cron_health(...)`. A reten??o ? **por frequ?ncia** (migration
> `20261227230000_retencao_do_historico_do_cron_por_frequencia.sql`):
> `cron_history_purge(30)` guarda **14 dias** dos jobs que rodam de minuto em
> minuto (`expire-conversation-mutes`, `refresh-facet-term-counts`,
> `cron-watchdog`) e **30 dias** do resto.
> O monitoramento é feito por `cron_problems()` → `get_cron_problems()` →
> `cron_watchdog()`, que deduplica por 6 h, grava em `security_events`
> (`event_type = 'cron_' || problema`) e notifica todos os admins com link para
> `/painel/admin/observabilidade`.

## Trabalhar com migrations

1. Criar `supabase/migrations/<timestamp>_<descricao>.sql`.
2. Aplicar no banco e **registrar a versão** em
   `supabase_migrations.schema_migrations` — senão a ferramenta tenta reaplicar.
3. Rodar `npx vitest run src/lib/schema-guards.test.ts`, que faz lint estático
   das migrations (guardas, RLS em toda tabela, buckets, realtime, slug).
4. Conferir no banco que a mudança surtiu efeito. O arquivo existir não prova
   nada: antes de 02/12 havia 7 migrations no repo que não estavam no banco.
