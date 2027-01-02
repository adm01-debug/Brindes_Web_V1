# Roadmap

Ordem de prioridade justificada. O que está em `AUDITORIA-2026-12.md` como
CORRIGIDO não aparece aqui. **Depende do dono** no topo; abaixo, só o que
continua aberto.

O diário de sessões do projeto (rodadas de varredura e fechamentos antigos,
que antes ocupavam a maior parte deste arquivo) está em
[`historico/`](./historico/), um arquivo por rodada, sem reescrita. Registro
de sessão novo vai para lá, não aqui.
# Roadmap

**Depende do dono** (a??es que s? ele faz ? lista ?nica tamb?m em [`SEGURANCA.md`](./SEGURANCA.md) e `docs/garimpo/`):

- **Rotacionar `service_role` e a senha do banco** (item 0.2) ? a chave nunca foi trocada.
- **Credencial do Google Cloud** para o provider OAuth nativo (item 2.7).
- **PAT permanente da Vercel** ? a API/CLI n?o cria token de longa dura??o; o deploy oficial ? o da integra??o Git.
- **Vercel pausada** ? produ??o responde 503 (`DEPLOYMENT_PAUSED`) at? o dono reverter no painel (faturamento do time `juca1`).
- **Revisar as tags `arquivo/`** ? agendado para **mar?o/2027** (item 0.8); hoje nenhuma tem conte?do exclusivo.

Abaixo, s? o que continua aberto. Tudo o que foi feito, agendado ou resolvido (se??es 0 a 3 e 5b antigas)
est? em [`historico/roadmap-0-a-3-concluido.md`](./historico/roadmap-0-a-3-concluido.md); as rodadas de
revis?o de produ??o ficam nos demais arquivos de [`historico/`](./historico/). Registro de sess?o novo vai
para l? ? este arquivo n?o volta a crescer.

> **2.7 Login Google** ? o caminho c?digo est? pronto; falta o dono habilitar o provider no Supabase com a
> credencial do Google Cloud. Texto completo em `historico/roadmap-0-a-3-concluido.md`.

> **D?vida menor (se??o 4)** ? ver abaixo; o que j? foi resolvido est? marcado ~~assim~~ e fica registrado
> no lugar, com a evid?ncia.

## Decisão registrada — retenção do `security_events` (26/12/2026)

Três pendências de sessões anteriores foram fechadas em 26/12. Duas delas não
precisavam de código: o trabalho já estava feito, só não estava escrito em lugar
nenhum.


A pendência dizia "o `security_events` acumula sem fim; definir retenção". Não era
o caso: `public.security_events_purge(_older_than_days int DEFAULT 180)` existe
desde julho (`20260716194104_...sql:181`), com `REVOKE` de
`PUBLIC`/`anon`/`authenticated` e `GRANT` só para `service_role`, e o job
`security_events_purge_job` roda aos domingos 04:00 apagando o que passou de 180
dias.

O que fazia parecer que nada era expurgado era o **volume falso**: dos 3.115
eventos existentes, **2.963 são `cron_failed` gerados por um bug** do
`cron_problems()` — ele classificava como falha o job que estava *rodando* no
instante da varredura. Corrigido em `20261226230000_`; a limpeza do histórico
está em `20261226233000_`. O crescimento de 27/08 a 26/12 foi de **1,2 MB**, com
99% de ruído.

Decisão registrada: **não criar retenção nova**. A de 180 dias já expressa
"guardar tudo, sempre auditável", tem janela maior que a de qualquer outra tabela
operacional e está desligada junto com os demais expurgos pela
`20261226210000_pausa_rotinas_de_expurgo.sql`. Criar outra seria duplicata.

A pausa de `20261226210000_` desligou 9 jobs de uma vez, e eles não são a mesma
coisa:

| Job | O que apaga | Tabela de negócio | Estado |
|---|---|---|---|
| `storage-cleanup-worker` (`*/5`) | arquivo da fila `storage_cleanup_queue` | nenhuma | pausado |
| `storage-purge-orphans-product-images` (dom 04:35) | arquivo sem `product_images` que aponte | intocada | pausado |
| `storage-purge-orphans-company-assets` (dom 04:50) | arquivo sem `companies.logo_url`/`banner_url` | intocada | pausado |
| `storage-purge-kit-assets` (dom 05:05) | arquivo sem `kits.cover_url` | intocada | pausado |
| `storage-purge-chat-attachments` (dom 05:20) | arquivo sem `messages.attachment_url` | intocada | pausado |
| `audit-log-purge-monthly` | **linha** de `audit_log` | — | pausado |
| `leads_purge_job` | **linha** de `leads` | — | pausado |
| `product-views-daily-purge` | **linha** de `product_views` | — | pausado |
| `security_events_purge_job` | **linha** de `security_events` | — | pausado |

Os cinco primeiros só removem **arquivo órfão do Storage**: todos têm
`NOT EXISTS` contra a tabela que deveria apontar para o arquivo e corte de 1 dia
em `created_at` (`storage_purge_orphans`, em
`20261218120000_limpeza_storage_volta_a_apagar.sql`). Não apagam linha de
negócio nenhuma. Os quatro últimos são os expurgos de histórico que a decisão
acima mantém pausados — e continuam.

Volume medido em produção em 27/12/2026, com os jobs pausados:

- `storage.objects`: **16 objetos** — 12 em `product-images`, 4 em `kit-assets`,
  0 em `chat-attachments`, 0 em `company-assets`;
- **todos os 16 têm referência** (1 cada) em `product_images`/`kits`: zero
  órfão acumulado até aqui;
- `storage_cleanup_queue`: **0 linhas**;
- `audit_log` com `action = 'storage_cleanup_gave_up'`: **0 linhas**.

Ou seja: a pausa não está criando lixo hoje. O risco é futuro — trocar a capa de
um kit ou apagar uma mensagem com anexo não apaga o arquivo, e nada mais varre.
Com o volume atual, o custo disso é de alguns kilobytes por ano.

**Pendência para o dono:** religar **só** os 5 jobs de arquivo exige alterar
`cron.job` em produção (DDL/agendamento), então não foi feito por conta própria.
O comando está no cabeçalho de `20261226210000_pausa_rotinas_de_expurgo.sql`:

```sql
SELECT cron.alter_job(jobid, active := true) FROM cron.job
 WHERE jobname IN ('storage-cleanup-worker',
                   'storage-purge-orphans-product-images',
                   'storage-purge-orphans-company-assets',
                   'storage-purge-kit-assets',
                   'storage-purge-chat-attachments');
```


Contagem anterior desta sessão atribuiu 4 órfãos a `kit-assets`. **Estava errada**: aplicou a
regra de `product-images` (cruzar com `product_images.url`) aos quatro buckets. Cada bucket
tem a sua própria referência — `companies.logo_url`/`banner_url`, `kits.cover_url`,
`messages.attachment_url` — e a varredura de `storage_purge_orphans` usa a certa em cada ramo.

Rodando a condição **exata** de cada ramo, em leitura, contra produção em 27/12/2026:

| Bucket | Objetos | Órfãos | Referência cruzada |
| --- | --- | --- | --- |
| `product-images` | 12 | 0 | `product_images.url` (12 linhas) |
| `company-assets` | 0 | 0 | `companies.logo_url`, `banner_url` |
| `kit-assets` | 4 | **0** | `kits.cover_url` (4 kits, 4 com capa, os nomes batem) |
| `chat-attachments` | 0 | 0 | `messages.attachment_url` |

Os 4 PNG de `kit-assets` (`boas-vindas`, `eventos-corporativos`, `fim-de-ano`, `sustentavel`)
são as capas dos 4 kits ativos. Religar a varredura **não** os apaga — se o resultado acima
tivesse sido 4, religar a limpeza teria destruído as capas e o hub `/kit/<slug>` voltaria ao
placeholder.

> Lição: "sem referência" só existe em relação a **uma** tabela. Reaproveitar o `NOT EXISTS`
> de um bucket para outro responde a pergunta errada, e a resposta errada aqui era destrutiva.

## 4. Dívida menor

- ~~**8 colunas de FK sem índice de suporte**~~ — **FEITO**: auditado em
  10/12/2026 (ver `AUDITORIA-2026-12.md`) e a migration
  `20261210090000_indices_fk_sem_cobertura.sql` **já está aplicada em
  produção**: a versão consta em `supabase_migrations.schema_migrations` e os
  8 índices existem em `pg_indexes`. A leitura pelo pooler
  (`aws-0-us-east-2.pooler.supabase.com`) funciona, e desde 12/12/2026 o
  Management API também (token de escopo de projeto em
  `00 - Supabase - Credenciais/Brindes_Web_V1.txt`; sem escopo de organização).
- ~~14 avisos de `react-refresh/only-export-components`~~ — **FEITO** (PR
  #52): 8 em código próprio corrigidos extraindo cada export não-componente
  para `@/lib/*`; os 6 restantes são padrão upstream do shadcn/ui
  (vendor, deixados como estão).
- ~~Dependência órfã `isomorphic-dompurify`~~ — **FEITO**: `sanitize.ts` foi
  removido em 02/12 e a dependência saiu do `package.json`; conferido em
  08/12/2026 (nenhuma ocorrência no manifesto nem em `src/`).
- ~~Aviso `Invalid param name "page.xml"`~~ — **FEITO**: a rota virou
  `sitemap-produtos.{$page}[.]xml.ts` e passou a validar `[1-9]\d*`, rejeitando
  `0.xml`/`007.xml`/`foo.xml` que antes degradavam para a 1ª fatia.
- ~~Fallback de imagem OG de produto é código morto~~ — **FEITO**: a segunda
  consulta passou a trazer a imagem do produto (`og.produto.$id.ts:63`), então o
  `path` é usado de verdade.
- ~~O teste de cobertura compara `robots.txt` por `startsWith`~~ — **FEITO**: o
  teste passou a avaliar curinga (`/*?*utm_`).
- ~~Associar mensagem de erro ao campo nos demais formulários~~ — **FEITO**
  (PR #12): pergunta de produto e avaliação passaram a marcar `aria-invalid` +
  `aria-describedby` com o erro inline (`role="alert"`). Lead e amostra já
  faziam; produto foi feito antes. Nos quatro, o erro deixa de ser só `toast`.
- **4 pares de índices idênticos** — medido em 11/12/2026 com
  `pg_get_indexdef`: `companies_owner_id_key` (UNIQUE, `owner_id`) ×
  `idx_companies_owner` (`owner_id`); `categories_slug_lower_uniq` ×
  `uq_categories_slug_lower` (ambos UNIQUE em `lower(slug)`);
  `idx_product_facets_term` × `idx_product_facets_term_product` (ambos
  `(term_id, product_id)`); `uq_product_price_tiers_product_min` (UNIQUE) ×
  `idx_product_price_tiers_product_qty` (ambos `(product_id, min_qty)`).
  Cada par custa escrita a mais em toda linha inserida e mais um plano no
  planejador. A migration `20261211200000_dropa_indices_redundantes.sql`
  derruba o membro não-UNIQUE ou o duplicado posterior de cada par — **PR #66
  mesclada e aplicada em produção em 11/12/2026**.
- ~~**`metrics_daily` congelada**~~ — **APAGADA em 12/12/2026** e aplicada em
  produção (`20261212140100_dropa_tabela_metrics_daily.sql`; `to_regclass`
  devolve `NULL`). Na véspera a decisão era mantê-la como arquivo histórico,
  mas a leitura linha a linha mostrou que ela não reconcilia com fonte nenhuma:
  135 linhas de 29/07 a 10/12, sendo que de 29/07 a 08/12 **todas** as colunas
  de empresa/produto estão em 0, e na linha de 05/09 `product_views` = 4.521
  contra 3 linhas reais na tabela crua. Não era histórico: era número
  inventado esperando alguém acreditar nele. O gráfico que ela justificaria já
  é calculado ao vivo por `get_admin_daily_series`, e o único histórico diário
  que o sistema mantém e lê é `web_vitals_daily`. Motivos completos no
  cabeçalho da migration.

## Vari?veis: a prova fica em OPERACAO.md (31/12/2026)

A tabela de vari?veis do projeto, com **quem l?, o que acontece sem ela e a data
e origem da confer?ncia**, mora em [`OPERACAO.md`](./OPERACAO.md), se??o
"Ambientes e credenciais". Qualquer veredito sobre vari?vel dado antes de
31/12/2026 sem essa fonte deve ser lido como n?o comprovado: status HTTP de
`/api/public/health` ou de `sitemap` n?o prova que a vari?vel est? ativa.

## Fila do dono — E160: contagem de produtos por categoria no banco

A migration `supabase/migrations/20270101100000_admin_category_product_counts.sql`
cria `public.admin_category_product_counts()` (STABLE, SECURITY INVOKER, EXECUTE
só para `authenticated` e `service_role`). Ela é nova e só de leitura: o site no
ar não a chama, então **aplicar antes de mergear a E161 é seguro**. Aplicar com
`psql -v ON_ERROR_STOP=1 -f` pelo pooler e provar com
`select pg_get_functiondef('admin_category_product_counts'::regproc)` e
`select has_function_privilege('anon', 'admin_category_product_counts()', 'execute')` (false).
Volta: `scripts/sql/contagem-categoria/volta.sql`. Produção: **NÃO VERIFICADO** (aguarda o dono testar/sim).
