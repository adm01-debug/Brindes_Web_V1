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
