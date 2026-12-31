# Onda 8: Desempenho, limpeza e documentação (parte 2 de 6): E162 a E170

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E162 · Paginar as páginas Brindes de A a Z e Empresas de A a Z

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E158, E159, E160, E161, E163, E166
- **Objetivo de negócio:** Produto e empresa além do milésimo continuam aparecendo no índice alfabético e no Google.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/brindes-a-z.tsx:57 e src/routes/empresas-a-z.tsx:53 pedem `.limit(3000)`, mas a API corta em 1.000 linhas por padrão (supabase/config.toml não define max_rows): do 1.001º item em diante nada aparece, sem erro.
- **Escopo, fazer:**
  1. Ler em páginas de até 1.000 com `.range()` e `count: "exact"`, expondo `?page=` validado como em brindes-por-data.$slug.tsx:15-16.
  2. Mostrar o PaginationNav e manter canonical e título por página; página além do fim devolve lista vazia, não 500.
  3. Teste unitário do cálculo de páginas e do intervalo para 1.500 itens.
- **Escopo, NÃO fazer:** Não mudar os filtros de publicação nem a ordem alfabética.
- **Arquivos/objetos esperados:** `src/routes/brindes-a-z.tsx`; `src/routes/empresas-a-z.tsx`; `src/components/pagination-nav.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "limit\(3000\)" src/routes` → nenhuma linha
  - [ ] Teste: 1.500 itens → 2 páginas, intervalos 0-999 e 1000-1499
  - [ ] `curl -s -o /dev/null -w "%{http_code}" "http://localhost:8080/brindes-a-z?page=2"` → 200
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: /brindes-a-z e /empresas-a-z respondem 200 em produção e mostram navegação quando passam de 1.000 itens
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E162)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E163 · Reduzir as fatias do sitemap de produtos para 1.000 URLs e paginar o sitemap de empresas

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E159, E160, E161, E162, E164, E166
- **Objetivo de negócio:** Todo produto e toda empresa publicados entram no sitemap; hoje, com catálogo maior, parte ficaria fora do Google sem erro.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/lib/sitemap-products.ts:20 define PRODUCTS_CHUNK_SIZE = 5000 e lê cada fatia com `.range` (:76); a API devolve no máximo 1.000 linhas, então da 1.001ª à 5.000ª URL de cada fatia nada sai. src/routes/sitemap-empresas[.]xml.ts:23 usa `.limit(5000)` com o mesmo corte.
- **Escopo, fazer:**
  1. Trocar PRODUCTS_CHUNK_SIZE para 1000 e conferir que countProductChunks (:43) e a rota sitemap-produtos.{$page}[.]xml.ts usam a constante.
  2. No sitemap de empresas, ler em laço de páginas de 1.000 até acabar, ou fatiar como o de produtos.
  3. Teste do cálculo: 1.500 produtos geram 2 fatias com intervalos 0-999 e 1000-1499.
- **Escopo, NÃO fazer:** Não mudar o formato das URLs nem o cache dos XML.
- **Arquivos/objetos esperados:** `src/lib/sitemap-products.ts`; `src/routes/sitemap-empresas[.]xml.ts`; `src/routes/sitemap-produtos.{$page}[.]xml.ts`; `src/lib/sitemap-xml.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "PRODUCTS_CHUNK_SIZE = 1000" src/lib/sitemap-products.ts` → 1 linha
  - [ ] `rg -n "limit\(5000\)" src/routes` → nenhuma linha
  - [ ] `npx vitest run src/lib/sitemap-xml.test.ts src/lib/seo-arquivos.test.ts` → passam
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: GET /sitemap-produtos.xml em produção responde 200 e a soma das URLs das fatias = produtos publicados
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E163)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E164 · Paginar a caixa de pedidos e a lista Meus produtos do painel do vendedor

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E160, E161, E163, E165, E166, E167
- **Objetivo de negócio:** Vendedor com muitos pedidos ou produtos vê todos, página a página, em vez de uma lista cortada em silêncio.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.leads.tsx:117-126 e painel.produtos.index.tsx:62-74 leem tudo sem paginação; acima de 1.000 linhas a API corta sem erro. Na caixa de pedidos, a busca por texto (estado `search`, :110) filtra só o que já foi carregado.
- **Escopo, fazer:**
  1. Nas duas telas, ler com `.range()` e `count: "exact"` (50 por página) e mostrar a navegação de página.
  2. Em pedidos, manter os filtros de status e tipo no servidor e deixar claro que a busca por texto vale para a página aberta.
  3. Conferir que a marcação automática de lidos age só sobre os pedidos da página carregada.
- **Escopo, NÃO fazer:** Não remover o filtro por company_id das duas consultas; não trocar os casts (etapa E172).
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.leads.tsx`; `src/routes/_authenticated/painel.produtos.index.tsx`; `src/components/pagination-nav.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "\.range\(" src/routes/_authenticated/painel.leads.tsx src/routes/_authenticated/painel.produtos.index.tsx` → 1 linha em cada
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /painel/leads e /painel/produtos a lista abre com até 50 linhas e o total exibido bate com a contagem da empresa
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E164)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E165 · Provar com 1.500 produtos no banco de teste que sitemap, A a Z e contagens batem

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois de E162, E163, E161, E093 · paralelizável com E159, E164, E167, E168, E169, E170
- **Objetivo de negócio:** Fica provado que nenhum corte silencioso volta quando o catálogo crescer.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Aceite da auditoria para PERF-03: com 1.500 produtos no banco de teste, sitemap, A a Z e contagens batem com `select count(*)`. O CI monta um Supabase local pelas migrations (ci.yml:54-84), mas ele só tem os 12 produtos do seed; a semente de volume é da etapa de TST-01, de outra área.
- **Escopo, fazer:**
  1. Usar a semente de dados do CI para ter 1.500 produtos publicados em 2 categorias no banco local, nunca em produção.
  2. Teste que soma as URLs das fatias do sitemap, os itens das páginas de /brindes-a-z e as contagens por categoria e compara com o total.
  3. Fazer o teste rodar só quando RLS_TEST_SUPABASE_URL apontar para localhost; fora disso, falhar com mensagem clara em vez de pular.
- **Escopo, NÃO fazer:** Não apontar o teste para produção; não criar a semente aqui se a etapa de TST-01 ainda não entregou.
- **Arquivos/objetos esperados:** `src/lib/volume-1500.test.ts (novo)`; `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/volume-1500.test.ts` no CI → soma das URLs do sitemap = 1.500
  - [ ] Mesmo teste: itens de A a Z somados nas páginas = 1.500
  - [ ] Mesmo teste: soma das contagens por categoria = total de produtos não apagados
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E165)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Remover o arquivo de teste.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E166 · Medir o JavaScript inicial da home no CI e falhar acima de 250 KB gz

- **Rastreio:** PERF-06
- **Onda / ordem:** Onda 8 · depois de E082 · paralelizável com E162, E163, E164, E167, E168, E169
- **Objetivo de negócio:** O peso da página inicial passa a ter número visível e limite: ninguém engorda o site sem perceber.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** .github/workflows/ci.yml não roda `vite build` nem mede JS; src/lib/performance-budget.test.ts mede só o HTML, em dev. A auditoria pede teto de 250 KB gz para o JS inicial da home, com o número no log. Depende de o build de produção já rodar no CI (etapa de outra área). PR em .github/ fica aberta para o dono.
- **Escopo, fazer:**
  1. Criar scripts/check-bundle.mjs que soma o gzip dos arquivos JS que o HTML da home carrega, a partir da saída do build, e imprime o total.
  2. Acrescentar passo no ci.yml, depois do build, que roda o script e falha acima de 250 KB gz.
  3. Se a primeira medição já passar do teto, registrar o número na PR e levar ao dono a escolha entre reduzir o JS ou subir o teto.
- **Escopo, NÃO fazer:** Não acrescentar o build ao CI aqui (é etapa de outra área); não renomear o job obrigatório.
- **Arquivos/objetos esperados:** `scripts/check-bundle.mjs (novo)`; `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Log do passo no CI mostra a linha com o total do JS inicial em KB gz
  - [ ] `node scripts/check-bundle.mjs --limite 1` depois de um build local → exit 1
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E166)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o commit do ci.yml e do script.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E167 · Selecionar só as colunas usadas na página de produto

- **Rastreio:** PERF-07
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E164, E165, E166, E168, E169, E170
- **Objetivo de negócio:** Página de produto mais leve e sem dado interno de moderação e de busca no HTML entregue ao visitante.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/produto.$id.tsx:51-59 usa `*` em products e hidrata tudo no HTML, inclusive `search_vector` (src/integrations/supabase/types.ts:1200) e os campos `moderated_by` e `moderation_reason` (:1192-1193), que a página não mostra.
- **Escopo, fazer:**
  1. Listar as colunas de products que ProductPage e o head() da rota realmente leem e trocar o `*` por elas.
  2. Teste no contrato de SSR: o HTML de /produto/<id> do dev server não contém `search_vector` nem `moderation_reason`.
- **Escopo, NÃO fazer:** Não mexer nos embeds de empresa, imagens, variações e faixas; não tirar os `!` (etapa tip05).
- **Arquivos/objetos esperados:** `src/routes/produto.$id.tsx`; `src/lib/ssr-integrity.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `curl -s http://localhost:8080/produto/<id> | rg -c "search_vector"` → 0
  - [ ] `npx vitest run src/lib/ssr-integrity.test.ts src/lib/ssr-status.test.ts` → passam
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: O HTML de /produto/<id> em produção não contém a palavra search_vector
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E167)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E168 · Paginar as vitrines de categoria, ofertas e inusitados

- **Rastreio:** PERF-09
- **Onda / ordem:** Onda 8 · depois de E155 · paralelizável com E165, E166, E167, E169, E170, E171
- **Objetivo de negócio:** Produto além do corte de 48 ou 96 volta a ser encontrado pela vitrine.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Vitrines cortadas sem página 2: src/routes/categoria.$slug.tsx:55 (`.limit(48)`), ofertas.tsx:38 e inusitados.tsx:38 (`.limit(96)`). O componente PaginationNav já existe e é usado em facet-term-page.tsx e empresa.$slug.tsx. A vitrine de datas (corte em 24) é tratada nas etapas de ARQ-03.
- **Escopo, fazer:**
  1. Nas 3 rotas, validar `?page=` (padrão de brindes-por-data.$slug.tsx:15-16), ler com `.range()` e `count: "exact"` e incluir a página na queryKey.
  2. Mostrar o PaginationNav e ajustar canonical, prev e next no head, como faz src/lib/facet-seo.ts:59-62.
  3. Acrescentar desempate por id depois de created_at na ordenação, para a página 2 não repetir item.
- **Escopo, NÃO fazer:** Não mudar os filtros de publicação; não tocar em datas-comemorativas.$slug.tsx.
- **Arquivos/objetos esperados:** `src/routes/categoria.$slug.tsx`; `src/routes/ofertas.tsx`; `src/routes/inusitados.tsx`; `src/components/pagination-nav.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "\.limit\((48|96)\)" src/routes` → nenhuma linha
  - [ ] `curl -s -o /dev/null -w "%{http_code}" "http://localhost:8080/ofertas?page=2"` → 200
  - [ ] `npx vitest run src/lib/ssr-integrity.test.ts src/lib/crawl-coverage.test.ts` → passam
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: /ofertas?page=2 e /categoria/<slug>?page=2 respondem 200 em produção
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E168)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E169 · Servir a fonte Inter do próprio domínio e tirar o Google Fonts do carregamento

- **Rastreio:** PERF-11
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E166, E167, E168, E170, E171, E172
- **Objetivo de negócio:** A página deixa de esperar um servidor externo para mostrar o texto.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/__root.tsx:89-90 faz preconnect e :115-122 carrega a Inter de fonts.googleapis.com como folha de estilo bloqueante. O CSP libera esses hosts em src/lib/security-headers.ts:21, :24, :27, :69 e :71. src/styles.css:54 já declara "Inter" como fonte padrão.
- **Escopo, fazer:**
  1. Colocar no projeto os arquivos woff2 da Inter (pesos 400 a 800, licença OFL) e declarar @font-face com font-display: swap em src/styles.css.
  2. Remover de __root.tsx os dois preconnect e os dois links do Google Fonts (:89-90 e :115-122) e pré-carregar o woff2 principal.
  3. Tirar fonts.googleapis.com e fonts.gstatic.com das diretivas de security-headers.ts e ajustar src/lib/csp-policy.test.ts.
- **Escopo, NÃO fazer:** Não trocar a família tipográfica nem afrouxar outra diretiva do CSP.
- **Arquivos/objetos esperados:** `src/routes/__root.tsx`; `src/styles.css`; `src/lib/security-headers.ts`; `src/lib/csp-policy.test.ts`; `public/fonts/ (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "fonts\.(googleapis|gstatic)" src` → nenhuma linha
  - [ ] `npx vitest run src/lib/csp-policy.test.ts src/lib/preload-contract.test.ts` → passam
  - [ ] `curl -s http://localhost:8080/ | rg -c "fonts.googleapis.com"` → 0
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Home em produção não faz requisição a fonts.googleapis.com nem a fonts.gstatic.com (aba Rede)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E169)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; a fonte volta a vir do Google.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E170 · Ligar no ESLint as regras que barram erro do banco descartado

- **Rastreio:** QUAL-05
- **Onda / ordem:** Onda 8 · depois de E075 · paralelizável com E167, E168, E169, E171, E172, E173
- **Objetivo de negócio:** Os defeitos de erro engolido já corrigidos não voltam: escrever uma gravação sem olhar o erro reprova a PR.
- **Tipo:** processo · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** eslint.config.js:11 usa só `tseslint.configs.recommended`, sem regras com tipos. A ação "Regra que impede erro descartado" da dimensão 15 (auditoria, linha 1043) segue aberta: os casos de QUAL-01 a QUAL-05 foram corrigidos (PRs #148 a #155), mas nada impede reintroduzir `await supabase...delete()` solto.
- **Escopo, fazer:**
  1. Ligar `recommendedTypeChecked` (com parserOptions de projeto) em eslint.config.js e medir quantos erros aparecem.
  2. Acrescentar `no-restricted-syntax` para `await supabase...` usado como instrução solta, sem ler `error`.
  3. Corrigir os apontamentos de erro descartado; regra de outro assunto com mais de 30 ocorrências vira `warn`, com a contagem na PR.
- **Escopo, NÃO fazer:** Não silenciar com eslint-disable em bloco; não mexer em src/components/ui nem em arquivo gerado.
- **Arquivos/objetos esperados:** `eslint.config.js`; `arquivos de src que as regras apontarem`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Reintroduzir `await supabase.from("x").delete()` solto em um arquivo e rodar `npx eslint <arquivo>` → erro (desfazer depois)
  - [ ] `npx eslint .` → 0 erros
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E170)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Reverter o commit do eslint.config.js.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
