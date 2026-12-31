# ROADMAP ? se??es 0 a 3 e 5b (texto integral, movido em 31/12/2026)

> Movido do `docs/ROADMAP.md` para ele caber no limite de ~150 linhas da auditoria
> (DOC-05 / P2 "Separar pend?ncia de hist?ria"). Nada foi reescrito. O que
> continua aberto est? no ROADMAP, topo.

# Roadmap

Ordem de prioridade justificada. O que está em `AUDITORIA-2026-12.md` como
CORRIGIDO não aparece aqui.

> **Origem pública do site (09/12/2026).** O domínio do site é
> `https://brindes-web-v1.vercel.app` (Vercel). O antigo
> `brinde-gallery.lovable.app` responde **HTTP 500** desde 07/12 — qualquer
> literal apontando para ele (canonical, `<loc>` do sitemap, `og:url`,
> `robots.txt`, `opensearch.xml`, JSON-LD) é URL morta para o Google. A origem
> vive em `src/lib/site-url.ts` (constante `SITE_URL`, sobrescrita por
> `VITE_SITE_URL`); não escreva o host à mão. Os três consertos (`#33`, `#34`,
> `#35`) estão na `main` **e no ar** desde o deploy `7fc49c2` (09/12 13:49Z).

## 0. Depende de uma ação do dono

> **Atualização de 13/12/2026 (noite).** A produção **não está mais congelada**:
> o deploy da `main` subiu e já serve a #107 (`/produto/x` responde **404**, não
> 500) e a #108 (`data-facet-icon` presente no HTML de
> `/brindes-por-evento/formatura`; `/categorias` mostra os emojis do seed da
> #104). O item 0.6 segue valendo apenas como **aviso** do rate limit do plano
> Hobby.

> **Atualização de 14/12/2026.** Por cerca de duas horas (11:20Z–11:35Z) a
> produção esteve **fora do ar**: qualquer rota
> devolve **503** com corpo `DEPLOYMENT_PAUSED` (`/`, `/tipos-de-brinde` e
> `/kits` conferidos às 11:20Z). Isso não é bug do sistema nem deploy faltando —
> é a Vercel pausando os deployments do projeto, o que só o dono reverte no
> painel (plano/faturamento do time `juca1`) ou migrando o projeto para o time
> `promo-brindes-2027`, que é o time logado na CLI desta máquina. Enquanto durar,
> toda verificação "no ar" fica impossível. A pausa foi revertida por volta de
> 11:35Z e as conferências desta data foram feitas **no banco e no HTML**.

| # | Ação | Estado |
| --- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | ~~**Merge do PR #4**~~ | **FEITO** — mergeado em 04/12; `main` serve o código corrigido |
| 0.2 | **Rotacionar `service_role` key e senha do banco** | **PENDENTE — prioridade**. A `migrate-helper` que expunha a `service_role` foi **removida de produção** em 06/12 (404 confirmado), mas a chave em si nunca foi trocada. Ver [`SEGURANCA.md`](./SEGURANCA.md) |
| 0.3 | **Subir as fotos dos 12 produtos** | **FEITO em 09/12/2026** — 12 ilustrações 1200×1200 no ar; trocar por foto real quando houver. Filtros **ligados** em 08/12/2026 (migration `20261208140000_seed_product_facets_catalogo.sql`): `product_facets` tinha 0 linhas e nenhuma vitrine devolvia produto; agora são 18 vínculos cobrindo 12 de 12 produtos no eixo `tipo`, com 9 termos contando produto em `facet_term_counts`. Verificado no dev server sobre a `main`: `/tipos-de-brinde/canecas-personalizadas` lista Caneca + Kit, `/tipos-de-brinde/eletronicos-e-powerbanks` lista Pen Drive + Power Bank, `/tipos-de-brinde/mochilas-e-bolsas` lista Ecobag + Kit + Mochila; a query de `product-facet-links` com chave anônima devolve o grupo `Tipo de brinde`. O mapa é curado: o matcher por `match_keywords` casava com o **nome da categoria** e ligava caneca a `garrafas-e-squeezes` e copo a `canecas-personalizadas` — esses dois pares foram descartados. Eixo **`categoria` semeado** em 08/12/2026 (migration `20261208150000_seed_facet_terms_categoria.sql`): o eixo existia com `hub_path='/categorias'` e **0 termos**, embora `/categorias` estivesse mapeado como hub — agora 10 termos espelham as 10 `categories` ativas e cobrem 12 de 12 produtos, então `/buscar?facetas=<slug>` filtra por categoria. Junto veio um bug de rota: `product-facet-links` e `facet-related` montavam o link com o **hub** (`/categorias/<slug>`, inexistente) em vez da vitrine `/categoria/<slug>`; criado `FACET_AXIS_TERM_PATH` em `src/lib/facets.ts` e coberto por teste em `schema-guards.test.ts`. Verificado no dev server: `/categoria/canecas-e-copos` e `/buscar?facetas=canecas-e-copos` listam Caneca + Copo Térmico; `/categorias` lista as 10; sitemap/render (18 testes de crawl e SSR) verdes. Eixos **`evento`, `publico` e `data`** ligados em 08/12/2026 (migration `20261208180000_backfill_facetas_evento_publico_data_kits.sql`): os 28 termos existiam ativos com **0 vínculos** em `product_facets`, as 12 `commemorative_dates` com **0 linhas** em `product_commemorative_dates` e os 4 kits `is_active` com **0 linhas** em `kit_items` — então `/brindes-por-evento/<slug>`, `/brindes-por-publico-alvo/<slug>`, `/brindes-por-data/<slug>` e `/datas-comemorativas/<slug>` abriam vazias e `/kit/<slug>` só mostrava "ainda não tem itens", com o botão "Adicionar todos" desabilitado. Agora são 35 vínculos em `evento`, 33 em `publico` e 31 em `data` (espelhados em `product_commemorative_dates`), 15 `kit_items` com `suggested_quantity` = mínimo vendável do produto, e o termo `publico/pet` foi desativado — o catálogo não tem brinde para pet e vitrine vazia indexada custa ranking (reativar quando entrar o primeiro produto). Verificado no dev server: `formatura`, `feminino`, `infantil`, `páscoa` e `natal` listam produto no HTML do SSR e `/kit/boas-vindas` mostra os 4 itens com "Adicionar todos os 4 itens" ativo. O hub de faceta passou a usar `useSuspenseQuery` em `facetCountsQO`: antes os selos "N produtos" e a ordem "com produto primeiro" só apareciam depois do JavaScript carregar. Moderação **feita** em 08/12/2026: os 12 foram aprovados pelo admin `ti@promobrindes.com.br` (12 registros em `audit_log`, `moderated_at` e `moderated_by` preenchidos). Leitura anônima confirmada pela REST API (`products` → 12 linhas) e as páginas públicas respondem 200 mostrando produto: home, `/buscar?q=caneta`, `/categoria/canecas-e-copos`, `/produto/<id>`, `/ofertas` e `/sitemap-produtos.xml`. **Imagens no ar desde 09/12/2026:** `product_images` estava em 0 linhas, então toda vitrine mostrava placeholder. Foram geradas 12 ilustrações 1200×1200 (PIL, paleta da marca) e gravadas em `product-images` sob `promo-brindes/<slug>.png`, com `alt_text` descritivo terminando em "(imagem ilustrativa)". Verificado: 12 linhas em `product_images` (12 produtos distintos), `storage_object_is_public()` verdadeiro para os 12 caminhos, `/i/product-images/promo-brindes/caneca.png` devolve 302 com assinatura e o arquivo baixa como `image/png` 1200×1200 (88 KB), o HTML de SSR da home e de `/produto/<id>` já sai com `<img src="/i/product-images/...">`, e `/api/public/og/produto/<id>` responde 200 usando a imagem. **Ainda são ilustrações, não fotos do produto real** — quando houver foto, é subir pelo formulário do painel, que substitui a imagem e apaga o arquivo antigo pela trigger. |
| 0.4 | ~~**Excluir branches já incorporadas**~~ | **FEITO** em 06/12. Antes de excluir, cada branch foi comparada por árvore Git (`rev-parse <ref>^{tree}`) contra a `main`: as 5 tinham árvore **byte a byte idêntica** a um commit da `main`. Tags `arquivo/20261206/*` enviadas ao GitHub. Sobraram só `main` e a PR #5 |
| 0.5 | ~~**Aplicar a migration da limpeza de Storage (PR #15)**~~ | **FEITO** em 08/12/2026. `storage_purge_orphans`, `product_images_delete_storage` e `companies_cleanup_assets` comparavam `extract_storage_path(url, bucket)`, que só reconhece URL com `/<bucket>/`, mas o app grava o caminho puro (`product-form.tsx`: `url: img.path`; `painel.perfil.tsx`: `logo_url: path`) — a varredura apagaria **toda** foto e todo logo, e as duas triggers nunca removiam arquivo. Corrigido, aplicado e registrado em `schema_migrations`; os dois jobs semanais (`storage-purge-orphans-product-images` e `-company-assets`) existem em `cron.job`. |
| 0.7 | ~~**Management API do Supabase devolvendo `Invalid access token`**~~ | **RESOLVIDO em 12/12/2026.** O sintoma nunca foi um token inválido: era um token emitido para outro projeto. Com a credencial certa (`00 - Supabase - Credenciais/Brindes_Web_V1.txt`), `GET https://api.supabase.com/v1/projects/<ref>` responde **200** e o projeto `styrwgbaiexckidrmnha` aparece na listagem. Limite conhecido: esse token só tem escopo de projeto — `GET /v1/organizations` responde `Missing required permission(s): organizations_read`, então nada que exija escopo de organização funciona com ele. Antes de concluir que está quebrado, teste com `curl -H "Authorization: Bearer $TOKEN" https://api.supabase.com/v1/projects`. |
| 0.6 | **Deploy da Vercel (congelamento silencioso)** | **FECHADO em 24/12/2026.** O congelamento de dezembro **não** foi `VERCEL_TOKEN`: dos 100 deploys recentes, 68 estavam `CANCELED` e todos apontavam para `#ignored-build-step`. O campo *Ignored Build Step* do projeto estava com o comando literal `exit 0` — nesse campo, sair com 0 quer dizer **pule este build**, então todo push era cancelado. O token sempre funcionou (`GET /v9/projects/prj_vyHt1KF1jCzHuwrAiD3cGgK9jypM?teamId=team_MhzzrRgj5WOTw9VgJ1lmV9HD` responde 200). Correção: o campo foi apagado (deploy de `1ab8862` subiu `READY`, `brindes-web-v1.vercel.app` com `/`, `/empresas`, `/buscar`, `/categorias` em 200) e foi regravado com a regra que só dispensa build de commit que mexeu apenas em `docs/`, `*.md` e `graphify-out/` — testada com SHAs reais antes de gravar. O workflow [`deploy-producao.yml`](../.github/workflows/deploy-producao.yml) ficou assim: o `link` mira o projeto pelo **id** (`VERCEL_PROJECT_ID`), não pelo nome/slug (nome errado devolve "You do not have access to the specified account" e fazia o workflow acusar token inválido); e o fallback do CLI apaga o *Ignored Build Step* antes de publicar e restaura no fim, porque ele só roda quando a integração Git não publicou e, nesse caso, precisa mesmo publicar. O `deploy` do CLI também deixou de terminar verde sem URL de produção. **Continua valendo:** o plano Hobby aplica _Deployment rate limited — retry in 24 hours_ em picos (`25cb597`, só documentação, ficou sem deploy por isso) — não trate "Vercel: failure" como sinal de código quebrado, e desconfie de `CANCELED` com `#ignored-build-step` antes de culpar credencial. |
| 0.8 | **Revisar as tags `arquivo/`** — a partir de **março/2027** | **AGENDADO em 24/12/2026, com a padronização concluída em 25/12/2026.** Não é tarefa pendente hoje: as tags são o único backup de branches já excluídas e apagá-las agora recria o risco de perder trabalho. Critério da revisão, a medir em março/2027: (1) commit da tag já está na `main` (`git merge-base --is-ancestor`); (2) `git diff --name-status origin/main <tag>` sem nenhum `A` — nenhum arquivo exclusivo; (3) se houver `A`, cada arquivo tem que estar explicado (renomeado na `main`, removido de propósito, ou lixo `Zone.Identifier`). Medição de 24/12/2026 nas 43 tags de então: 2 mergulhadas na `main`, 32 com `A=0`, 1 com diff vazio, e as 9 restantes inspecionadas uma a uma sem conteúdo exclusivo real (`Zone.Identifier`, arquivos que a `main` renomeou ou removeu de propósito, e 2 migrations do stash que a `main` superou com versão mais dura). **Composição medida em 25/12/2026 depois da padronização: 46 tags — 44 `arquivo/` no formato canônico `arquivo/AAAAMMDD/` (5 de `20261206`, 1 de `20261210`, 21 de `20261212`, 7 de `20261213`, 2 de `20261214`, 4 de `20261223`, 4 de `20261224`) e 2 de `backup/`** (`renomeacao-tags-2026-12-24`, `padronizacao-tags-2026-12-25`). As 21 tags que usavam hífen na pasta (`2026-12-12/` 12, `2026-12-13/` 7, `2026-12-14/` 2) foram **apagadas só depois da prova byte a byte**: nas 16 leves o commit era o mesmo (`git rev-parse` igual), nas 5 anotadas o objeto de tag era idêntico linha a linha exceto a linha `tag <nome>` e apontava para o mesmo commit — **21 de 21 pares, 0 divergência**, paridade local↔remoto confirmada (46 = 46). Antes de apagar, foram criados `backup/padronizacao-tags-2026-12-25` e o bundle offline `~/projetos/_tmp/copilot/brindes-tags-2026-12-25.bundle` (`git bundle --all`), que restaura qualquer ref se algo faltar. **Na revisão de 2027, as mais redundantes são as `20261212/` (21) e `20261213/` (7)** — começar por elas; já não existe mais nenhum nome fora do padrão. Formato do nome a partir daqui: ver `AGENTS.md` (`arquivo/<AAAAMMDD>/<nome>`). **Medição de 26/12/2026 — o mesmo critério acima foi rodado nas 44 tags `arquivo/` e o resultado é `3` na `main`, `32` com `A=0`, `0` com diff vazio e `9` com `A`, sobrevivendo os mesmos 9 de 24/12 e restando só um item a explicar, que já está resolvido: `arquivo/20261212/copia-sem-git-20261129` tem 23 `A`, sendo **15 lixo `:Zone.Identifier`** e **8 arquivos que a `main` substituiu por rota própria** — `public/.well-known/security.txt`, `public/security.txt` e `public/opensearch.xml` viraram `src/routes/security[.]txt.ts` e `src/routes/opensearch[.]xml.ts` (os três caminhos respondem **200** em produção), `src/routes/sitemap-produtos.$page[.]xml.ts` virou `sitemap-produtos.{$page}[.]xml.ts` (seção 1.3 deste documento), `src/lib/sanitize.ts` foi removido de propósito (seção 1.4) e `supabase/functions/migrate-helper/index.ts` é o helper desativado citado em `src/routes/README.md`. As outras 8 tags com `A` têm 4 a 7 arquivos cada, todos nas mesmas categorias. Sítio de 26/12/2026: **0 tag com conteúdo exclusivo real**, nenhuma pendência nova — a lista de 2027 continua sendo exatamente as `20261212/` e `20261213/`. |

## 1. Alto valor, risco baixo

> Esta seção foi executada em 02/12/2026. Fica registrada com o resultado,
> porque o raciocínio de cada decisão vale para quem vier depois.

### 1.1 `alt_text` das imagens de produto — AJUSTADO O DIAGNÓSTICO

A auditoria classificou isso como impacto de acessibilidade e SEO. Ao abrir o
código, o quadro é menos grave do que parecia: o `ProductCard` já usa
`alt={product.name}`, a imagem principal da página do produto também, e os
botões de miniatura têm `aria-label` ("Ver imagem 2 de 5") — o `alt=""` da
imagem dentro do botão é o correto nesse caso, senão o leitor de tela anuncia
duas vezes. Os outros `alt=""` são banner e logo decorativos, onde vazio também
é o certo.

O que sobra: `product_images.alt_text` permitiria uma descrição POR FOTO
("caneca azul com gravação a laser") em vez do nome do produto repetido em
todas. É ganho real, mas incremental sobre uma base que já é aceitável —
diferente do que a auditoria sugeria. Fica aqui como melhoria, não como defeito.

### 1.2 Usar as agregações que já existem — FEITO

- `search_companies` ligada em `/empresas`. A RPC existia com grants e nunca era
  chamada. Antes de trocar, faltava nela `plan`/`featured_until`: sem isso a
  troca perderia o selo e, pior, a ordenação que coloca os planos PAGOS na
  frente. A RPC foi estendida com as duas colunas e um modo de ordenação `plan`
  que reproduz a ordem comercial; `/empresas` ganhou paginação de verdade (antes
  carregava TODAS as empresas aprovadas a cada visita), contagem de produtos por
  empresa e busca tolerante a erro de digitação (`similarity`, pg_trgm).
- Série do dashboard admin movida para a nova RPC `get_admin_daily_series`.
  **`metrics_daily` (apagada em 12/12) / `get_admin_metrics_range` (apagada em
  10/12) NÃO serviam para isso**, e vale
  registrar por quê: o snapshot guarda de produtos apenas o total cumulativo
  (produtos/dia sairia de subtração entre dias, que quebra em qualquer dia sem
  snapshot), e os KPIs de moderação não podem vir de snapshot diário — um admin
  que vê "0 pendentes" de ontem deixa de moderar.
- O lugar que `metrics_daily` ocuparia era outro (§4 registra o que a tabela
tinha e por que foi apagada): `leads_purge_job` e
  `product-views-daily-purge` apagam dado antigo das tabelas cruas, então para
  janelas LONGAS o snapshot é a única fonte. Para 30 dias, agregar o dado cru é
  mais exato.
- Série do dashboard do vendedor movida para `get_company_daily_series`, que
  também corrigiu números truncados em 5.000/2.000 pelos `.limit()`.

### 1.3 Agendar o IndexNow — FEITO

Nenhuma das 113 migrations criava o `cron.schedule`, apesar do comentário
"chamado por pg_cron". Nova função `cron_ping_indexnow()` com `pg_net` e job
`indexnow-daily` às 04:20. Testado de ponta a ponta: o disparo devolveu
`200 {"ok":true,...}`, lido de `net._http_response`.

Esse teste revelou ainda duas ocorrências novas do bug de erro descartado
(`res.data ?? []`, forma que a varredura anterior não pegava): o indexnow
respondia "nenhuma alteração na janela" quando a consulta falhava, e o
`sitemap-vitrines` servia sitemap PARCIAL com HTTP 200 — que o buscador lê como
"essas URLs não existem mais".

### 1.4 `src/lib/sanitize.ts` — REMOVIDO

Zero call sites, e a sanitização real acontece na escrita, no banco (sete
triggers com `strip_dangerous_html`). Os dois sinks de
`dangerouslySetInnerHTML` do app são dado próprio. Módulo morto com nome de
segurança dá impressão falsa de proteção em uso. Ver `SEGURANCA.md`.

> A dependência `isomorphic-dompurify` saiu junto, na PR #7 (`a3741cb`): não
> aparece em `package.json` nem em `bun.lock`. Dívida fechada.

### 1.5 Fonte de verdade das facetas — FEITO

O eixo "tipo" tinha o mesmo `sort_order` do eixo "data", deixando a ordem dos
filtros indefinida. Corrigido no dado e, de forma permanente, nas consultas, com
`slug` como desempate. O mapa eixo→caminho existia em três lugares; o do sitemap
passou a derivar da fonte única, e um teste trava a divergência entre o código e
o `hub_path` semeado nas migrations.

## 2. Precisa de cuidado e acompanhamento

### 2.1 CSP sem `unsafe-inline` — FEITO

> **Auditado em 06/12/2026:** a política já é **enforçada**, não `Report-Only`
> (`src/lib/security-headers.ts:113`), com teste de regressão em
> `src/lib/csp-policy.test.ts:37`. Verificado em produção: o header
> `content-security-policy` sai com nonce e `strict-dynamic`, junto de HSTS,
> `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`.
> O texto abaixo fica como histórico do raciocínio.

A política com nonce + `strict-dynamic` já está montada, mas só em
`Report-Only`. O caminho: acompanhar os relatórios que chegam em
`/api/public/hooks/csp-report`, zerar as violações legítimas e só então trocar a
política aplicada. Trocar sem isso quebra a página em produção.

> Dependência: o fallback do `csp-report` com chave publicável nunca grava,
> porque `security_events` não tem policy de INSERT para `anon`. Hoje a gravação
> depende da `service_role`. Convém resolver isso antes, senão os relatórios se
> perdem justamente quando são necessários.

### 2.2 RLS do Storage por objeto — FEITO

> **Auditado em 06/12/2026:** `20261202150000_storage_rls_por_objeto.sql` está
> aplicada; `storage_object_is_public()` é a fonte da decisão e o proxy `/i/`
> passou a assinar só objeto público. Texto abaixo é histórico.

As policies de leitura são por bucket inteiro, então despublicar ou reprovar um
produto **não** revoga o acesso ao arquivo de imagem dele, e o proxy `/i/`
assina qualquer objeto do bucket para anônimo. Resolver exige amarrar a policy
de `storage.objects` ao status do produto/empresa (o caminho do arquivo já
começa com o `company_id`, o que ajuda).

### 2.3 SSR de `/buscar` — FEITO

> **Auditado em 06/12/2026:** `loaderDeps` + `loader` em `src/routes/buscar.tsx`,
> consulta extraída para `src/lib/search-queries.ts`. Verificado em produção:
> `/buscar?q=caneca` devolve 35.756 caracteres com **zero** "Buscando…" e os
> produtos já no HTML inicial. Texto abaixo é histórico.

A página é indexável (tem canonical, não tem `noindex`) e não é renderizada no
servidor: o HTML sai com "Buscando…". Ligar o loader exige extrair a consulta
para `queryOptions` parametrizado por 14 filtros + facetas, num arquivo de ~900
linhas. É a mudança com maior risco de regressão do roadmap — merece ser feita
sozinha, com QA manual.

### 2.4 Links de vitrine no HTML do servidor — FEITO

> **Feito em 08/12/2026 (PR #23).** `ProductFacetLinks` (página de produto) e
> `FacetRelated` (vitrines de faceta) usavam `useQuery`, que não suspende: no
> SSR devolviam `null` e os links internos das vitrines só apareciam depois do
> JavaScript carregar. Trocado por `useSuspenseQuery` — o mesmo mecanismo que
> já renderizava os cards de produto no servidor.
>
> Verificado no dev server contra os dados reais: `/produto/<id>` passou a
> trazer "Também aparece nestas vitrines" com os links `/categoria/<slug>` e
> `/tipos-de-brinde/<slug>` no HTML inicial; `/tipos-de-brinde/mochilas-e-bolsas`
> traz "Vitrines relacionadas" com 12 links (mesmo eixo primeiro). Antes: zero
> ocorrências do título e zero links de vitrine no HTML.

### 2.5 Teto de performance da suíte — FEITO

> **Feito em 08/12/2026 (PR #22).** `performance-budget.test.ts` reprovava `/`
> (104 KB) e `/buscar` (112 KB) contra teto de 90 KB desde que o catálogo
> passou a renderizar produto — e nenhum agente futuro conseguia ficar verde.
>
> Causa medida: o Vite injeta `data-tsd-source` em todo elemento no dev (353
> ocorrências, ~20 KB só na home) e o atributo não existe em produção. O teste
> agora desconta o atributo e o teto é o pior caso real + ~15%: **105 000 B**
> (`/buscar` 90 860, `/` 84 366, demais 23–52 KB).
>
> Registrar aqui: deduplicar ícones do lucide em `<symbol>`/`<use>` economizaria
> ~24 KB por página, mas fazer isso no server entry **deadlocka** rotas com
> Suspense em streaming — `/empresas` nunca fechava o body, porque o handler
> consumia um body `chunked` com `await response.text()`. Tentativa revertida;
> se for refeito, tem que ser na origem do render.

### 2.6 `BreadcrumbList` no HTML — FEITO

> **Feito em 08/12/2026.** `breadcrumbJsonLd()` existia em
> `src/components/breadcrumbs.tsx` desde a criação da trilha visual e **nunca
> era chamado**: só as vitrines de faceta declaravam `BreadcrumbList`, porque
> `facet-seo.ts` montava o bloco à mão no `head()`. Resultado: `/planos`,
> `/blog`, `/datas-comemorativas`, `/ideias`, `/kit/<slug>`,
> `/fornecedores/<slug>` mostravam a trilha no `<body>` mas nenhuma delas
> dizia ao Google que aquilo é uma trilha — sem rich result, sem
> "Início › Página" no resultado de busca.
>
> Os seis `head()` que faltavam passaram a usar o helper, e
> `ssr-integrity.test.ts` ganhou um gate que busca o HTML servido e exige o
> bloco. Aproveitado para corrigir o `Início` repetido: `/comparar` passava a
> home na lista e o componente prependava de novo.

### 2.7 Login Google: caminho nativo pronto, falta habilitar o provider

O site **não depende do Lovable para autenticar**: `src/routes/auth.tsx` já tem
cadastro e login por e-mail e senha direto no Supabase Auth
(`supabase.auth.signUp` e `signInWithPassword`). Se o estúdio Lovable sair do
ar, esses dois continuam funcionando — o que morre é só o botão "Entrar com
Google", que hoje passa pelo broker do Lovable
(`src/integrations/lovable/index.ts`, "auto-generated by Lovable").

O provider Google **está desabilitado** no projeto. Evidência:

```
curl -s "$URL/auth/v1/settings" -H "apikey: $ANON"   # URL = https://styrwgbaiexckidrmnha.supabase.co
→ external: { "google": false, "email": true, ... }
curl -s "$URL/auth/v1/authorize?provider=google" -H "apikey: $ANON"
→ 400 {"error_code":"validation_failed","msg":"Unsupported provider: provider is not enabled"}
```

Por isso o botão não pode simplesmente virar `signInWithOAuth`: sem o provider
habilitado o GoTrue devolve 400 e o usuário cai numa tela de erro.

**O código já está pronto e escolhe sozinho** — `src/lib/google-oauth.ts`:

- lê `external.google` em `/auth/v1/settings` (cache por sessão);
- `google: true` → `supabase.auth.signInWithOAuth({ provider: "google" })`, sem Lovable;
- `google: false`, settings ilegível ou fetch falhando → segue no Lovable, exatamente
  como hoje.

`pickGoogleOauthMode` é testado em `src/lib/google-oauth.test.ts`. Não há
variável de ambiente a configurar: no dia em que o provider for habilitado, o
botão passa a usar o Supabase no próximo carregamento.

**O que falta (credencial do dono, não dá para fazer por MCP):**

1. Google Cloud Console → criar OAuth client tipo _Web application_ com
   redirect autorizado `https://styrwgbaiexckidrmnha.supabase.co/auth/v1/callback`
   e origem `https://brindes-web-v1.vercel.app`.
2. Supabase → Authentication → Providers → Google → colar Client ID e Client
   Secret e habilitar.
3. Só depois disso dá para tirar `https://*.lovable.app` e
   `https://*.lovable.dev` do `connect-src` (`src/lib/security-headers.ts:6`):
   com o provider desabilitado, a CSP ainda é o que sustenta o botão.

`src/lib/lovable-error-reporting.ts` é inofensivo por design: só age quando
`window.__lovableEvents` existe, ou seja, dentro do editor do estúdio.

## 3. Features que exigem decisão de produto

### 3.1 Busca semântica (pgvector) — CONCLUÍDA (embedding lexical, sem custo)

> **Resolvido em 06/12/2026 (PR #10).** A feature estava pela metade de outro
> agente: `product_embeddings` vazia, `semanticSearchProducts` sem nenhum import
> e, por dentro do nome "semântico", chamando a RPC **textual**. Foi concluída
> de ponta a ponta sem provedor pago.

| Camada | Entrega |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vetorização | `src/lib/embeddings.ts` — hash de n-gramas → vetor 1536 normalizado. Determinístico, sem chave e sem custo por token. |
| Escritor | `POST /api/public/hooks/embeddings` — reindexação incremental. Exige `x-embeddings-secret` = `EMBEDDINGS_HOOK_SECRET`; sem a variável responde 503, nunca fica anônimo. |
| Banco | migration `20261206210000_embeddings_sync.sql` — trigger de `updated_at`; `UNIQUE (product_id)` pela `20261208130000_embeddings_unique_product_id.sql`, porque a guarda da primeira comparava com a primary key `(id)` e pulava o bloco (o `upsert` seguia quebrando com `42P10`). Sem ele o `upsert` falhava e reindexar duplicava linha. |
| Consulta | `semanticSearchProducts`: `embedText(query)` → `match_products`, hidratado pela RPC pública `search_products`. |
| Integração | `/buscar` une as listas por `product_id` (`mergeSemanticResults`). A textual mantém a ordem; a vetorial só acrescenta. Falha da vetorial → lista textual intacta. |

**Prova executada:** 12/12 produtos com embedding; `"caneca de ceramica branca"`
posicionou `Caneca Ceramica Personalizada` em 1º com `0.7025` e o 2º em `0.0898`.
`459/459` testes, `tsc` limpo, build OK.

**Limite honesto:** é similaridade **lexical**, não de sinônimo — `caneca` não se
aproxima de `xícara` por aprendizado. A dimensão 1536 casa com o schema já
aplicado; trocar por modelo real (OpenAI/Cohere) exige só regravar a tabela.

**Pendência operacional — RESOLVIDA em 11/12/2026.** `EMBEDDINGS_HOOK_SECRET`
definido em produção (Vercel) e espelhado no `vault` do Supabase;
`SUPABASE_SERVICE_ROLE_KEY` já existia. Migration
`20261211090000_agenda_reindex_embeddings.sql` criou `cron_reindex_embeddings()`
e o job `embeddings-reindex-daily` (04:40 diárias). Testado em produção:
`net._http_response` com `status_code 200`. Produto novo entra na busca vetorial
no reindex seguinte, sem ação manual.

> **Mitigado em 08/12/2026 (PR #28).** O reindexador existia sem nenhum chamador
> e, se chamado, usava o cliente anônimo — `upsert` em `product_embeddings` sob
> RLS de escrita, que nunca passaria. Agora `reindexProductEmbeddings` tem
> `.middleware([requireSupabaseAuth])`, exige `has_role(admin)` e usa
> `supabaseAdmin`, e o painel `/painel/admin/produtos` tem o botão "Reindexar
> busca". Ou seja: reindexar deixou de depender do segredo do hook. O
> `EMBEDDINGS_HOOK_SECRET` continua necessário só para o reindex automático.

### 3.2 Campos sem uso — CONCLUÍDA

> **Fechado em 08/12/2026.** As duas colunas ganharam uso; nenhuma é morta:
>
> - `leads.department` → **FEITO** na PR #6 (coletado no formulário de amostra e
>   exibido no painel).
> - `products.weight_grams` → **está em uso**: 12/12 produtos preenchidos.

`quote_cart_items.customer_notes` **não é mais campo sem escritor** — a nota
acima é de 08/12. O campo está ligado de ponta a ponta desde a
[PR #52](https://github.com/adm01-debug/Brindes_Web_V1/pull/52): o drawer lê e
grava `customer_notes` (`use-quote-cart.ts:290-316`, `quote-cart-drawer.tsx:100`),
`orcamento.index.tsx:127` envia ao `submit_quote_cart`, a migration
`20261218110000` põe o teto de 500, e `quote-cart-notes-contract.test.ts` mais
`schema-guards.test.ts:1329` travam o contrato `notes` × `customer_notes` contra
regressão. Detalhes em `AUDITORIA-2026-12.md`.

## 5b. Autorizações pendentes do dono

- **Rotacionar `service_role` e a senha do banco** (item 0.2).
- **Credencial do Google Cloud** para o provider OAuth nativo (item 2.7).
- **PAT permanente da Vercel** — a Vercel recusa criar token de longa duração
  por API/CLI (`Cannot create tokens for this app`), e o token de sessão morre
  em horas; por isso o deploy oficial é o da integração Git, não o do workflow.
- **#105** — bucket `kit-assets` + capa do kit (`supabase/migrations/20261213190000_bucket_kit_assets.sql`). **FEITO em 14/12/2026** — mesclada e aplicada em produção.
- **#109** — seed do ícone dos 12 termos de `tipo` (`supabase/migrations/20261213230000_seed_icone_termos_de_tipo.sql`); ensaio em Postgres 17 descartável publicado na PR. **FEITO em 14/12/2026** — mesclada e aplicada em produção; os 12 termos têm ícone no banco.
- **Nada mais pendente de código em 13/12/2026** — a #96 (DDL da audiência por
  período) foi autorizada, mesclada e está aplicada em produção.

> **#62 — fechada.** Mesclada em 10/12/2026 e **aplicada em produção**: a
> versão `20261210150000` está em `supabase_migrations.schema_migrations`,
> `information_schema.role_table_grants` voltou **0** grants de escrita para
> `anon` em `public`, `DELETE /rest/v1/favorites` e `POST /rest/v1/leads`
> anônimos respondem **401** e `GET /rest/v1/products` e `/categories`
> continuam **200**.



> Hist?rico do que essas autoriza??es destravaram e das rodadas de revis?o em
> [`historico/`](./historico/): dez arquivos, um por frente (se??o 5 antiga,
> fechamentos de 10 a 18/12, quatro a d?cima rodada de 18 a 27/12). O registro
> desta sess?o (31/12/2026) est? em
> [`historico/decima-rodada-refs-de-resgate-e-retencao-2026-12-27.md`](./historico/decima-rodada-refs-de-resgate-e-retencao-2026-12-27.md).

---
