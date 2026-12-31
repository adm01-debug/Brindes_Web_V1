# Onda 8: Desempenho, limpeza e documentação (parte 1 de 6): E154 a E161

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E154 · Criar product-queries.ts com campos do cartão e filtro público e usar nas consultas de src/lib

- **Rastreio:** ARQ-02
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E156, E157, E158, E159, E160, E161
- **Objetivo de negócio:** Regra de visibilidade de produto passa a morar em um lugar só: mudar a regra não depende de lembrar de cada tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O select do cartão de produto está copiado em 10 lugares (`rg "product_price_tiers\(min_qty" src`): 3 em src/lib (home-queries.ts:38, company-queries.ts:62, facet-queries.ts:124) e 7 em rotas e componente. O filtro de publicação (ativo, não apagado, aprovado, empresa aprovada) é reescrito em cada consulta.
- **Escopo, fazer:**
  1. Criar src/lib/product-queries.ts exportando PRODUCT_CARD_FIELDS (a lista de home-queries.ts:35-41) e aplicarFiltroPublico(query, prefixo opcional).
  2. Trocar select e filtros de home-queries.ts, company-queries.ts e facet-queries.ts pelo módulo novo, sem mudar chave de cache nem ordenação.
  3. Em facet-queries.ts o filtro é sobre o recurso embutido (`product.`): cobrir esse caso com o prefixo e com teste.
- **Escopo, NÃO fazer:** Não mudar colunas retornadas nem regra de visibilidade; as rotas ficam para E155.
- **Arquivos/objetos esperados:** `src/lib/product-queries.ts (novo)`; `src/lib/home-queries.ts`; `src/lib/company-queries.ts`; `src/lib/facet-queries.ts`; `src/lib/product-queries.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -l "product_price_tiers\(min_qty" src/lib` → só src/lib/product-queries.ts
  - [ ] `npx vitest run src/lib/ssr-integrity.test.ts src/lib/crawl-coverage.test.ts` → passam
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Home, /empresa/<slug> e uma vitrine de faceta listam os mesmos produtos de antes da mudança
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E154)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E155 · Trocar as cópias do select de cartão nas rotas pelo módulo product-queries

- **Rastreio:** ARQ-02
- **Onda / ordem:** Onda 8 · depois de E154 · paralelizável com E156, E157, E158, E159, E160, E161
- **Objetivo de negócio:** Nenhuma vitrine fica com cópia própria da regra de visibilidade: esquecer uma tela deixa de vazar ou esconder produto.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Depois da etapa anterior restam 7 cópias: src/routes/categoria.$slug.tsx:44, datas-comemorativas.$slug.tsx:54, kit.$slug.tsx:63, ofertas.tsx:19, inusitados.tsx:19, favoritos.tsx:53 e src/components/moderation-preview-dialog.tsx:115 (select de detalhe do admin, com o apelido `tiers`).
- **Escopo, fazer:**
  1. Trocar select e filtro público das 6 rotas por PRODUCT_CARD_FIELDS e aplicarFiltroPublico.
  2. No diálogo de moderação, reutilizar um fragmento exportado para as faixas de preço, mantendo o apelido `tiers` e sem filtro público (o admin vê pendente).
  3. Conferir que kit.$slug.tsx continua descartando produto despublicado depois da consulta (:74-85).
- **Escopo, NÃO fazer:** Não aplicar filtro público ao diálogo de moderação; não paginar nem mudar limites (etapa E168).
- **Arquivos/objetos esperados:** `src/routes/categoria.$slug.tsx`; `src/routes/datas-comemorativas.$slug.tsx`; `src/routes/kit.$slug.tsx`; `src/routes/ofertas.tsx`; `src/routes/inusitados.tsx`; `src/routes/favoritos.tsx`; `src/components/moderation-preview-dialog.tsx`; `src/lib/product-queries.ts (criado em E154)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg "product_price_tiers\(min_qty" src` → 1 ocorrência, em src/lib/product-queries.ts
  - [ ] `npx vitest run src/lib/ssr-integrity.test.ts src/lib/crawl-coverage.test.ts` → passam
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: /categoria/<slug>, /ofertas, /inusitados, /kit/<slug> e /favoritos listam os mesmos produtos de antes
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E155)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E156 · Escrever os 4 registros de decisão de arquitetura e ligá-los no docs/README.md

- **Rastreio:** ARQ-04
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E154, E155, E157, E158, E159, E160
- **Objetivo de negócio:** Quem chega ao projeto (pessoa ou agente) acha as decisões já tomadas e não as reabre por engano.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** docs/adr não existe; as decisões estão em comentários e em docs/ROADMAP.md. A auditoria pede 4 registros curtos: SSR com loader, proxy de imagem /i/, CSP com nonce e npm x bun. Fontes: docs/ARQUITETURA.md, src/router.tsx, src/routes/i.$.ts, src/lib/security-headers.ts e .github/workflows/ci.yml:35.
- **Escopo, fazer:**
  1. Criar docs/adr/0001-ssr-com-loader.md, 0002-proxy-de-imagem.md, 0003-csp-com-nonce.md e 0004-npm-x-bun.md (contexto, decisão, consequências, onde está no código).
  2. No 0004 registrar o estado medido (CI usa `npm ci`; bun.lock parado desde 06/12) e que a escolha final é do item MAN-01 (CICD-06), de outra área.
  3. Ligar os 4 arquivos em docs/README.md.
- **Escopo, NÃO fazer:** Não decidir o lockfile nem reescrever docs/ARQUITETURA.md: o ADR registra o que o código já faz.
- **Arquivos/objetos esperados:** `docs/adr/0001-ssr-com-loader.md (novo)`; `docs/adr/0002-proxy-de-imagem.md (novo)`; `docs/adr/0003-csp-com-nonce.md (novo)`; `docs/adr/0004-npm-x-bun.md (novo)`; `docs/README.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `ls docs/adr | wc -l` → 4
  - [ ] `rg -c "adr/000" docs/README.md` → 4
  - [ ] Cada caminho de código citado nos ADRs existe (`ls` de cada um sem erro)
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E156)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter o commit: só documentos.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E157 · Extrair montagem e validação do produto para funções puras testadas em src/lib/product-form.ts

- **Rastreio:** MAN-02
- **Onda / ordem:** Onda 8 · depois de E073 · paralelizável com E154, E155, E156, E159, E160, E161
- **Objetivo de negócio:** O salvamento de produto, onde os defeitos de perda de dado se esconderam, passa a ter regra testável isolada da tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/components/product-form.tsx tem 961 linhas; ProductForm (:120) soma 842 e o submit (:324) tem complexidade 66 pela revalidação (63 na auditoria). src/lib/product-form.ts não existe. O formulário só deve ser fatiado depois de chamar a RPC de salvar, senão as duas mudanças mexem no mesmo trecho.
- **Escopo, fazer:**
  1. Criar src/lib/product-form.ts com montarPayload(values) e validarProduto(...) puras, movendo a lógica do submit sem mudar regra.
  2. Cobrir com testes os casos que hoje geram aviso de erro: preço sob consulta, faixa inválida, faceta repetida ou inválida.
  3. O submit passa a chamar as duas funções; as mensagens ao vendedor ficam idênticas.
- **Escopo, NÃO fazer:** Não mudar regra de negócio, texto nem a chamada da RPC; subcomponentes ficam para E158.
- **Arquivos/objetos esperados:** `src/components/product-form.tsx`; `src/lib/product-form.ts (novo)`; `src/lib/product-form.test.ts (novo)`; `src/components/product-form.test.ts`; `src/lib/erros-visiveis-contract.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/product-form.test.ts src/components/product-form.test.ts` → passam
  - [ ] `npx vitest run src/lib/product-form-load-contract.test.ts src/lib/erros-visiveis-contract.test.ts` → passam
  - [ ] Complexidade do submit medida com o parser do TypeScript → 15 ou menos (número anotado na PR)
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Vendedor cria e edita produto com faixas e variações em produção e o gravado confere com o digitado
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E157)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E158 · Separar a carga do produto em hook e fatiar o formulário em subcomponentes

- **Rastreio:** MAN-02
- **Onda / ordem:** Onda 8 · depois de E157 · paralelizável com E154, E155, E156, E159, E160, E161
- **Objetivo de negócio:** Mudança pequena no formulário de produto deixa de exigir entender 800 linhas de uma vez.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Depois da etapa anterior, ProductForm (src/components/product-form.tsx:120) ainda concentra a carga de 5 leituras (:190-208), o estado de fotos, faixas, variações e facetas e todo o JSX até a linha 961. A auditoria pede useProductDraft(productId) para a carga e subcomponentes de fotos, preço e classificação.
- **Escopo, fazer:**
  1. Criar o hook useProductDraft(productId) com as 5 leituras e o bloqueio `cargaFalhou` (comportamento da PR #149 preservado).
  2. Extrair subcomponentes de fotos, preço e classificação, recebendo estado e callbacks por props.
  3. Atualizar os testes que leem product-form.tsx por texto para o arquivo onde cada trecho passou a morar.
- **Escopo, NÃO fazer:** Não alterar a ordem de gravação (fotos depois das faixas) nem a regra de bloquear o salvamento quando a carga falha.
- **Arquivos/objetos esperados:** `src/components/product-form.tsx`; `src/hooks/use-product-draft.ts (novo)`; `src/components/product-form/ (novo)`; `src/lib/product-form-load-contract.test.ts`; `src/components/product-form.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Medição com o parser do TypeScript: nenhuma função de product-form.tsx com complexidade acima de 15 nem mais de 200 linhas
  - [ ] `npx vitest run src/lib/product-form-load-contract.test.ts src/components/product-form.test.ts` → passam
  - [ ] `npx tsc --noEmit` e `npx eslint src/components src/hooks` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Editar produto existente em produção abre com fotos, faixas, variações e facetas carregadas e salva sem perda
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E158)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E159 · Carregar a conversa pelas mensagens mais recentes, com botão de carregar anteriores

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E156, E157, E158, E160, E161, E162
- **Objetivo de negócio:** Conversa longa continua mostrando as mensagens novas; hoje, depois de 1.000, elas deixam de aparecer sem erro.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.mensagens.$id.tsx:123-129 lê as mensagens em ordem crescente e sem limite: acima do teto padrão de 1.000 linhas da API, as novas não aparecem. As reações são lidas com `.in()` de todos os ids carregados (:150-153).
- **Escopo, fazer:**
  1. Ler com `.order("created_at", { ascending: false }).limit(200)` e inverter na tela para manter a ordem de leitura.
  2. Acrescentar "carregar anteriores" com cursor pelo created_at da mensagem mais antiga em tela.
  3. Ler as reações só dos ids da página carregada; pôr o cálculo do cursor em função pura com teste.
- **Escopo, NÃO fazer:** Não mexer no envio, no realtime nem na marcação de lida; não fatiar o componente.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.mensagens.$id.tsx`; `src/lib/mensagens-paginacao.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "ascending: true" 'src/routes/_authenticated/painel.mensagens.$id.tsx'` → nenhuma linha
  - [ ] Teste do cursor: com 450 mensagens, 3 cargas trazem 200, 200 e 50 sem repetir id
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Conversa em /painel/mensagens/<id> abre mostrando as mensagens mais recentes e o envio novo aparece no fim
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E159)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E160 · Criar a função que conta produtos por categoria para o admin e aplicar em produção

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois de E072 · paralelizável com E156, E157, E158, E159, E162, E163
- **Objetivo de negócio:** A contagem de produtos por categoria no painel deixa de depender de baixar a tabela inteira e de errar acima de 1.000.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.admin.categorias.tsx:88-91 baixa `category_id` de todos os produtos e conta no navegador; acima de 1.000 produtos o número sai errado sem erro. Para facetas existe a RPC facet_term_counts (migration 20260726185915); para categoria não há equivalente, e a auditoria pede uma. Nenhum workflow aplica migration: depois do merge ela é aplicada à mão no banco styrwgbaiexckidrmnha e provada pelo objeto (AGENTS.md, "Mergear a PR não aplica a migration no banco"). A função é nova e só de leitura: o site que está no ar não a chama, então aplicar antes da tela é seguro.
- **Escopo, fazer:**
  1. Criar migration com função SQL, STABLE e SECURITY INVOKER (nome sugerido: admin_category_product_counts) que devolve category_id e total de produtos não apagados.
  2. Dar EXECUTE só a authenticated e service_role (REVOKE de PUBLIC e anon), no padrão das migrations recentes.
  3. Teste no banco local comparando com `select category_id, count(*) from products where deleted_at is null group by 1`.
  4. Incluir a função em src/integrations/supabase/types.ts, escrever o SQL de volta (DROP FUNCTION) e deixar a PR aberta para o dono.
  5. Com o sim do dono, aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f` pelo pooler, como manda o AGENTS.md.
  6. Provar com `select pg_get_functiondef('<função>'::regproc)` e conferir os privilégios de anon e authenticated.
  7. Registrar a aplicação e a prova em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não alterar facet_term_counts nem policy; não mudar a tela nesta PR: a função precisa existir em produção antes; não aplicar sem o sim do dono; não usar `supabase db push`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_contagem_de_produtos_por_categoria.sql (novo)`; `scripts/sql/contagem-categoria/volta.sql (novo)`; `src/integrations/supabase/types.ts`; `src/lib/schema-guards.test.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Banco local: retorno da função = resultado do `group by` direto em products
  - [ ] Banco local: `select has_function_privilege('anon', '<função>()', 'execute')` → false
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] Produção: `pg_get_functiondef` devolve a definição igual à da migration
  - [ ] Produção: `has_function_privilege('anon', '<função>()', 'execute')` → false
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: A função de contagem por categoria existe em produção e não é executável por anon
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E160)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar scripts/sql/contagem-categoria/volta.sql (DROP FUNCTION).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E161 · Trocar as contagens de categorias e de facetas do admin por chamadas às funções do banco

- **Rastreio:** PERF-03
- **Onda / ordem:** Onda 8 · depois de E160 · paralelizável com E157, E158, E159, E162, E163, E164
- **Objetivo de negócio:** Os números de produtos por categoria e por faceta no painel passam a ser exatos com qualquer tamanho de catálogo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** painel.admin.categorias.tsx:88-91 e painel.admin.facetas.tsx:125 baixam a tabela inteira para contar no navegador. A RPC facet_term_counts já existe (usada em src/lib/facet-queries.ts:202), mas conta só produto publicado; a tela de facetas hoje conta todo vínculo (:254 mostra "N produtos").
- **Escopo, fazer:**
  1. Em categorias, trocar a leitura de products pela função de contagem aplicada na etapa anterior.
  2. Em facetas, usar `facet_term_counts` com o eixo atual e ajustar o rótulo para "publicados", pois o número deixa de incluir rascunho e pendente.
  3. Manter o tratamento de erro atual das duas telas (`if (countsErro) throw countsError`).
- **Escopo, NÃO fazer:** Não mexer nas ações de ativar, editar e excluir das duas telas.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.admin.categorias.tsx`; `src/routes/_authenticated/painel.admin.facetas.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'select\("category_id"\)' src/routes/_authenticated/painel.admin.categorias.tsx` → nenhuma linha
  - [ ] `rg -n 'select\("term_id"\)' src/routes/_authenticated/painel.admin.facetas.tsx` → nenhuma linha
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /painel/admin/categorias a contagem de 2 categorias bate com `select count(*)` feito em produção
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E161)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; as telas voltam a contar no navegador.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
