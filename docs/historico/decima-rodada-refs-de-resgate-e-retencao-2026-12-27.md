## Décima rodada — as refs de resgate, e a retenção que já existia

Três pendências de sessões anteriores foram fechadas em 26/12. Duas delas não
precisavam de código: o trabalho já estava feito, só não estava escrito em lugar
nenhum.

### 1. As 206 refs de resgate — zero trabalho perdido

As refs de resgate (`refs/autosave/*`, `refs/autosave-conferido/*`,
`refs/autosave-bloqueado/*`, `refs/prhead/*`) prendem cópia do trabalho de outros
agentes e **vivem só no clone de cada máquina**. Nenhum workflow as vê.

A conferência vinha sendo feita à mão. Medido neste clone: **206 refs, 275
arquivos adicionados**, dos quais **4 não têm o mesmo caminho na `main`** — e os
4 são falso positivo, porque o conteúdo foi reconciliado sob outro nome:

- `20261202150000_storage_rls_por_objeto.sql` → `20261206120000_` (idêntico:
  `storage_object_is_public` aparece 5×)
- `20261202160000_featured_until_ordenacao.sql` → `20261206120100_`
- `20261202170000_quote_cart_customer_notes.sql` →
  `20261218110000_resgata_limite_customer_notes.sql`
- `src/lib/supabase-env.ts` + `.test.ts` →
  `src/integrations/supabase/env.server.ts`

As três migrations foram reconciliadas em
`20261206120300_reconcilia_150000_160000.sql`, um dia depois de serem aplicadas
direto em produção sem estarem no repo. Confirmação de que o schema está íntegro:
**166 migrations no repositório, 166 registradas em produção, casamento 1:1**, e
nenhuma órfã de cada lado.

**A lição:** comparar por **nome de arquivo** dá falso positivo em todo caso em
que o arquivo foi renomeado. Comparar por **conteúdo** (o hash do blob existe na
`main` em algum caminho?) resolve. É o que o `scripts/vigia-refs.mjs` faz agora,
sem intervenção humana.

### 2. A retenção do `security_events` não precisava ser criada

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
### Limpeza de arquivo x limpeza de histórico (medido em 27/12/2026)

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

### Medição de órfãos por bucket — 27/12/2026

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
### Deploy do Vercel destravado — 27/12/2026

A producao ficou congelada em `3e0586a` (07/12) por vinte dias: apos o merge de cada PR a
`main` andava mas o site nao. Medido em 27/12/2026 pela API do Vercel, o projeto voltou a
publicar sozinho:

| Deploy | Estado | Commit | Hora |
| --- | --- | --- | --- |
| `brindes-web-v1-fw6oylgrt` | **READY (producao)** | `e6c9800` (a `main`) | 18:11 |
| `brindes-web-v1-51ivllfmu` | READY | `10b8467` | 17:37 |
| `brindes-web-v1-hx2e50vdc` | READY | `1207475` | 17:04 |

Tres builds seguidos a partir de `main`, todos READY, o ultimo no commit atual — o deploy
automatico por push voltou a funcionar. Verificado tambem `https://brindes-web-v1.vercel.app/`
responde **200** e o build correspondente a `e6c9800` responde 200 no dominio de preview.

> Consequencia pratica: a partir daqui, merge na `main` = producao. Antes, o merge nao chegava

### Vigia de tarefas agendadas: medição que fechou a PR #184 (27/12/2026)

A PR #184 propunha trocar o `DISTINCT ON` de `cron_problems()` por um `LATERAL` por job, com o
índice `(jobid, start_time DESC)` em `cron.job_run_details` como condição. O índice não é
criável por quem aplica as migrations: a tabela pertence a `supabase_admin` e o papel atual não
é dono dela nem tem `CREATE` no schema `cron` (`42501: must be owner of table
job_run_details`). A PR ficou portanto dependendo de uma ação no painel.

Medido em Postgres descartável, com as 18 tarefas reais e **77.765 linhas** de histórico (o
volume de produção naquele dia), tempo de `cron_problems()` inteira:

| Versão | Tempo por chamada |
| --- | --- |
| em produção até a #188 | **68–95 ms** (média 82) |
| só o `LATERAL` por job, sem índice (o que a #184 trazia) | **556–586 ms** |
| #188 (varredura das últimas execuções, `LATERAL` só na memória) | **17–32 ms** (média 27) |

O número do cabeçalho da #184 para o mesmo caso (377,9 ms) estava subestimado pela metade. A
conclusão prática mudou: **a migração do `LATERAL` por job não pode ir sozinha** — ela é 8×
pior sem o índice, e o índice pode nunca existir. A PR foi fechada com essa medição; a branch
ficou arquivada na tag `arquivo/2026-12-27/pr184-cron-problems-lateral`.

A #188 resolveu o mesmo problema sem depender do índice: em vez de 18 varreduras completas, faz
**uma** varredura limitada às execuções recentes (a mais antiga entre as últimas *N* linhas, com
*N* = número de jobs), e o `DISTINCT ON` roda sobre ~20 linhas em memória. Nenhum índice novo.

O `LATERAL` por job continua sendo a solução definitiva **se** o índice for criado pelo painel
(SQL Editor):

```sql
CREATE INDEX IF NOT EXISTS job_run_details_jobid_start_idx
    ON cron.job_run_details (jobid, start_time DESC);
ANALYZE cron.job_run_details;
```

Com o índice, a #188 herda o ganho sem alteração nenhuma. Sem ele, a #188 já entrega 3× o que
havia antes.

> Lição: uma otimização que depende de privilégio que ninguém tem é uma otimização que não
> existe. Medir a alternativa que **não** depende do privilégio evita travar a entrega.
### O bug que a própria otimização criou: o corte sem folga (27/12/2026)

A #188 encurtou a varredura de `cron_problems()` limitando-a às **N linhas mais recentes** de
`cron.job_run_details`, com *N* = número de jobs (18). O raciocínio era: com *N* jobs, as *N*
execuções mais recentes cobrem uma de cada. A premissa está errada quando a frequência não é
uniforme.

Medido em produção: `expire-conversation-mutes` roda a cada minuto e responde por **44.300** das
**79.230** linhas; `refresh-facet-term-counts` (2 min) por mais **16.000**. Juntas, 76% do
histórico. Consequência: as 18 linhas mais recentes eram **todas** desses dois jobs, e qualquer
tarefa de 30 minutos caía fora do recorte e era classificada como `never_ran`.

O sintoma em produção foi exatamente esse: `company-stats-refresh | never_ran`, sendo que a
tarefa tinha rodado 18 minutos antes e somava **1.477** execuções. Pior, o `cron-watchdog`
(15 min) se autoalarmava pelo mesmo motivo.

O ensaio no Postgres descartável **não pegou** o defeito porque a distribuição de histórico ali
era uniforme — o teste só vale quando reproduz a distribuição real.

Correção (`20261227240000_`, PR #191): o corte passou de `count(*)` para **`25 * count(*)`**,
com folga suficiente para que as tarefas lentas sempre apareçam entre as linhas recentes. Custo
medido no descartável com a distribuição de produção (64.952 linhas): **28,0 ms** com corte 18
contra **29,8 ms** com a folga — diferença dentro do ruído, o ganho da #188 preservado.

Prova da correção no descartável, com uma primeira visão de 30 dias atrás: corte 18 devolveu **7
alertas** (dois deles falsos, `company-stats-refresh` e `cron-watchdog`); com a folga, só os **5
genuínos**. Em produção, após aplicação, a rodada seguinte do watchdog gravou **0 eventos e 0
notificações**.

> Lição: todo corte por "as últimas *N* linhas" precisa de folga quando a frequência dos
> produtores é desigual. A distribuição de produção é parte do cenário de teste, não detalhe.

### 28/12/2026: a producao saiu do ar por pausa da Vercel, nao por codigo

Sintoma: `https://brindes-web-v1.vercel.app/` passou a devolver **503 em todas as rotas**
(`/`, `/sitemap.xml`, `/robots.txt`), de forma persistente. O corpo da resposta e
`The deployment is currently unavailable` e o cabecalho traz:

```
X-Vercel-Error: DEPLOYMENT_PAUSED
```

Nao havia deploy falhando nem commit ruim: a `main` estava em `0f27828`, com CI verde e
697 testes passando. O que aconteceu e que a **Vercel pausou o projeto**, situacao que se
resolve no painel da conta (faturamento em aberto ou deploy pausado manualmente) e **nao
por alteracao no repositorio**.

Por que registrar: um 503 generico faz o proximo agente procurar bug em codigo, migration
ou env var, e gastar horas num problema que nenhum commit resolve. Regra pratica para este
projeto:

1. `curl -s -i https://brindes-web-v1.vercel.app/` e leia o cabecalho;
2. se aparecer `X-Vercel-Error`, o problema e de plataforma — pare e chame o dono da conta;
3. so investigue codigo quando o 503 vier **sem** esse cabecalho (aí e o runtime).

Contexto: o mesmo projeto ja tinha ficado 20 dias sem publicar (07/12 a 27/12) pelo mesmo
motivo de conta. A recuperacao do deploy automatico foi registrada na secao anterior.
### 28/12/2026: varredura das 215 refs de resgate — zero trabalho perdido

As refs `autosave/` (115), `prhead/` (99) e `arquivo/` (1) guardam cópias de branches de
agentes anteriores. Uma varredura confirmou que **nenhuma delas tem trabalho exclusivo**:

- 215 refs, **215** commits fora da `main` (normal: o merge é por squash, então o histórico
  não é ancestral mesmo quando o conteúdo entrou);
- **205** refs "adicionam" arquivo que a `main` não tem pelo caminho;
- ao conferir arquivo por arquivo, os 7 caminhos que aparecem em todas são **3 substituições
  conscientes e 4 obsoletos**:

| Caminho nas refs | Situação hoje |
| --- | --- |
| `public/opensearch.xml` | virou rota `src/routes/opensearch[.]xml.ts`, usando `SITE_URL` |
| `public/security.txt` e `public/.well-known/security.txt` | viraram rota `src/routes/security[.]txt.ts` |
| `public/robots.txt` | virou rota dinâmica |
| `src/routes/sitemap-produtos.$page[.]xml.ts` | sucessora: `sitemap-produtos.{$page}[.]xml.ts` (chaves obrigatórias) |
| `supabase/functions/migrate-helper/index.ts` | auxiliar de migração, obsoleto depois do deploy pelo Vercel |
| `src/lib/sanitize.ts` | **nunca foi ligado**: ninguém importa, e os dois únicos `dangerouslySetInnerHTML` injetam CSS de tema e o nonce em JSON, sem HTML de usuário |

Por que isso importa: os quatro estáticos apontavam para `https://brinde-gallery.lovable.app`,
a origem antiga do Lovable, que responde 500. Recreá-los a partir da ref **pioraria** a
produção — o próprio `seo-arquivos.test.ts` cobra que `opensearch.xml` use URLs absolutas da
origem atual. O `src/lib/sanitize.ts` é um utilitário de DOMPurify cujo pacote
(`isomorphic-dompurify`) nem está instalado; recuperá-lo significa instalar dependência nova
para código sem uso.

Conclusão: as refs podem ficar como rede de segurança, mas **não contêm trabalho pendente**.
A próxima varredura pode partir de "conteúdo já conferido" em vez de refazer a análise.
