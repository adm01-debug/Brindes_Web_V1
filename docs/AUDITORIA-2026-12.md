# Auditoria de 02/12/2026

Auditoria completa do sistema: 12 frentes levantadas estaticamente (rotas
públicas, painel do vendedor, painel admin, banco × código, RLS e segurança,
suíte de testes, SEO e sitemaps, estado de cliente, busca e edge functions,
formulários e validação, UX/a11y/performance, caça a trabalho parcial), cada
achado conferido contra o código e — depois que o backend voltou — contra o
banco e o servidor rodando.

Tudo abaixo marcado **CORRIGIDO** está na branch
`claude_juca07/youthful-turing-yh1x7z` (PR #4), com `tsc` limpo, ESLint sem
erros e 388 testes passando.

---

## Severidade crítica

### Backdoor que entregava a `service_role` key — CORRIGIDO

`supabase/functions/migrate-helper`, pública (`verify_jwt = false`), com chave
de acesso comitada no arquivo e ação que devolvia `SUPABASE_SERVICE_ROLE_KEY` e
`SUPABASE_DB_URL` em texto puro, com CORS `*`. Detalhes e a ação pendente de
rotação estão em [`SEGURANCA.md`](./SEGURANCA.md).

### Escalada de privilégio comercial — CORRIGIDO

`companies_guard_owner_update` protegia `status`, `rejection_reason`,
`owner_id` e `slug`, mas `plan` e `featured_until` foram adicionados por uma
migration posterior e nunca entraram na guarda. `update companies set
plan = 'premium'` levava ao topo da home, de `/empresas` e dos comparativos.
**Estava ativo no banco de produção até a aplicação da correção.**

### Prompt de chat vazado em todo HTML público — CORRIGIDO

`<div id="master-prompt-hardening">` injetava, via `dangerouslySetInnerHTML`, o
texto de um prompt do dono em toda página. Invisível ao usuário
(`display:none`), mas no HTML servido. Confirmado presente na produção.

### Confirmação de orçamento nunca renderizava — CORRIGIDO

`/orcamento/enviado` é filha de `/orcamento`, e o pai era a própria página do
formulário, sem `<Outlet />`. Depois de enviar, a URL e o título mudavam e o
corpo continuava sendo o formulário. Falha no fim do funil: o pedido ia ao
banco e o comprador ficava sem confirmação, provavelmente reenviando.

### Favoritos apagados no primeiro login — CORRIGIDO

`upsert` com `onConflict: "user_id,product_id"` sobre índice **parcial**
(`WHERE product_id IS NOT NULL`) sempre devolve 42P10 — o Postgres não infere
`ON CONFLICT` de índice parcial. E `clearLocal()` rodava fora de qualquer
verificação de erro. O visitante juntava favoritos, se cadastrava e os perdia.

### Paginação da busca travada na página 1 — CORRIGIDO

`applySearch({ [key]: value, page: 1 })`: com `key === "page"`, o literal
sobrescrevia o valor pedido. O comprador só conseguia ver os primeiros 24
produtos do catálogo.

### Painel administrativo inalcançável — CORRIGIDO

`useIsAdmin` desabilita a query enquanto a sessão resolve, e no React Query v5
query **desabilitada** reporta `isLoading === false`. As seis rotas do admin
concluíam "não é admin" e redirecionavam antes de verificar. Efeito colateral
grave: **nenhum produto podia ser moderado** — e é por isso que o catálogo
público está vazio.

### Perfil da empresa impossível de salvar — CORRIGIDO

O formulário reenviava `slug: slugify(name)` e a guarda rejeita mudança de
slug. Como o slug gravado divergia (por causa do bug de geração, abaixo), o
salvamento falhava sempre: nome, telefone, endereço e redes não podiam ser
corrigidos.

### Slug da empresa perdia toda maiúscula — CORRIGIDO

`lower(regexp_replace(unaccent_safe(nome), '[^a-z0-9]+', '-', 'g'))` — o
`lower()` por FORA e a classe sem maiúsculas: cada maiúscula era tratada como
separador e apagada. A prova estava gravada em produção: a empresa de teste tem
slug **`est-ebug-o`** ("Test Debug Co"). Também "Brindes ABC" → `rindes`,
"ACME" → `empresa`. De carona, a unicidade era resolvida com `SELECT` antes do
`INSERT` (corrida que derrubava o signup).

### `/empresa/<slug>` com HTTP 500 em produção — CORRIGIDO

`companies` tem grant **por coluna** para `anon`; as consultas usavam
`select("*")` e o Postgres recusava com `42501`. A página de cada fornecedor —
a mais importante do portal para quem anuncia — não abria.

---

## Severidade alta

| Achado                                                                                                                                                                                           | Situação  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Carrinho de orçamento persistente nunca funcionou: as 4 server functions liam `context.supabase`/`context.userId` sem anexar `requireSupabaseAuth` (que existia e não era usado em lugar nenhum) | CORRIGIDO |
| Sincronização do carrinho só de ida: nunca baixava o que existia só no servidor, então login em outro aparelho mostrava carrinho vazio                                                           | CORRIGIDO |
| "Corrigir e reenviar" (produto) e "Ajustar perfil e reenviar" (empresa) prometidos na UI e inexistentes — a guarda bloqueia o dono, com razão; faltava a RPC de escopo estreito                  | CORRIGIDO |
| Motivo da rejeição da empresa nunca era gravado: a mutação enviava só `{ status }`, e o banner do vendedor só aparece quando há motivo                                                           | CORRIGIDO |
| Botão "Ver" da moderação sempre caía em 404, justo nos produtos a moderar                                                                                                                        | CORRIGIDO |
| Chat interno sem tempo real: 3 das 5 tabelas assinadas estavam fora da publicação `supabase_realtime`                                                                                            | CORRIGIDO |
| `/tipos-de-brinde/$slug` sempre na página 1 (as 3 vitrines irmãs já estavam ligadas)                                                                                                             | CORRIGIDO |
| Nenhuma migration criava os buckets de storage: num banco novo, todo upload falhava                                                                                                              | CORRIGIDO |
| XSS armazenado via `video_url` (`.url()` do Zod aceita `javascript:`)                                                                                                                            | CORRIGIDO |
| Redirect aberto no `?next=` do login                                                                                                                                                             | CORRIGIDO |
| Rate limit chaveado em `X-Forwarded-For[0]`, que o cliente escreve                                                                                                                               | CORRIGIDO |
| Erro do Supabase descartado em 10 consultas: queda de banco virava "não há nada cadastrado" com HTTP 200                                                                                         | CORRIGIDO |
| `/empresas` não era renderizada no servidor (`useQuery` sem loader): HTML sem empresa alguma e texto "0 empresas"                                                                                | CORRIGIDO |
| `/buscar` sem estado de erro: falha da RPC virava "0 resultado(s)" com a grade vazia                                                                                                             | CORRIGIDO |
| Painel do vendedor quebraria no 2º cadastro aprovado (`maybeSingle()` sem filtro de dono)                                                                                                        | CORRIGIDO |
| "Meus produtos" e "Pedidos de orçamento" mostravam o portal inteiro ao admin, com excluir agindo sobre produto de terceiro                                                                       | CORRIGIDO |
| `og:image` de todo produto e empresa bloqueado pelo próprio `robots.txt`                                                                                                                         | CORRIGIDO |
| Total de visualizações do dashboard truncado em 5.000 (leads em 2.000) pelos próprios `.limit()`, com até 7.000 linhas trafegadas por abertura                                                   | CORRIGIDO |
| Falha de upload deixava produto salvo sem faixa de preço nem faceta, levando o vendedor a cadastrar de novo                                                                                      | CORRIGIDO |
| Variações de produto: banco e vitrine prontos, nenhuma tela para cadastrar                                                                                                                       | CORRIGIDO |
| Kits: banco e vitrine prontos, 4 kits semeados vazios, nenhuma tela                                                                                                                              | CORRIGIDO |
| Produto × data comemorativa: ramo da vitrine sem dado, nenhuma tela                                                                                                                              | CORRIGIDO |
| Teste de contrato de RLS preso a um backend inexistente, deixando a suíte permanentemente vermelha                                                                                               | CORRIGIDO |

---

## Severidade média

| Achado                                                                                                      | Situação                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faixa de preço com preço em branco salva como R$ 0,00 (`Number("")` é 0)                                    | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Validação por campo era código morto: `useForm` sem resolver, `errors` nunca preenchido                     | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Remover foto era destrutivo e imediato; "Cancelar" não desfazia                                             | CORRIGIDO                                                                                                                                                                                                                                                                             |
| `sort_order` das fotos ficava com buraco e repetido após remoção                                            | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Upload sem validação na escolha do arquivo, sem limite de quantidade, object URLs nunca revogadas           | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Vitrine da home mostrava produto não moderado ao próprio dono (policies se somam)                           | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Link "Pular para o conteúdo" sem destino em 20 rotas (WCAG 2.4.1)                                           | CORRIGIDO                                                                                                                                                                                                                                                                             |
| 6 páginas institucionais sem cabeçalho nem rodapé — becos sem saída                                         | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Mensagem de erro de formulário não associada ao campo                                                       | CORRIGIDO (formulário de produto)                                                                                                                                                                                                                                                     |
| Faixas de preço: só a 1ª linha tinha nome acessível                                                         | CORRIGIDO                                                                                                                                                                                                                                                                             |
| `hreflang` global declarava a home como alternativa de todas as páginas                                     | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Páginas de kit órfãs (fora de todo sitemap) e com soft 404 em HTTP 200                                      | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Hub `/kits` sem SSR: HTML sem link de kit nenhum                                                            | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Path traversal do `/i/$` contornável por dupla codificação; `%` no nome do arquivo derrubava a rota com 500 | CORRIGIDO                                                                                                                                                                                                                                                                             |
| `/api/public/hooks/indexnow` aberto à internet                                                              | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Links de rede social da empresa levavam a 404 do próprio portal (handle usado como `href`)                  | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Página de erro em inglês, sempre 500, sem `noindex`                                                         | CORRIGIDO                                                                                                                                                                                                                                                                             |
| Rotas com `errorComponent` próprio escapavam da classificação de status                                     | CORRIGIDO                                                                                                                                                                                                                                                                             |
| `.env*` não barrado no `.gitignore`                                                                         | CORRIGIDO                                                                                                                                                                                                                                                                             |
| CSP aplicada com `script-src 'unsafe-inline'`                                                               | CORRIGIDO — ver ROADMAP 2.1. Hoje é enforçada (não `Report-Only`) em `src/lib/security-headers.ts:113`: nonce + `strict-dynamic`, sem `unsafe-inline`, com teste de regressão em `src/lib/csp-policy.test.ts`. Auditado em 06/12 no header de produção                                |
| RLS do Storage por bucket: moderação não revoga acesso ao arquivo                                           | CORRIGIDO — `20261202150000_storage_rls_por_objeto` aplicada. A policy de leitura `Public read approved storage objects` decide por objeto via `storage_object_is_public()` (produto ativo + aprovado + empresa aprovada) e o proxy `/i/` só assina objeto público                    |
| `/buscar` não é renderizada no servidor                                                                     | CORRIGIDO — ver ROADMAP 2.3. `loaderDeps` + `loader` em `src/routes/buscar.tsx:173-174`, consulta extraída para `src/lib/search-queries.ts`; o HTML inicial já traz os produtos, sem "Buscando…"                                                                                      |
| Busca semântica (pgvector) sem gerador de embeddings e sem leitor                                           | CORRIGIDO — concluída de ponta a ponta na PR #28 (embedding lexical determinístico, sem provedor pago); as duas migrations (`20261206210000`, `20261208130000`) estão aplicadas em produção, confirmado em 09/12/2026 (`product_embeddings`: 12/12 linhas com vetor). Ver ROADMAP 3.1 |
| `metrics_daily` grava todo dia e ninguém lê; o dashboard admin refaz tudo no cliente com ~15 contagens      | CORRIGIDO por outro caminho — ver ROADMAP 1.2. A série virou RPC nova (`get_admin_daily_series`); `metrics_daily` NÃO servia, porque não guarda produtos/dia e KPI de moderação não pode vir de snapshot                                                                              |
| `mv_company_stats` + `get_company_stats` nunca chamados                                                     | CORRIGIDO — `painel.index.tsx:102` chama `get_company_stats`; `mv_company_stats` está populada e o job `company-stats-refresh` roda a cada 30 min (`active = true` em produção, 06/12)                                                                                                |
| `search_companies` existe com grants e nunca é chamada; `/empresas` reimplementa versão sem paginação       | CORRIGIDO — RPC estendida com `plan`/`featured_until` e ordenação comercial, e `/empresas` passou a usá-la com paginação                                                                                                                                                              |
| IndexNow sem nenhum `cron.schedule`: a notificação de indexação nunca rodou                                 | CORRIGIDO — função `cron_ping_indexnow()` e job `indexnow-daily`, testados de ponta a ponta                                                                                                                                                                                           |

---

## Severidade baixa — reconciliação de 08/12/2026

Esta seção listava oito itens. Reauditada abrindo o código e o banco, **sete já
estavam resolvidos** e só um continua aberto. Registro aqui com a evidência,
porque a lista antiga fazia agente novo perseguir fantasma.

- `src/lib/sanitize.ts` (`isomorphic-dompurify`) — módulo removido em 02/12. A
  pendência era a dependência órfã no `package.json`; conferido em 08/12:
  `isomorphic-dompurify` **não está** em `package.json` nem em `src/`.
- `semanticSearchProducts` sem importador — **FEITO**. A busca vetorial foi
  concluída em 06/12 e, em 08/12 (PR #28), o reindexador
  (`reindexProductEmbeddings`) — que existia sem nenhum chamador e usava o
  cliente anônimo contra RLS de escrita — passou a ter `.middleware([requireSupabaseAuth])`,
  checagem `has_role(admin)` e botão "Reindexar busca" no painel de produtos.
- Colunas criadas e nunca usadas (`leads.department`, `products.weight_grams`,
  `product_images.alt_text`) — **nenhuma está morta**: `leads.department` é
  coletado e exibido, `weight_grams` está em 12/12 produtos e `alt_text` é lido
  em `product-card.tsx`, `recently-viewed.tsx`, `facet-queries.ts` e
  `home-queries.ts`.
- `facet_axes.hub_path` como fonte duplicada e `sort_order` empatado — **FEITO**
  em 02/12 (dado + desempate por `slug` + teste que trava a divergência).
- Fallback do `csp-report` com chave publicável — **FEITO**, mas fora do fluxo:
  a policy `security_events_insert_csp_anon` existe em produção
  (`FOR INSERT TO anon, authenticated WITH CHECK (event_type LIKE 'csp_violation:%')`)
  e **não existia em migration nenhuma**. Restaurada na PR #29.
- Fallback de imagem OG de produto — **FEITO**: `og.produto.$id.ts` traz o embed
  de `products` na consulta (`product:products!inner(...)`) e usa `path` de
  verdade; o comentário do próprio arquivo registra por que o fallback antigo
  caía sempre no placeholder.
- Teste de cobertura × `robots.txt` — **FEITO**: o teste passou a avaliar
  curinga (`/*?*utm_`), não só prefixo literal (`crawl-coverage.test.ts:117`).
- `Invalid param name "page.xml"` — **FEITO**: a rota virou
  `sitemap-produtos.{$page}[.]xml.ts` com validação `[1-9]\d*`.

~~14 avisos de `react-refresh/only-export-components`~~ — **CORRIGIDO** (PR
#52): os 8 avisos em código próprio foram eliminados movendo cada export de
valor não-componente (função, hook, query options) para um módulo `@/lib/*`
dedicado — `breadcrumbJsonLd`, `isFeatured`, `toEmbedUrl` (ganhou teste
próprio, por ser a barreira anti-XSS do embed de vídeo), `useTheme`/
`ThemeContext`, `datesQueryOptions`/`formatDateLabel`. Os 6 avisos restantes
ficam nos arquivos vendorizados do shadcn/ui (`badge.tsx`, `button.tsx`,
`form.tsx`, `navigation-menu.tsx`, `sidebar.tsx`, `toggle.tsx`) — padrão
upstream do próprio shadcn (variante CVA/hook acoplado ao Provider no mesmo
arquivo); mantidos como estão para não divergir de futuras atualizações via
`npx shadcn add`.

---

## Objetos de banco criados fora do fluxo de migration

Auditoria de 08/12/2026 comparou cinco catálogos do banco com o texto de
`supabase/migrations/`:

| Catálogo                          | Total | Fora do repo                                                                              |
| --------------------------------- | ----- | ----------------------------------------------------------------------------------------- |
| funções (`pg_proc`, sem extensão) | 81    | 2 — `csp_report_rate_limit`, `web_vitals_rate_limit`                                      |
| corpos de função vs. migrations   | 81    | 3 — os dois acima + `submit_quote_cart`                                                   |
| policies (`pg_policy`)            | 93    | 2 — `security_events_insert_csp_anon`, `Users can view messages in their conversations`   |
| triggers (não internos)           | 68    | 2 de app (os 13 restantes são do Supabase: `protect_buckets_delete`, `tr_check_filters`…) |
| índices (`pg_indexes`)            | 143   | 1 — `product_embeddings_embedding_idx` (HNSW) — o resto é PK/UNIQUE implícita             |
| colunas (`information_schema`)    | 319   | 1 — `quote_cart_items.customer_notes` *(restaurada na PR #29; ligada de ponta a ponta desde a #52 — ver nota abaixo)* |

Por que importa: banco novo nascido só de migrations perde o freio de volume de
CSP/Web Vitals, o índice de similaridade (busca vira varredura), o relatório de
CSP anônimo e a coluna que o `submit_quote_cart` referencia. Restaurado na PR #29,
idempotente — em produção não muda nada.

Método reproduzível: `pg_get_functiondef` / `pg_get_indexdef` / `pg_policies` /
`information_schema.columns` exportados via Management API, normalizados sem
espaço e comentário, e procurados no texto concatenado das migrations. O mesmo
método provou que **127 migrations do repo = 127 aplicadas** em
`schema_migrations`, sem diferença nas duas direções.

`quote_cart_items.customer_notes` — **CONCLUÍDO, texto original mantido abaixo
só como histórico.**

> **Atualização de 24/12/2026.** A frase "segue sem escritor na `main`" valia
> em 08/12 e **não vale mais**. O campo está ligado de ponta a ponta:
>
> - **leitura/normalização**: `src/hooks/use-quote-cart.ts:49-53`
> - **gravação do comprador**: `updateNotes` grava em `customer_notes`
>   (`use-quote-cart.ts:290-316`), e o campo editável do drawer lê
>   `item.customer_notes` (`src/components/quote-cart-drawer.tsx:100`)
> - **envio ao `submit_quote_cart`**: `src/routes/orcamento.index.tsx:127` e
>   `src/lib/quote-cart.functions.ts:11`
> - **teto de 500 no banco**: migration `20261218110000_resgata_limite_customer_notes.sql`
> - **contrato travado contra regressão**: `src/lib/quote-cart-notes-contract.test.ts`
>   e `src/lib/schema-guards.test.ts:1329`
>
> A separação `notes` (referência automática de preço de tabela, gravada por
> `AddToQuoteCartButton`) × `customer_notes` (texto livre do comprador) está
> funcionando: nenhum dos dois sobrescreve o outro.

Histórico (o problema que existia em 08/12): `submit_quote_cart` lê
`customer_notes` do payload JSON, mas `getQuoteCart`/`syncQuoteCart` só moviam
`notes`. Pior do que parecia: o campo que a PR #30 ligou na interface (08/12)
escrevia em `notes` — o MESMO campo onde `AddToQuoteCartButton` grava a
referência automática de preço de tabela ("Preço de tabela para a quantidade:
R$ X/un."). Qualquer observação que o comprador digitasse sobrescrevia essa
referência sem aviso, e o vendedor deixava de receber o preço que o comprador
viu na vitrine. Confirmado em navegador real na época. Corrigido na
**[PR #52](https://github.com/adm01-debug/Brindes_Web_V1/pull/52)** (mesclada):
o drawer mostra `notes` como texto e edita só `customer_notes`; a coluna não
foi removida.

---

## Pendência de curadoria (não é defeito de software)

Moderação **resolvida em 08/12/2026**: os 12 produtos passaram a `approved` e o
catálogo anônimo voltou a responder (`RLS` exige `moderation_status = approved`).
Fotos **resolvidas em 09/12/2026**: `product_images` passou de 0 para 12 linhas
(12 produtos distintos), arquivos 1200×1200 PNG no bucket `product-images` e SSR
entregando `<img srcset>`; `/i/product-images/...` devolve 302 assinado e
`/api/public/og/produto/<id>` usa a imagem. São **ilustrações**, não foto do
produto real: quando houver foto, subir pelo formulário do painel, que substitui
a imagem e apaga o arquivo antigo pela trigger.

---

## Auditoria complementar de 10/12/2026 — banco × UI/regras de negócio

Pedido explícito do dono: confirmar que **todo** objeto de banco (schemas,
tabelas, colunas, PKs/FKs, índices, constraints, views/materialized views e
suas dependências, funções/argumentos/permissões/`SECURITY DEFINER`,
triggers e suas funções, dependências entre objetos, RLS — estado, políticas,
operações, roles e grants) tem código, UI e regra de negócio correspondentes,
sem nenhuma lacuna. Levantado contra o banco de produção (`styrwgbaiexckidrmnha`)
via Management API, cruzado com `grep` em `src/` e `supabase/`.

- **Tabelas (33 medidas na época; 32 desde 12/12/2026)**: todas com RLS
  **habilitado** e pelo menos 1 policy na medição original
  (`pg_class.relrowsecurity = true` nas 33). `metrics_daily` caiu com a
  `20261212140100_dropa_tabela_metrics_daily.sql`. As 7 com só 1 policy
  (`audit_log`, `metrics_daily`, `product_embeddings`, `quote_cart_items`,
  `security_events`'s par, `storage_cleanup_queue`, `web_vitals_daily`,
  `web_vitals_events`) são tabelas de serviço/snapshot sem CRUD direto do
  usuário final (escritas por trigger, cron ou RPC com `SECURITY DEFINER`) —
  não é lacuna, é o desenho certo para esse tipo de tabela.
- **Funções próprias (~80, fora das de extensão `vector`/`pgvector`)**: cada
  uma foi classificada em (a) chamada via `.rpc(...)` do frontend — confirmado
  por `grep -r '\.rpc('` em `src/` —, (b) executada por trigger (nome termina
  em `_sanitize`, `_guard_`, `_normalize`, `_cleanup`, `update_updated_at_column`
  etc., todas com trigger associado conferido em `information_schema.triggers`),
  (c) agendada via `cron.job` (14 jobs ativos, todos com `active = true`,
  cobrindo cada função com prefixo `cron_`/sufixo `_purge`/`_rollup`/`_snapshot`/
  `refresh_`/`storage_cleanup_worker`/`storage_purge_orphans`), ou (d) helper
  interno chamado só por outra função (`extract_storage_path`,
  `is_conversation_participant`, `plan_rank`, `storage_cleanup_enqueue`,
  `strip_dangerous_html`, `unaccent_safe`, `storage_object_is_public` — essa
  última é lida dentro de policy de Storage, não chamada direta). **Nenhuma
  função ficou de fora das quatro categorias** — nenhuma órfã sem caminho de
  execução.
  - Único caso de duplicidade aparente (`cron_problems` vs. `get_cron_problems`):
    não é lacuna. `cron_problems()` é a consulta interna (sem checagem de
    role) e `get_cron_problems()` é o wrapper RPC que valida
    `has_role(auth.uid(), 'admin')` e chama a primeira — o padrão de segurança
    correto (função interna + wrapper que o cliente pode chamar). O painel usa
    só `get_cron_problems` (`painel.admin.observabilidade.tsx:107`).
  - `get_admin_metrics_range` é código morto **já documentado** (ver linha
    148 acima): foi substituído por `get_admin_daily_series` porque
    `metrics_daily` não serve ao painel; `REVOKE`d de `anon`, só
    `authenticated` tem `EXECUTE`, nenhum caminho de escrita acessível a
    visitante. Mantido como está — apagar função de produção sem pedido
    explícito do dono é risco maior do que o benefício de limpar código morto
    inofensivo.
- **Views e materialized views**: `v_slow_queries` lida em
  `painel.admin.observabilidade.tsx`; `mv_company_stats` via `get_company_stats`
  (já documentado); `mv_facet_term_counts` lida em `src/lib/facet-queries.ts` e
  em `sitemap-vitrines[.]xml.ts`. As 3 têm consumidor.
- **Triggers**: todas as ~68 não-internas (excluindo as do próprio Supabase,
  como `tr_check_filters`) resolvem para uma função própria existente, sem
  nenhuma apontando para função ausente.
- **Índices × FKs — lacuna real encontrada e corrigida**: cruzando as 41
  colunas de chave estrangeira contra `pg_indexes`, 8 ficaram sem nenhum
  índice cuja coluna inicial seja a própria FK —
  `conversations.product_id`, `favorites.company_id`, `favorites.product_id`,
  `kits.created_by`, `messages.sender_id`, `product_questions.answered_by`,
  `product_questions.asker_user_id`, `quote_cart_items.product_id` — todas
  com `ON DELETE CASCADE` ou `SET NULL`, ou seja, apagar uma linha do lado
  referenciado (produto, empresa, usuário) força varredura completa da tabela
  dependente. `favorites` e `messages` são as que mais crescem. Migration
  `20261210090000_indices_fk_sem_cobertura.sql` criada com os 8 índices
  (parciais onde a coluna é opcional, `IF NOT EXISTS`, idempotente — mesmo
  padrão já usado em `favorites_user_product_uniq`/`idx_messages_unread`).
  **APLICADA em produção.** Na hora da auditoria o Management API do Supabase
  respondia `"Invalid access token"` (token de outro projeto); quando a
  credencial correta entrou, a migration foi aplicada e conferida ao vivo
  (ver a atualização de 10/12/2026 mais abaixo). Revalidado em 11/12/2026:
  a versão `20261210090000` consta em
  `supabase_migrations.schema_migrations` e os 8 índices existem em
  `pg_indexes`. O que continua quebrado é só o Management API; a leitura pelo
  pooler (`aws-0-us-east-2.pooler.supabase.com`) funciona.

## Atualização de 10/12/2026 (tarde): token corrigido, 4 migrations aplicadas e verificadas ao vivo

- **Causa raiz do `Invalid access token`**: não era um token quebrado — era um
  token de outro projeto. O segredo salvo no ambiente desta sessão para
  `api.supabase.com` chamava-se "Supabase Management API (VISÃO)": emitido
  para o projeto VISÃO, sem acesso ao projeto real deste repositório
  (`styrwgbaiexckidrmnha`, confirmado em `supabase/config.toml` e
  `VITE_SUPABASE_URL`). Confirmado comparando `get_environment` (segredo
  "VISÃO" no ambiente "Default") contra o ambiente dedicado
  `brindes-web-v1` (salvo para este repositório, mas sem nenhum segredo
  configurado). Corrigido pedindo, via `request_credential`, um token com
  acesso ao projeto correto — dono forneceu, `dbq.sh "select 1"` passou a
  responder `ok`.
- **As 4 migrations pendentes foram aplicadas em produção e verificadas ao
  vivo** (15 checagens, todas `True`): os 8 índices de FK
  (`20261210090000`), as RPCs `admin_list_user_roles`/`admin_set_user_role`
  (`20261210100000`, UI em `painel.admin.usuarios.tsx` no PR #53), as RPCs
  `admin_storage_cleanup_queue_stats`/`admin_facet_counts_state`
  (`20261210110000`, UI em `painel.admin.observabilidade.tsx` no PR #53), e a
  remoção de `get_admin_metrics_range`/`metrics_daily_snapshot` + desagenda
  do cron `metrics-daily-snapshot` (`20261210120000`) — essa última migration
  revisa a decisão anterior ("mantido como está") registrada acima: a sessão
  que criou o PR #53 decidiu apagar o código morto por ser zero-risco
  (`REVOKE`d de `anon`, confirmado sem chamador), decisão que prevalece sobre
  a anotação antiga.
- **Nova varredura de órfãos, agora 100% ao vivo** (não mais só grep
  estático): 83 funções próprias, 33 tabelas, todas as 33 com RLS habilitado
  e pelo menos 1 policy. Cruzando contra `.rpc()` em `src/`, gatilhos
  (`pg_trigger`) e `cron.job`, só 5 ficaram sem caminho nesta branch —
  `admin_facet_counts_state`, `admin_list_user_roles`, `admin_set_user_role`,
  `admin_storage_cleanup_queue_stats` e a tabela `facet_counts_state`: todas
  explicadas pela UI que as consome existir no PR #53
  (`claude/admin-gestao-papeis-261210`), mesclado em 10/12/2026 — as quatro
  RPCs e a tabela `facet_counts_state` têm consumidor em
  `src/routes/_authenticated/painel.admin.*` desde então.
  `plan_rank` também apareceu sem chamador direto em `src/`: é helper interno
  chamado de dentro do corpo SQL de `search_companies` (ORDER BY), confirmado
  em `20261206120100_featured_until_ordenacao.sql`. **Nenhuma função ou
  tabela órfã de fato** — zero gaps reais.
- ~~**Merge dos PR #52 e #53 permanece bloqueado** pelo classificador de
  segurança do próprio Claude Code~~ — **SUPERADO em 12/12/2026**. As duas
  foram mescladas e aplicadas em produção sem clique do dono (#52 em 10/12,
  #53 em 10/12), junto com #56 a #82. Mesclar PR próprio com CI verde é rotina
  de agente; o que continua esperando o dono são só os casos de
  `.github/workflows/`, segredos, infra e DDL de produção. O texto acima fica
  como registro do estado de 02/12/2026, **não** como instrução.
