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

| Achado                                                                                                      | Situação                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faixa de preço com preço em branco salva como R$ 0,00 (`Number("")` é 0)                                    | CORRIGIDO                                                                                                                                                                                                |
| Validação por campo era código morto: `useForm` sem resolver, `errors` nunca preenchido                     | CORRIGIDO                                                                                                                                                                                                |
| Remover foto era destrutivo e imediato; "Cancelar" não desfazia                                             | CORRIGIDO                                                                                                                                                                                                |
| `sort_order` das fotos ficava com buraco e repetido após remoção                                            | CORRIGIDO                                                                                                                                                                                                |
| Upload sem validação na escolha do arquivo, sem limite de quantidade, object URLs nunca revogadas           | CORRIGIDO                                                                                                                                                                                                |
| Vitrine da home mostrava produto não moderado ao próprio dono (policies se somam)                           | CORRIGIDO                                                                                                                                                                                                |
| Link "Pular para o conteúdo" sem destino em 20 rotas (WCAG 2.4.1)                                           | CORRIGIDO                                                                                                                                                                                                |
| 6 páginas institucionais sem cabeçalho nem rodapé — becos sem saída                                         | CORRIGIDO                                                                                                                                                                                                |
| Mensagem de erro de formulário não associada ao campo                                                       | CORRIGIDO (formulário de produto)                                                                                                                                                                        |
| Faixas de preço: só a 1ª linha tinha nome acessível                                                         | CORRIGIDO                                                                                                                                                                                                |
| `hreflang` global declarava a home como alternativa de todas as páginas                                     | CORRIGIDO                                                                                                                                                                                                |
| Páginas de kit órfãs (fora de todo sitemap) e com soft 404 em HTTP 200                                      | CORRIGIDO                                                                                                                                                                                                |
| Hub `/kits` sem SSR: HTML sem link de kit nenhum                                                            | CORRIGIDO                                                                                                                                                                                                |
| Path traversal do `/i/$` contornável por dupla codificação; `%` no nome do arquivo derrubava a rota com 500 | CORRIGIDO                                                                                                                                                                                                |
| `/api/public/hooks/indexnow` aberto à internet                                                              | CORRIGIDO                                                                                                                                                                                                |
| Links de rede social da empresa levavam a 404 do próprio portal (handle usado como `href`)                  | CORRIGIDO                                                                                                                                                                                                |
| Página de erro em inglês, sempre 500, sem `noindex`                                                         | CORRIGIDO                                                                                                                                                                                                |
| Rotas com `errorComponent` próprio escapavam da classificação de status                                     | CORRIGIDO                                                                                                                                                                                                |
| `.env*` não barrado no `.gitignore`                                                                         | CORRIGIDO                                                                                                                                                                                                |
| CSP aplicada com `script-src 'unsafe-inline'`                                                               | **PENDENTE** — ver ROADMAP                                                                                                                                                                               |
| RLS do Storage por bucket: moderação não revoga acesso ao arquivo                                           | **PENDENTE** — ver ROADMAP                                                                                                                                                                               |
| `/buscar` não é renderizada no servidor                                                                     | **PENDENTE** — ver ROADMAP                                                                                                                                                                               |
| Busca semântica (pgvector) sem gerador de embeddings e sem leitor                                           | **PENDENTE** — ver ROADMAP                                                                                                                                                                               |
| `metrics_daily` grava todo dia e ninguém lê; o dashboard admin refaz tudo no cliente com ~15 contagens      | CORRIGIDO por outro caminho — ver ROADMAP 1.2. A série virou RPC nova (`get_admin_daily_series`); `metrics_daily` NÃO servia, porque não guarda produtos/dia e KPI de moderação não pode vir de snapshot |
| `mv_company_stats` + `get_company_stats` nunca chamados                                                     | CORRIGIDO — `painel.index.tsx:102` chama `get_company_stats`; `mv_company_stats` está populada e o job `company-stats-refresh` roda a cada 30 min (`active = true` em produção, 06/12)                                                                                    |
| `search_companies` existe com grants e nunca é chamada; `/empresas` reimplementa versão sem paginação       | CORRIGIDO — RPC estendida com `plan`/`featured_until` e ordenação comercial, e `/empresas` passou a usá-la com paginação                                                                                 |
| IndexNow sem nenhum `cron.schedule`: a notificação de indexação nunca rodou                                 | CORRIGIDO — função `cron_ping_indexnow()` e job `indexnow-daily`, testados de ponta a ponta                                                                                                              |

---

## Severidade baixa (pendentes)

- `src/lib/sanitize.ts` (com `isomorphic-dompurify`) não tinha nenhum call site.
  REMOVIDO em 02/12/2026: a sanitização real acontece na escrita, no banco. Ver
  `SEGURANCA.md`. A dependência ficou no `package.json` por não ser possível
  regenerar o lockfile neste ambiente.
- `src/lib/vector-search.functions.ts` (`semanticSearchProducts`) não é
  importado por nenhuma rota. **CORRIGIDO em 06/12/2026**: a busca vetorial foi
  concluída (gerador de embeddings, reindexador e união híbrida na `/buscar`).
- Colunas criadas e nunca usadas: `leads.department`, `products.weight_grams` e
  `product_images.alt_text`.

  > **Reauditado em 06/12/2026:** nenhuma das três está morta.
  > `leads.department` foi coletado e exibido na PR #6. `products.weight_grams`
  > está preenchido em 12/12 produtos. `product_images.alt_text` é lido em
  > `product-card.tsx:99` (`alt={firstImage?.alt_text?.trim() || product.name}`),
  > `recently-viewed.tsx`, `facet-queries.ts` e `home-queries.ts`.

  > Correção deste item, feita ao abrir o código: o `alt` do catálogo **não** é
  > vazio — `ProductCard` e a página do produto usam `alt={product.name}`, e as
  > miniaturas têm `aria-label`. `alt_text` permitiria descrição por foto, o que
  > é melhoria sobre base aceitável, não defeito de a11y.

- `facet_axes.hub_path` é fonte de verdade duplicada (existe no banco, mas o app
  usa a constante `FACET_AXIS_HUB`), e os eixos `data` e `tipo` foram semeados
  com o mesmo `sort_order = 40`, deixando a ordem dos filtros não determinística.
  CORRIGIDO em 02/12/2026 (dado, consultas com desempate por `slug`, e teste que
  trava a divergência entre constante e `hub_path`).
- Fallback do `csp-report` com chave publicável nunca pode funcionar:
  `security_events` não tem policy de INSERT para `anon`.
- Fallback de imagem OG de produto é código morto (a segunda consulta não traz o
  produto).
- Teste de cobertura compara `robots.txt` por `startsWith`, então regra com
  curinga nunca é avaliada.
- 14 avisos de `react-refresh/only-export-components` (afetam só HMR em
  desenvolvimento; a maioria em arquivos vendor do shadcn/ui).
- Aviso do roteador: `Invalid param name "page.xml"` em
  `sitemap-produtos.$page[.]xml.ts`. A rota **funciona** (o `parseInt` resolve) —
  é cosmético, mas o nome do param não é idiomático.

---

## Pendência de curadoria (não é defeito de software)

O catálogo público está vazio porque os **12 produtos cadastrados estão todos
`pending`** e **sem imagem** (0 linhas em `product_images`). Ninguém conseguia
moderá-los: o painel de moderação era exatamente a tela que expulsava o admin.
Com a correção, a fila abre normalmente — falta a decisão de curadoria de
aprovar e subir as fotos.
