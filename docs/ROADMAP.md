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

| #   | Ação                                                             | Estado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | ~~**Merge do PR #4**~~                                           | **FEITO** — mergeado em 04/12; `main` serve o código corrigido                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 0.2 | **Rotacionar `service_role` key e senha do banco**               | **PENDENTE — prioridade**. Acompanhamento: [#206](https://github.com/adm01-debug/Brindes_Web_V1/issues/206) (prazo sugerido 07/01/2027). A `migrate-helper` que expunha a `service_role` foi **removida de produção** em 06/12 (404 confirmado), mas a chave em si nunca foi trocada. Ver [`SEGURANCA.md`](./SEGURANCA.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 0.3 | **Subir as fotos dos 12 produtos**                               | **FEITO em 09/12/2026** — 12 ilustrações 1200×1200 no ar; trocar por foto real quando houver. Filtros **ligados** em 08/12/2026 (migration `20261208140000_seed_product_facets_catalogo.sql`): `product_facets` tinha 0 linhas e nenhuma vitrine devolvia produto; agora são 18 vínculos cobrindo 12 de 12 produtos no eixo `tipo`, com 9 termos contando produto em `facet_term_counts`. Verificado no dev server sobre a `main`: `/tipos-de-brinde/canecas-personalizadas` lista Caneca + Kit, `/tipos-de-brinde/eletronicos-e-powerbanks` lista Pen Drive + Power Bank, `/tipos-de-brinde/mochilas-e-bolsas` lista Ecobag + Kit + Mochila; a query de `product-facet-links` com chave anônima devolve o grupo `Tipo de brinde`. O mapa é curado: o matcher por `match_keywords` casava com o **nome da categoria** e ligava caneca a `garrafas-e-squeezes` e copo a `canecas-personalizadas` — esses dois pares foram descartados. Eixo **`categoria` semeado** em 08/12/2026 (migration `20261208150000_seed_facet_terms_categoria.sql`): o eixo existia com `hub_path='/categorias'` e **0 termos**, embora `/categorias` estivesse mapeado como hub — agora 10 termos espelham as 10 `categories` ativas e cobrem 12 de 12 produtos, então `/buscar?facetas=<slug>` filtra por categoria. Junto veio um bug de rota: `product-facet-links` e `facet-related` montavam o link com o **hub** (`/categorias/<slug>`, inexistente) em vez da vitrine `/categoria/<slug>`; criado `FACET_AXIS_TERM_PATH` em `src/lib/facets.ts` e coberto por teste em `schema-guards.test.ts`. Verificado no dev server: `/categoria/canecas-e-copos` e `/buscar?facetas=canecas-e-copos` listam Caneca + Copo Térmico; `/categorias` lista as 10; sitemap/render (18 testes de crawl e SSR) verdes. Eixos **`evento`, `publico` e `data`** ligados em 08/12/2026 (migration `20261208180000_backfill_facetas_evento_publico_data_kits.sql`): os 28 termos existiam ativos com **0 vínculos** em `product_facets`, as 12 `commemorative_dates` com **0 linhas** em `product_commemorative_dates` e os 4 kits `is_active` com **0 linhas** em `kit_items` — então `/brindes-por-evento/<slug>`, `/brindes-por-publico-alvo/<slug>`, `/brindes-por-data/<slug>` e `/datas-comemorativas/<slug>` abriam vazias e `/kit/<slug>` só mostrava "ainda não tem itens", com o botão "Adicionar todos" desabilitado. Agora são 35 vínculos em `evento`, 33 em `publico` e 31 em `data` (espelhados em `product_commemorative_dates`), 15 `kit_items` com `suggested_quantity` = mínimo vendável do produto, e o termo `publico/pet` foi desativado — o catálogo não tem brinde para pet e vitrine vazia indexada custa ranking (reativar quando entrar o primeiro produto). Verificado no dev server: `formatura`, `feminino`, `infantil`, `páscoa` e `natal` listam produto no HTML do SSR e `/kit/boas-vindas` mostra os 4 itens com "Adicionar todos os 4 itens" ativo. O hub de faceta passou a usar `useSuspenseQuery` em `facetCountsQO`: antes os selos "N produtos" e a ordem "com produto primeiro" só apareciam depois do JavaScript carregar. Moderação **feita** em 08/12/2026: os 12 foram aprovados pelo admin `ti@promobrindes.com.br` (12 registros em `audit_log`, `moderated_at` e `moderated_by` preenchidos). Leitura anônima confirmada pela REST API (`products` → 12 linhas) e as páginas públicas respondem 200 mostrando produto: home, `/buscar?q=caneta`, `/categoria/canecas-e-copos`, `/produto/<id>`, `/ofertas` e `/sitemap-produtos.xml`. **Imagens no ar desde 09/12/2026:** `product_images` estava em 0 linhas, então toda vitrine mostrava placeholder. Foram geradas 12 ilustrações 1200×1200 (PIL, paleta da marca) e gravadas em `product-images` sob `promo-brindes/<slug>.png`, com `alt_text` descritivo terminando em "(imagem ilustrativa)". Verificado: 12 linhas em `product_images` (12 produtos distintos), `storage_object_is_public()` verdadeiro para os 12 caminhos, `/i/product-images/promo-brindes/caneca.png` devolve 302 com assinatura e o arquivo baixa como `image/png` 1200×1200 (88 KB), o HTML de SSR da home e de `/produto/<id>` já sai com `<img src="/i/product-images/...">`, e `/api/public/og/produto/<id>` responde 200 usando a imagem. **Ainda são ilustrações, não fotos do produto real** — quando houver foto, é subir pelo formulário do painel, que substitui a imagem e apaga o arquivo antigo pela trigger. |
| 0.4 | ~~**Excluir branches já incorporadas**~~                         | **FEITO** em 06/12. Antes de excluir, cada branch foi comparada por árvore Git (`rev-parse <ref>^{tree}`) contra a `main`: as 5 tinham árvore **byte a byte idêntica** a um commit da `main`. Tags `arquivo/20261206/*` enviadas ao GitHub. Sobraram só `main` e a PR #5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 0.5 | ~~**Aplicar a migration da limpeza de Storage (PR #15)**~~       | **FEITO** em 08/12/2026. `storage_purge_orphans`, `product_images_delete_storage` e `companies_cleanup_assets` comparavam `extract_storage_path(url, bucket)`, que só reconhece URL com `/<bucket>/`, mas o app grava o caminho puro (`product-form.tsx`: `url: img.path`; `painel.perfil.tsx`: `logo_url: path`) — a varredura apagaria **toda** foto e todo logo, e as duas triggers nunca removiam arquivo. Corrigido, aplicado e registrado em `schema_migrations`; os dois jobs semanais (`storage-purge-orphans-product-images` e `-company-assets`) existem em `cron.job`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 0.7 | ~~**Management API do Supabase devolvendo `Invalid access token`**~~ | **RESOLVIDO em 12/12/2026.** O sintoma nunca foi um token inválido: era um token emitido para outro projeto. Com a credencial certa (`00 - Supabase - Credenciais/Brindes_Web_V1.txt`), `GET https://api.supabase.com/v1/projects/<ref>` responde **200** e o projeto `styrwgbaiexckidrmnha` aparece na listagem. Limite conhecido: esse token só tem escopo de projeto — `GET /v1/organizations` responde `Missing required permission(s): organizations_read`, então nada que exija escopo de organização funciona com ele. Antes de concluir que está quebrado, teste com `curl -H "Authorization: Bearer $TOKEN" https://api.supabase.com/v1/projects`. |
| 0.6 | **Deploy da Vercel (congelamento silencioso)** | **FECHADO em 24/12/2026.** O congelamento de dezembro **não** foi `VERCEL_TOKEN`: dos 100 deploys recentes, 68 estavam `CANCELED` e todos apontavam para `#ignored-build-step`. O campo *Ignored Build Step* do projeto estava com o comando literal `exit 0` — nesse campo, sair com 0 quer dizer **pule este build**, então todo push era cancelado. O token sempre funcionou (`GET /v9/projects/prj_vyHt1KF1jCzHuwrAiD3cGgK9jypM?teamId=team_MhzzrRgj5WOTw9VgJ1lmV9HD` responde 200). Correção: o campo foi apagado (deploy de `1ab8862` subiu `READY`, `brindes-web-v1.vercel.app` com `/`, `/empresas`, `/buscar`, `/categorias` em 200) e foi regravado com a regra que só dispensa build de commit que mexeu apenas em `docs/`, `*.md` e `graphify-out/` — testada com SHAs reais antes de gravar. O workflow [`deploy-producao.yml`](../.github/workflows/deploy-producao.yml) ficou assim: o `link` mira o projeto pelo **id** (`VERCEL_PROJECT_ID`), não pelo nome/slug (nome errado devolve "You do not have access to the specified account" e fazia o workflow acusar token inválido); e o fallback do CLI apaga o *Ignored Build Step* antes de publicar e restaura no fim, porque ele só roda quando a integração Git não publicou e, nesse caso, precisa mesmo publicar. O `deploy` do CLI também deixou de terminar verde sem URL de produção. **Continua valendo:** o plano Hobby aplica _Deployment rate limited — retry in 24 hours_ em picos (`25cb597`, só documentação, ficou sem deploy por isso) — não trate "Vercel: failure" como sinal de código quebrado, e desconfie de `CANCELED` com `#ignored-build-step` antes de culpar credencial. |
| 0.8 | **Revisar as tags `arquivo/`** — a partir de **março/2027** | **AGENDADO em 24/12/2026, com a padronização concluída em 25/12/2026.** Acompanhamento: [#209](https://github.com/adm01-debug/Brindes_Web_V1/issues/209). Não é tarefa pendente hoje: as tags são o único backup de branches já excluídas e apagá-las agora recria o risco de perder trabalho. Critério da revisão, a medir em março/2027: (1) commit da tag já está na `main` (`git merge-base --is-ancestor`); (2) `git diff --name-status origin/main <tag>` sem nenhum `A` — nenhum arquivo exclusivo; (3) se houver `A`, cada arquivo tem que estar explicado (renomeado na `main`, removido de propósito, ou lixo `Zone.Identifier`). Medição de 24/12/2026 nas 43 tags de então: 2 mergulhadas na `main`, 32 com `A=0`, 1 com diff vazio, e as 9 restantes inspecionadas uma a uma sem conteúdo exclusivo real (`Zone.Identifier`, arquivos que a `main` renomeou ou removeu de propósito, e 2 migrations do stash que a `main` superou com versão mais dura). **Composição medida em 25/12/2026 depois da padronização: 46 tags — 44 `arquivo/` no formato canônico `arquivo/AAAAMMDD/` (5 de `20261206`, 1 de `20261210`, 21 de `20261212`, 7 de `20261213`, 2 de `20261214`, 4 de `20261223`, 4 de `20261224`) e 2 de `backup/`** (`renomeacao-tags-2026-12-24`, `padronizacao-tags-2026-12-25`). As 21 tags que usavam hífen na pasta (`2026-12-12/` 12, `2026-12-13/` 7, `2026-12-14/` 2) foram **apagadas só depois da prova byte a byte**: nas 16 leves o commit era o mesmo (`git rev-parse` igual), nas 5 anotadas o objeto de tag era idêntico linha a linha exceto a linha `tag <nome>` e apontava para o mesmo commit — **21 de 21 pares, 0 divergência**, paridade local↔remoto confirmada (46 = 46). Antes de apagar, foram criados `backup/padronizacao-tags-2026-12-25` e o bundle offline `~/projetos/_tmp/copilot/brindes-tags-2026-12-25.bundle` (`git bundle --all`), que restaura qualquer ref se algo faltar. **Na revisão de 2027, as mais redundantes são as `20261212/` (21) e `20261213/` (7)** — começar por elas; já não existe mais nenhum nome fora do padrão. Formato do nome a partir daqui: ver `AGENTS.md` (`arquivo/<AAAAMMDD>/<nome>`). **Medição de 26/12/2026 — o mesmo critério acima foi rodado nas 44 tags `arquivo/` e o resultado é `3` na `main`, `32` com `A=0`, `0` com diff vazio e `9` com `A`, sobrevivendo os mesmos 9 de 24/12 e restando só um item a explicar, que já está resolvido: `arquivo/20261212/copia-sem-git-20261129` tem 23 `A`, sendo **15 lixo `:Zone.Identifier`** e **8 arquivos que a `main` substituiu por rota própria** — `public/.well-known/security.txt`, `public/security.txt` e `public/opensearch.xml` viraram `src/routes/security[.]txt.ts` e `src/routes/opensearch[.]xml.ts` (os três caminhos respondem **200** em produção), `src/routes/sitemap-produtos.$page[.]xml.ts` virou `sitemap-produtos.{$page}[.]xml.ts` (seção 1.3 deste documento), `src/lib/sanitize.ts` foi removido de propósito (seção 1.4) e `supabase/functions/migrate-helper/index.ts` é o helper desativado citado em `src/routes/README.md`. As outras 8 tags com `A` têm 4 a 7 arquivos cada, todos nas mesmas categorias. Sítio de 26/12/2026: **0 tag com conteúdo exclusivo real**, nenhuma pendência nova — a lista de 2027 continua sendo exatamente as `20261212/` e `20261213/`. |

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

> Acompanhamento: [#207](https://github.com/adm01-debug/Brindes_Web_V1/issues/207) (prazo sugerido 30/01/2027).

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

| Camada      | Entrega                                                                                                                                                                                                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vetorização | `src/lib/embeddings.ts` — hash de n-gramas → vetor 1536 normalizado. Determinístico, sem chave e sem custo por token.                                                                                                                                                                                                                      |
| Escritor    | `POST /api/public/hooks/embeddings` — reindexação incremental. Exige `x-embeddings-secret` = `EMBEDDINGS_HOOK_SECRET`; sem a variável responde 503, nunca fica anônimo.                                                                                                                                                                    |
| Banco       | migration `20261206210000_embeddings_sync.sql` — trigger de `updated_at`; `UNIQUE (product_id)` pela `20261208130000_embeddings_unique_product_id.sql`, porque a guarda da primeira comparava com a primary key `(id)` e pulava o bloco (o `upsert` seguia quebrando com `42P10`). Sem ele o `upsert` falhava e reindexar duplicava linha. |
| Consulta    | `semanticSearchProducts`: `embedText(query)` → `match_products`, hidratado pela RPC pública `search_products`.                                                                                                                                                                                                                             |
| Integração  | `/buscar` une as listas por `product_id` (`mergeSemanticResults`). A textual mantém a ordem; a vetorial só acrescenta. Falha da vetorial → lista textual intacta.                                                                                                                                                                          |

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

## 5. PRs abertos aguardando CI/revisão

> **Atualização de 14/12/2026.** A #103 (ícone da categoria na vitrine), a #104
> (seed do ícone das 10 categorias), a #108 (ícone do termo de faceta no hub, na
> vitrine e na tela de admin, `painel.admin.facetas.tsx`), a **#109** (ícone dos 12
> termos do eixo `tipo`) e a **#105** (bucket `kit-assets` + capa do kit) estão
> mescladas. A #109 e a #105 foram **aplicadas em produção em 14/12** (as
> migrations rodaram com `ON_ERROR_STOP=1` e estão registradas em
> `supabase_migrations.schema_migrations`), e o resultado foi conferido **no
> banco**: os 12 termos de `tipo` têm ícone e nenhum ficou `NULL`; o bucket
> `kit-assets` existe privado com limite de 5 MB e cinco MIMEs;
> `storage_object_is_public` ganhou o caso do kit. Conferido **também no HTML**,
> depois que a Vercel voltou (~11:35Z): `/tipos-de-brinde` mostra os 12 ícones
> próprios (`Coffee`, `Shirt`, `PenTool`, `GlassWater`, `Backpack`,
> `NotebookPen`, `KeyRound`, `BatteryCharging`, `Utensils`, `Umbrella`, `Crown`,
> `Leaf`) e **zero** `Sparkles`. Em `/kits` as capas passaram a aparecer no mesmo
> dia: os quatro kits estavam com `cover_url` nulo e caíam no placeholder. A capa
> passou a ser um **mosaico 1280×720 das imagens dos produtos que compõem o kit**
> (2×2, 2×1 + 1 para o kit de três itens) — dado real de `kit_items` +
> `product_images`, não desenho genérico — gravado em
> `kit-assets/promo-brindes/<slug>.png`, e `kits.cover_url` foi preenchido.
> Conferido **no HTML**: `/kits` lista as quatro capas, **zero** placeholder, e
> cada `/kit/<slug>` traz a sua; `/i/kit-assets/promo-brindes/<slug>.png` serve os
> bytes exatos do arquivo publicado (51.206 / 49.971 / 50.722 / 41.511), via
> redirect assinado — bucket privado resolvido pelo proxy, não mais 404/403.
> **Foto real continua pendente**: não existe foto no sistema — as 12 imagens de
> produto são ilustrações de 09/12, então o mosaico herda essa ilustração. Trocar
> por foto quando o fornecedor tiver. Os arquivos estão em `~/projetos/_tmp/copilot`
> (`kit-<slug>-v2.png`; a primeira versão geométrica ficou como `-v1`).
> Reversível com `UPDATE kits SET cover_url = NULL`.

**Nenhum PR aberto em 13/12/2026** — as #96, #98, #99 e #100 fecharam no
mesmo dia (seções 10 a 12). A **#76** (workflows, regra 8) foi
autorizada pelo dono e mesclada em 12/12/2026 — ela não corrige defeito de
produto: faz o alarme de deploy parar de acusar congelamento falso quando o
`VERCEL_TOKEN` expira, perguntando ao GitHub (`deployments`) em vez do token.
As #77, #78, #79, #80 e #81 (documentação e tipos) também fecharam.
A #66 foi autorizada e mesclada em 11/12/2026; #52, #56, #62, #64 e #65 também
fecharam; #57 foi substituída pela #58 (mesmo conteúdo, mesclada).

| PR                                                           | O que resolve                                                                                                                                                                                                 | Estado |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| [#52](https://github.com/adm01-debug/Brindes_Web_V1/pull/52) | Bug de perda de dado no carrinho (`customer_notes` vs `notes`, acima); 6 itens de a11y/dedupe que sobraram depois de reconciliar contra os 51 PRs já mesclados | MESCLADA |
| [#56](https://github.com/adm01-debug/Brindes_Web_V1/pull/56) | Banco criado só com migrations quebrava `/kits` e o chat | MESCLADA |
| [#62](https://github.com/adm01-debug/Brindes_Web_V1/pull/62) | Revoga escrita anônima nas tabelas de `public` — **MESCLADA em 10/12 e aplicada em produção** | MESCLADA |
| [#64](https://github.com/adm01-debug/Brindes_Web_V1/pull/64) | Guard de fonte única das credenciais do Supabase (teste resgatado de outra branch) | MESCLADA |
| [#65](https://github.com/adm01-debug/Brindes_Web_V1/pull/65) | `alt_text` da foto voltava a chegar na galeria da página de produto | MESCLADA |
| [#68](https://github.com/adm01-debug/Brindes_Web_V1/pull/68) | Banco descartável do CI em porta própria do runner (colisão com a 54322 local) | MESCLADA |
| [#69](https://github.com/adm01-debug/Brindes_Web_V1/pull/69) | `icon-512.png` era JPEG com extensão `.png`; agora PNG real + `icon-192.png` | MESCLADA |
| [#70](https://github.com/adm01-debug/Brindes_Web_V1/pull/70) | `og:image` de produto/empresa saía em SVG, que crawler social recusa | MESCLADA |
| [#66](https://github.com/adm01-debug/Brindes_Web_V1/pull/66) | Derruba 4 índices redundantes (DDL) | **MESCLADA em 11/12/2026** |
| [#73](https://github.com/adm01-debug/Brindes_Web_V1/pull/73) | Agenda o reindex diário de embeddings (`cron_reindex_embeddings`, `pg_cron`+`pg_net`) | MESCLADA |
| [#75](https://github.com/adm01-debug/Brindes_Web_V1/pull/75) | `BANCO-DE-DADOS.md` passa a bater com o banco: 137 migrations, 93 policies, 15 jobs de cron nomeados, 14 RPCs admin documentadas | MESCLADA |
| [#76](https://github.com/adm01-debug/Brindes_Web_V1/pull/76) | Alarme de deploy deixa de acusar congelamento falso quando o `VERCEL_TOKEN` expira | **MESCLADA em 12/12/2026** |
| [#77](https://github.com/adm01-debug/Brindes_Web_V1/pull/77) | `README`/`OPERACAO`/`ARQUITETURA` passam a bater com o código: 508 testes em 38 arquivos, 11 hooks, CSP com nonce | MESCLADA |
| [#78](https://github.com/adm01-debug/Brindes_Web_V1/pull/78) | `ROADMAP` deixa de mandar autorizar a #66 (já aplicada) e volta a listar o que de fato espera o dono | MESCLADA |
| [#79](https://github.com/adm01-debug/Brindes_Web_V1/pull/79) | `BANCO-DE-DADOS` registra que o Management API funciona; o item 0.7 era token de outro projeto | MESCLADA |
| [#80](https://github.com/adm01-debug/Brindes_Web_V1/pull/80) | `types.ts` deixa de declarar `get_admin_metrics_range`/`metrics_daily_snapshot` (RPCs apagadas) + guarda a classe de bug | MESCLADA |
| [#81](https://github.com/adm01-debug/Brindes_Web_V1/pull/81) | `SEGURANCA` derruba duas travas que não existem mais (merge de PR não é exclusivo do dono; o stash já não existe) | MESCLADA |

> **#66 — autorizada e aplicada em 11/12/2026.** Mesclada e a migration
> `20261211200000_dropa_indices_redundantes.sql` aplicada em produção:
> `idx_companies_owner`, `categories_slug_lower_uniq`,
> `idx_product_price_tiers_product_qty` e `idx_product_facets_term_product`
> não existem mais em `pg_indexes`; os quatro que preservam a unicidade/
> cobertura (`companies_owner_id_key`, `uq_categories_slug_lower`,
> `uq_product_price_tiers_product_min`, `idx_product_facets_term`) seguem lá.
> 137 migrations do repo = 137 registradas em `schema_migrations`.

## 5b. Autorizações pendentes do dono

- **Rotacionar `service_role` e a senha do banco** (item 0.2) — [#206](https://github.com/adm01-debug/Brindes_Web_V1/issues/206).
- **Credencial do Google Cloud** para o provider OAuth nativo (item 2.7) — [#207](https://github.com/adm01-debug/Brindes_Web_V1/issues/207).
- **PAT permanente da Vercel** — a Vercel recusa criar token de longa duração
  por API/CLI (`Cannot create tokens for this app`), e o token de sessão morre — [#208](https://github.com/adm01-debug/Brindes_Web_V1/issues/208).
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

## Quarta rodada — deriva entre produção e as migrations — 18/12/2026

As três primeiras rodadas perguntaram "o que está no banco e não tem tela?". Esta
pergunta é a inversa e vale mais para o seu medo de perder trabalho: **existe no
banco de produção algum objeto que nenhuma migration declara?** Se existir, foi
alguém mexendo direto no painel do Supabase, e some na primeira reconstrução do
banco — inclusive na que a CI faz a cada PR.

| Dimensão | Produção | Declarado nas migrations | Veredito |
| --- | --- | --- | --- |
| Edge Functions | 0 implantadas | 0 (não há `supabase/functions/`) | nada a perder; nenhuma chamada `functions.invoke` no código |
| Triggers | 54 (53 em `public` + `on_auth_user_created` em `auth.users`) | 55 | **paridade total** |
| Policies de RLS | 91 em `public` | 91 citadas pelo nome | **paridade total** |

Dois nomes aparecem nas migrations sem par em produção, e os dois são esperados:

- `metrics_daily_set_updated_at` — ficava em `metrics_daily`, tabela derrubada de
  propósito em `20261212140100_dropa_tabela_metrics_daily.sql`.
- `on_auth_user_created` — **falso positivo da primeira consulta**, que filtrava
  `nspname = 'public'`. O gatilho vive em `auth.users` (é ele que chama
  `handle_new_user`) e está ativo (`tgenabled = 'O'`). Conferido antes de
  reportar: um gatilho de cadastro ausente derrubaria todo signup, e teria sido
  um alarme falso grave.

> Terceira lição: consulta de catálogo com filtro de schema não prova ausência,
> prova ausência *naquele schema*. O objeto mais crítico do sistema mora fora do
> `public`.

## Quinta rodada — buckets e cron — 18/12/2026

As rodadas anteriores olharam tabela, função, policy, gatilho e enum. Faltavam
os dois objetos que não aparecem em `information_schema`: **buckets de storage**
e **agendamentos de `pg_cron`**. É ali que estava o trabalho parcial mais caro
desta sessão.

Produção tem **4 buckets** e **15 jobs ativos**. Cruzando os dois:

| Bucket | Objetos | Gatilho de remoção | Varredura de órfãos | Agendada |
| --- | --- | --- | --- | --- |
| `product-images` | 12 | sim | sim | 04:35 dom |
| `company-assets` | 0 | sim | sim | 04:50 dom |
| `kit-assets` | 4 | **não** | **não** | **não** |
| `chat-attachments` | 0 | **não** | **não** | **não** |

`storage_purge_orphans` nasceu **genérica na assinatura e específica no corpo**:
aceita `_bucket text`, e a primeira coisa que faz é
`IF _bucket NOT IN ('product-images','company-assets') THEN RAISE EXCEPTION`.
Outro agente montou o ciclo inteiro — gatilho apaga, `storage_cleanup_enqueue`
guarda o que falhou, worker drena de 5 em 5 minutos, varredura semanal pega o
resto — e aplicou em metade dos buckets.

O custo real de cada metade que faltou:

- **`kit-assets`** — `kits` tem policy "Admins manage kits" com `cmd = ALL`, ou
  seja o admin apaga kit de verdade, e trocar a capa é edição corriqueira. Nos
  dois casos o PNG antigo ficava no bucket. Os 4 objetos de lá nunca teriam como
  sair.
- **`chat-attachments`** — `messages` não tem policy de DELETE, o que à primeira
  vista dispensaria gatilho. Mas `messages_conversation_id_fkey` e
  `messages_sender_id_fkey` são `ON DELETE CASCADE` (`confdeltype = 'c'`), e
  gatilho de linha dispara em cascata: apagar a conversa ou a conta levava a
  mensagem e deixava o anexo. E como o upload acontece **antes** do INSERT, o
  bucket guardava o rastro de toda tentativa falhada — entre 23/07 e 18/12 a
  mensagem só-com-anexo era impossível, então *toda* tentativa falhava.

Fechado em `20261218090000_limpeza_storage_kits_e_anexos.sql`: dois gatilhos
novos espelhando `companies_cleanup_assets`, dois ramos novos na varredura (os
dois existentes ficam **byte a byte intactos**, mesma assinatura `(text, integer)`
— substituição, não sobrecarga) e as duas linhas de `cron.schedule`, porque sem
agendamento a função seria só uma promessa.

### Guarda acrescentada

Todo bucket criado em migration precisa de ramo em `storage_purge_orphans` **e**
de um `cron.schedule` que o cite. Conferida nos dois sentidos: passa com a
correção (144 testes no arquivo, 599 no total) e, sem ela, acusa exatamente
`['chat-attachments', 'kit-assets']`.

> Quarta lição: assinatura genérica não prova cobertura genérica. `(_bucket text)`
> parecia servir para qualquer bucket e servia para dois — a lista estava no
> corpo, e o `RAISE EXCEPTION` só aparece para quem chama com o nome errado.


## Sexta rodada — rotas de API, segredos e Vercel — 18/12/2026

Última fronteira: o que vive fora do Postgres.

**Rotas de API (8).** Todas têm consumidor confirmado. A única sem nenhuma
referência no frontend é `hooks/indexnow` — e ela é chamada de dentro do banco,
por `cron_ping_indexnow` (job 28). Verificado, não inferido.

**Os dois hooks funcionam de verdade em produção**, o que `net._http_response`
prova melhor que qualquer leitura de código:

| Hook | Último resultado | Resposta |
| --- | --- | --- |
| `/api/public/hooks/embeddings` | 17/12 04:40 | `200` · `{"indexed":0,"skipped":12,"total":12}` |
| `/api/public/hooks/indexnow` | 17/12 04:20 | `200` · `{"ok":true,"submitted":0,...}` |

O `skipped:12` de 12 é o esperado: o reindex é incremental e nenhum produto teve
o texto indexado alterado desde a última passada. Ou seja, a pendência que o §3.1
registrava está realmente fechada — não só agendada.

**Vercel: não consegui conferir.** `api.vercel.com` responde
`forbidden / "Trying to access resource under scope \"juca1\". You must
re-authenticate to this scope"`, com `saml: true`. É re-autenticação SAML do
escopo, não permissão desta sessão. Fica em aberto a conferência de que toda
variável que o código exige (`CRAWL_BASE_URL`, `EMBEDDINGS_HOOK_SECRET`,
`INDEXNOW_HOOK_SECRET`, `PRODUCT_VIEW_SALT`, `SUPABASE_SERVICE_ROLE_KEY`,
`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) está configurada lá. As
duas que dava para conferir pelo lado do banco estão certas: o `200` dos dois
hooks acima só acontece com o segredo correspondente no lugar.

### Vercel conferida pelo outro lado

A API da Vercel está fechada por SAML, mas quase toda variável deixa rastro
observável — ou no site servido, ou no banco. Conferido de fora:

| Variável | Prova | Veredito |
| --- | --- | --- |
| `SUPABASE_URL` + chave de serviço | `/api/public/health` → `200` `{"db":"ok"}` | configurada |
| `VITE_SUPABASE_URL` | `styrwgbaiexckidrmnha.supabase.co` no HTML servido | configurada |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` no HTML servido | configurada |
| `CRAWL_BASE_URL` | `sitemap.xml` emite URL absoluta do domínio | configurada |
| `EMBEDDINGS_HOOK_SECRET` | `net._http_response` → `200` | configurada |
| `INDEXNOW_HOOK_SECRET` | `net._http_response` → `200` | configurada |
| `PRODUCT_VIEW_SALT` | — | **indeterminada** |

As duas rotas de escrita respondem: `POST` com corpo inválido devolve `400`
`{"error":"invalid"}` em `hooks/product-view` e em `hooks/web-vitals`, o que
prova que estão implantadas e chegam na validação (sondagem sem efeito
colateral: nada é gravado).

**`PRODUCT_VIEW_SALT` é o único ponto cego, e é o que mais importa.** `hashIp`
cai num `FALLBACK_SALT` fixo quando a variável não existe, então o hook funciona
igual e nada quebra — é por isso que não dá para inferir de fora. Mas o
comentário da própria função diz o custo: sem salt secreto o hash é reversível
por força bruta, porque o espaço de IPv4 cabe numa tabela pré-computada. E
`product_views` é legível por admin **e por dono de empresa**. Vale conferir no
painel da Vercel se a variável está lá.

Investigado e descartado como falso alarme: as 3 linhas de `product_views` têm
`ip_hash` nulo, o que à primeira vista sugeria salt ausente. São anteriores a
12/12, quando o hook passou a mandar o hash; `product_views_dedupe` trata nulo
de propósito ("sem `ip_hash` não há como identificar o visitante: a linha
entra"). A última visualização é de 09/12, mas isso não prova nada sobre o hook
— são 12 produtos e tráfego baixo. Não dava para provar o caminho de escrita ao
vivo sem inventar uma visualização na contagem de produção, e não inventei.

## Sétima rodada — as migrations aplicadas em produção, e a regressão que isso revelou

As sete migrations pendentes (`20261218030000` a `20261218090000`) foram aplicadas em produção
e registradas em `supabase_migrations.schema_migrations`. Cada uma foi verificada ao vivo no
catálogo e, mais importante, por teste de comportamento dentro de um bloco que termina em
`RAISE EXCEPTION`, de modo que toda escrita de teste é revertida. Oito comportamentos conferidos,
oito corretos: o perfil da empresa volta a gravar (e lixo continua recusado), mensagem só com
anexo entra, mensagem vazia continua recusada, `leads` aceita `archived` (e recusa status
inventado), `search_products` aceita o recorte por ids, e a varredura de órfãos aceita os quatro
buckets. O mute foi testado em três estados — sem mute notifica, com mute silencia, mute expirado
volta a notificar — e o preview de uma mensagem só com anexo mostra o nome do arquivo.
Ao final, uma consulta confirmou zero resíduo de teste em produção.

### A lição cara: o banco não pode chegar antes do frontend

A migration `20261218050000` trocou o CHECK de `messages.body` por
`body IS NULL OR length(btrim(body)) BETWEEN 1 AND 4000`. Correto para a UI corrigida, que envia
`NULL`. Mas a UI **publicada** envia `body: ""` ao anexar arquivo
(`painel.mensagens.$id.tsx`, `body: trimmed.length > 0 ? trimmed : ""`), e `btrim('')` tem
comprimento 0 — fora do intervalo. Como o banco foi migrado antes de o PR do frontend ser
mesclado e publicado, anexar arquivo no chat quebrou em produção com `check_violation`.
A falha foi reproduzida ao vivo, com o payload exato da UI publicada, antes de qualquer correção.

O erro de raciocínio não foi o CHECK: foi tratar migration e frontend como se fossem publicados
juntos. Eles não são. **Toda migration tem de ser compatível com o frontend que já está no ar,
não só com o que vai subir junto dela.** O CHECK corrigido (`20261218100000`) expressa a regra de
negócio literal — texto de verdade (1..4000) **ou** anexo — e por isso aceita as duas formas de
corpo vazio, `NULL` e `''`, desde que haja anexo. Não existe mais janela de regressão entre
aplicar o banco e publicar o código.

Três guardas novas em `schema-guards.test.ts` fecham a classe inteira do erro: o CHECK de
`messages.body` precisa citar `attachment_url` (sem isso ele não distingue "vazio com anexo" de
"vazio sem nada", e necessariamente proíbe um ou libera o outro), precisa tolerar string vazia e
não só `NULL`, e precisa aceitar o corpo que a tela de chat de fato atribui — esta última lê o
`src/` e compara com a última definição do CHECK nas migrations. Verificadas nos dois sentidos:
sem a migration corretiva as três falham; com ela, 147/147 no arquivo e 602/602 na suíte.

### Compatibilidade das demais migrations com o frontend publicado, conferida uma a uma

Depois dessa falha, as outras seis foram reexaminadas sob o mesmo critério:

- `030000` (CHECKs de `companies`) — estritamente mais permissiva: antes **nenhuma** gravação de
  perfil com link passava, porque a regex excedia o teto de repetição do Postgres. Só corrige.
- `040000` (validações server-side) — `start_conversation` passa a recusar acima de 4000
  caracteres. A UI publicada não tem contador (vem no PR do chat), então um texto gigante recebe
  erro em vez de passar. É a regra de negócio correta e o caso é raro; não quebra fluxo normal.
- `060000` (política de leitura do autor da pergunta) — só adiciona SELECT: mais permissiva.
- `070000` (`leads` aceita `archived`) — só remove um CHECK conjuntivo redundante: mais permissiva.
- `080000` (`search_products` com `_ids`) — o parâmetro novo tem `DEFAULT NULL`. As **cinco**
  formas de chamada presentes no código publicado foram testadas contra a nova assinatura de 15
  argumentos, e as cinco resolvem. Confirmado também de ponta a ponta pelo PostgREST, que já
  reconhece a assinatura nova: HTTP 200 com linhas reais, inclusive no recorte por ids.
- `090000` (limpeza de `kit-assets` e `chat-attachments`) — só adiciona gatilhos e agendamentos
  que removem arquivo órfão. Nenhum caminho do frontend depende de o arquivo continuar lá.

Os atributos de segurança de todas as funções tocadas foram reconferidos: as de gatilho e de cron
(`kits_cleanup_cover`, `messages_cleanup_attachment`, `storage_purge_orphans`, `on_message_insert`,
`handle_new_user`) são `SECURITY DEFINER` com `search_path` fixo e **sem** permissão para `anon`
nem `authenticated`; `search_products` e `submit_quote_cart` seguem executáveis por `anon`, como a
parte pública exige; `start_conversation` só por `authenticated`. Nenhum `GRANT` se perdeu no
`DROP FUNCTION` de `080000`.

## Oitava rodada — as 19 branches remotas, uma a uma

Até aqui a varredura olhou PRs abertos. Esta rodada olhou **todas as 19 branches remotas**,
inclusive as sem PR e as de PR fechado sem merge — o caso que mais ameaça perder trabalho.

Contagem de commits não prova nada: merge por squash deixa a branch "à frente" da `main` mesmo
com o conteúdo já incorporado. O teste usado foi `git cherry` (equivalência por patch-id) e,
onde ele acusou divergência, comparação de conteúdo arquivo a arquivo contra a `main`.

**Sete branches com zero commits não incorporados** (`fix-pendentes-261206-1730`,
`fix-cross-spawn-critico-261201-0748`, `fix-cross-spawn-bunlock-261201-0810`,
`fix-company-skeleton-2612081820`, `feat-busca-semantica-261206-2030`,
`feat-backfill-facetas-261208-1430`, `docs-regra-pastas-locais-261130-1000`) e
**duas idênticas à `main`** (`docs-numeros-migracoes-e-testes-261214-2320`, `computador_local`).
**Duas de PR mesclado**: #52 (`a11y-dedup-e-correcoes-261209`) e #53 (`admin-gestao-papeis-261210`).

### O PR #54 foi fechado SEM merge — e levava correções de segurança reais

`claude/resgate-stash-form-validation-261210` tinha 32 commits não incorporados por patch-id e
onze arquivos que não existem na `main`, entre eles cinco migrations com peso de verdade: RLS do
Storage **por objeto** em vez de por bucket (sem ela, foto de produto reprovado e logo de empresa
ainda `pending` ficam acessíveis a quem tem a chave publicável, que vai no bundle do navegador),
`featured_until` valendo na ordenação (destaque vencido continuava à frente para sempre), teto de
escrita anônima em `web_vitals_events`, policy que finalmente deixa o relatório de CSP gravar, e a
coluna `customer_notes` do carrinho.

Verificado item a item contra a produção: **os efeitos das cinco estão todos lá** —
`storage_object_is_public`, `plan_rank`, `web_vitals_rate_limit`, `customer_notes`, a policy de
Storage por objeto, a policy `security_events_insert_csp_anon` e o `search_companies` já usando
`plan_rank`. E, olhando as migrations da `main`, o motivo: outro agente **já havia resgatado**
esse trabalho sob outros nomes — `20261206120000_storage_rls_por_objeto`,
`20261206120100_featured_until_ordenacao`, `20261206120300_reconcilia_150000_160000` e
`20261208210000_restaura_objetos_fora_de_migration`. O PR foi fechado porque virou redundante,
não porque o trabalho foi jogado fora.

Os demais arquivos da branch estão **superados, não perdidos**: `robots.txt`, `opensearch.xml` e
`security.txt` estáticos deram lugar a rotas dinâmicas na `main` (`src/routes/robots[.]txt.ts`,
`opensearch[.]xml.ts`, `security[.]txt.ts` e `src/lib/security-txt.ts`) — melhores, e o arquivo
estático ainda apontava para o domínio antigo da Lovable. O `src/lib/supabase-env.ts` resolvia
sitemap vazio e `db: down` em produção; os dois estão resolvidos na `main` por outro caminho,
confirmado hoje com navegador real: `/api/public/health` devolve `db: ok` e `/sitemap.xml` sai
com URLs absolutas.

### O fragmento que de fato tinha ficado para trás

Uma peça escapou do resgate: a constraint `qci_customer_notes_len` existe em produção e
**nenhuma migration da `main` a criava**. A coluna, a UI e o contrato entre `notes` (automática,
guarda a referência de preço de tabela) e `customer_notes` (texto livre do comprador) chegaram
todos à `main` — só o teto de 500 caracteres ficou órfão no banco.

Isso não aparecia em produção justamente porque lá a constraint existe. Aparece em qualquer banco
recriado a partir das migrations: a CI monta um banco limpo a cada execução, e uma restauração,
um ambiente novo ou um preview nasceriam **sem teto** num campo de texto livre preenchido por
visitante anônimo. `20261218110000_resgata_limite_customer_notes.sql` fecha isso de forma
idempotente e sem `DROP`, então em produção não faz nada.

Duas guardas novas amarram as camadas: alguma migration precisa criar a constraint, e o teto do
banco precisa ser **o mesmo número** do `maxLength` do campo no drawer do carrinho (hoje 500 nos
dois). Se o campo aceitar mais que o banco, o comprador recebe erro cru do Postgres ao salvar; se
aceitar menos, o teto do banco vira letra morta. Verificadas nos dois sentidos.

### As duas branches sem PR nenhum

`claude_juca07/youthful-turing-yh1x7z` é **ancestral** de `resgate-stash-form-validation-261210`,
então seu conteúdo está contido no que já foi auditado acima. `autosave-tmp-test` não é ancestral
e difere em 46 arquivos da `main` e da outra branch, o que à primeira vista parece trabalho único —
mas é defasagem: é de 06/12 e a `main` andou muito desde então. Seus cinco commits foram
conferidos um a um **pelo conteúdo da `main`**, não pela mensagem: as versões do TanStack são
idênticas (`react-router` 1.170.41, `react-start` 1.168.60), `@tanstack/zod-adapter` não existe
em nenhuma das duas, `product_images.alt_text` é usado no card e na página do produto,
`isomorphic-dompurify` já saiu do `package.json`, e `/buscar` tem `loader` com `ensureQueryData`
(o SSR que o commit prometia). Tudo incorporado.

**Conclusão: nenhuma das 19 branches guarda trabalho que a `main` não tenha**, feito o resgate do
teto de `customer_notes`. As branches de PR fechado ou mesclado e as idênticas à `main` podem ser
apagadas com segurança; as cinco de PR aberto, só depois do merge.

### PRs fechados sem merge cuja branch já sumiu

Branch apagada é o caso em que trabalho some sem deixar rastro na lista de branches, então os
PRs fechados foram varridos à parte. São **dois** no repositório inteiro: o #54, auditado acima,
e o **#57** (`claude/infra-ci-banco-descartavel-261210-1230`), cuja branch não existe mais no
remoto — "infra: CI roda a suíte num banco montado pelas migrations".

Ele mexeu em um único arquivo, `.github/workflows/ci.yml` (+27/−0). Cada linha que o PR
adicionou foi comparada com a `ci.yml` da `main`: **todas estão lá**, e a `main` ainda foi além,
com nova tentativa de `supabase start` quando ele falha de forma transitória. Trabalho
incorporado e melhorado, não descartado. É por causa desse PR que uma CI verde hoje prova que as
migrations aplicam limpas e em ordem num banco do zero — a garantia que sustentou todas as
decisões de banco desta sessão.

## Nona rodada — a revisão adversarial das migrations, e o que ela provou

As oito migrations de 18/12 foram aplicadas em produção e verificadas pelo catálogo e por teste
comportamental. Isso não bastava, porque verificar uma migration contra o código da **branch**
responde a pergunta errada: banco e frontend não sobem juntos. Depois de a correção do CHECK de
`messages.body` ter revelado exatamente esse erro de raciocínio, cada migration foi revista por um
agente comparando o efeito no banco contra o código que está **publicado** (`origin/main`), com um
segundo agente tentando refutar cada achado.

Resultado: **seis achados confirmados, dois refutados, uma migration limpa**. Os confirmados foram
reverificados à mão contra produção antes de qualquer correção.

### O achado maior: o storage parou de apagar em agosto

Em 16/08/2026 a plataforma instalou a trigger `storage.protect_objects_delete` (linha 55 de
`storage.migrations`, `prevent-direct-deletes`), que recusa `DELETE` direto em `storage.objects`
com `42501` a menos que a GUC `storage.allow_delete_query` esteja em `'true'`. **Nenhuma das seis
funções de limpeza define essa GUC.** O `EXCEPTION WHEN OTHERS` engolia o erro e só enfileirava o
arquivo, e o `storage_cleanup_worker` falhava do mesmo jeito — então a fila nunca drenava. Desde
agosto, nenhum arquivo foi apagado de fato.

O mecanismo e a correção foram provados com teste protegido por rollback: sem a GUC, `RECUSADO`;
com `set_config('storage.allow_delete_query','true',true)`, `APAGOU(1 linha)`; e, o que decide o
caso, chamado como `authenticated` através de uma função `SECURITY DEFINER`, `APAGOU(1 linha)` com
`guc_apos=[false]`. `ALTER FUNCTION ... SET` não serve: o banco recusa com `42501 permission denied
to set parameter`. O reset vai **depois** do `GET DIAGNOSTICS`, porque `PERFORM` sobrescreve
`ROW_COUNT` — a primeira versão do gerador errava isso e faria a função concluir o contrário do que
aconteceu.

### Os outros cinco

- **`submit_quote_cart` estourava `leads.message`.** A função validava `v_msg` em 10..2000 mas
  gravava `v_full_msg`, que soma nome do item, quantidade, observação e até 500 caracteres de
  `customer_notes`. Os três CHECKs conjuntivos de `leads.message` dão teto efetivo de 2000, então
  a mensagem passava na validação e o `INSERT` morria com `23514` **no fim do envio**, depois de o
  comprador ter preenchido tudo. Corrigido em `20261218130000`: aplicado, registrado e provado em
  produção com rollback — mensagem longa agora devolve `22023` dizendo quantos caracteres cortar e
  nomeando o item, e a mensagem curta segue gravando (`leads_created=1`).

- **A tela de leads morria inteira por causa de um lead.** `20261218070000` liberou `archived`,
  que o frontend publicado não sabe desenhar: `STATUS_META[lead.status].className` virava
  `undefined.className` e, como o router define `defaultErrorComponent` sem `errorComponent` por
  rota, a página inteira era trocada pela tela de erro. O dono consegue gravar `archived` por
  PATCH com o próprio token — o `WITH CHECK` da policy não restringe coluna nem valor, e
  `trg_leads_sanitize` não toca em status. `statusMeta()` recebe `string`, não o union, de
  propósito: com o union o TypeScript apaga justamente o caso que quebra.

- **Os campos de URL da empresa aprovavam o que o banco recusa.** Os CHECKs julgam o texto
  **literal** gravado; `isHttpUrl` julga pelo construtor `URL`, que normaliza antes de julgar.
  Medido: `https:/exemplo.com.br`, `https:exemplo.com.br` e `https://exemplo.com/a b` passavam na
  tela. Como o painel envia as 13 colunas num único `.update()`, o perfil **inteiro** era perdido
  com `23514` e `pgErrorMessage` só sabia dizer "Valor não atende às regras de validação.", sem
  dizer qual campo. `type="url"` não salva: o Chrome não canonicaliza o valor do campo e o
  formulário não usa `pattern` nem desliga a validação nativa. Nota honesta: antes de
  `20261218030000` **qualquer** site não nulo morria com `2201B`, então aquela migration estreitou
  a falha em vez de criá-la.

- **A fila de perguntas passou a caber pergunta de outra empresa.** A tela dependia só do RLS.
  Desde que `20261218060000` deu ao autor o direito de ler a própria pergunta, a pergunta que o
  dono fez na loja de outra empresa cabia no `SELECT` dele e apareceria na fila de moderação dele,
  sem que ele pudesse respondê-la. Agora a consulta recorta por `company_id`.

- **`20261218080000` saiu limpa**: nenhum overload sobrando, `GRANT`s reemitidos, lista e ordem das
  colunas do `RETURNS TABLE` inalteradas.

### O que isso muda no jeito de trabalhar

A lição não é sobre nenhum CHECK em particular: é que **uma migration tem que ser verificada contra
o código publicado, não contra a branch**. Toda correção desta rodada ganhou guarda de regressão,
cada uma provada nos dois sentidos — sem a correção ela falha, com a correção passa. Uma delas lê o
`src/` e compara com a última definição do CHECK nas migrations, para que a próxima divergência
entre banco e tela apareça no commit em que nasce.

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
