# Onda 8: Desempenho, limpeza e documentação (parte 3 de 6): E171 a E177

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E171 · Criar o hook de pre-commit com lint e typecheck

- **Rastreio:** QUAL-07
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E168, E169, E170, E172, E173, E174
- **Objetivo de negócio:** Erro de lint ou de tipo é barrado antes de virar commit, sem depender só do CI.
- **Tipo:** processo · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** .githooks só tem commit-msg e post-merge; package.json:15 (`prepare`) já ativa `core.hooksPath .githooks`. Template de PR, CODEOWNERS e CONTRIBUTING.md já estão na main (PRs #153 e #157). Falta o pre-commit com lint e typecheck do aceite. Se o GitHub exige a revisão do CODEOWNERS: ⚠ confirmar (não está no repositório).
- **Escopo, fazer:**
  1. Criar .githooks/pre-commit (executável) que roda `npx eslint` nos arquivos .ts e .tsx em stage e `npx tsc --noEmit` quando houver algum.
  2. Sair com 0 sem rodar nada quando node_modules não existir, no estilo defensivo do .githooks/post-merge.
  3. Documentar em CONTRIBUTING.md o que o hook faz e quando é aceitável usar `--no-verify`.
- **Escopo, NÃO fazer:** Não adicionar husky nem lint-staged: o repositório usa core.hooksPath de propósito (.githooks/commit-msg:7).
- **Arquivos/objetos esperados:** `.githooks/pre-commit (novo)`; `CONTRIBUTING.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `test -x .githooks/pre-commit` → exit 0
  - [ ] Commit com erro de lint proposital em arquivo .ts → o hook recusa (exit diferente de 0)
  - [ ] Commit só de arquivo .md → o hook termina com exit 0 sem rodar o typecheck
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E171)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Apagar .githooks/pre-commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E172 · Trocar os casts duplos sobre respostas do banco por tipos inferidos da consulta

- **Rastreio:** TIP-02
- **Onda / ordem:** Onda 8 · depois de E072 · paralelizável com E169, E170, E171, E173, E174, E175
- **Objetivo de negócio:** Coluna renomeada no banco passa a quebrar na checagem de tipos, antes de o usuário descobrir na tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 29 `as unknown as` no app, 9 em routes/_authenticated: painel.leads.tsx:131, painel.mensagens.$id.tsx:112, painel.mensagens.index.tsx:97, painel.admin.kits.tsx:155, :175 e :197, painel.perguntas.tsx:105, painel.admin.avaliacoes.tsx:98 e painel.admin.empresas.$id.tsx:254. Fora: comparar.tsx:76, kit.$slug.tsx:74 e company-queries.ts:90.
- **Escopo, fazer:**
  1. Em cada ponto, guardar a consulta em variável e tipar com `QueryData<typeof consulta>` do @supabase/supabase-js, apagando o tipo manual que sobrar.
  2. Onde o tipo inferido divergir do manual (embed nulo ou em lista), corrigir o uso na tela em vez de forçar o cast.
  3. Em painel.admin.empresas.$id.tsx:254 (cast de Object.keys) usar uma lista tipada de períodos.
- **Escopo, NÃO fazer:** Não alterar colunas selecionadas nem filtros; não tocar nos `as never` dos cartões (etapa E173).
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.leads.tsx`; `src/routes/_authenticated/painel.mensagens.$id.tsx`; `src/routes/_authenticated/painel.mensagens.index.tsx`; `src/routes/_authenticated/painel.admin.kits.tsx`; `src/routes/_authenticated/painel.perguntas.tsx`; `src/routes/_authenticated/painel.admin.avaliacoes.tsx`; `src/routes/_authenticated/painel.admin.empresas.$id.tsx`; `src/routes/comparar.tsx`; `src/routes/kit.$slug.tsx`; `src/lib/company-queries.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "as unknown as" src/routes/_authenticated` → nenhuma linha
  - [ ] `rg -n "as unknown as" src/routes/comparar.tsx 'src/routes/kit.$slug.tsx' src/lib/company-queries.ts` → nenhuma linha
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Telas de pedidos, mensagens, perguntas e kits do painel abrem em produção sem erro no console
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E172)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E173 · Tipar os dados do cartão de produto e tirar o `p as never` das 4 vitrines

- **Rastreio:** TIP-03
- **Onda / ordem:** Onda 8 · depois de E154 · paralelizável com E170, E171, E172, E174, E175, E176
- **Objetivo de negócio:** Mudança no cartão de produto que quebraria uma vitrine passa a ser pega na checagem de tipos.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `product={p as never}` desliga a checagem das props do ProductCard em src/routes/index.tsx:231, empresa.$slug.tsx:324, datas-comemorativas.$slug.tsx:266 e src/components/facet-term-page.tsx:97. O tipo Product do cartão (src/components/product-card.tsx:12) espera `plan?: CompanyPlan | null` (:32) e as consultas devolvem `plan` como texto.
- **Escopo, fazer:**
  1. Exportar ProductCardData em src/lib/product-queries.ts com `plan` tipado por Database["public"]["Enums"]["company_plan"] | null.
  2. Fazer product-card.tsx e as consultas das 4 vitrines usarem esse tipo e remover os 4 `as never`.
- **Escopo, NÃO fazer:** Não mexer nos outros 13 `as never` do app; não alterar o visual do cartão.
- **Arquivos/objetos esperados:** `src/lib/product-queries.ts (criado em E154)`; `src/components/product-card.tsx`; `src/routes/index.tsx`; `src/routes/empresa.$slug.tsx`; `src/routes/datas-comemorativas.$slug.tsx`; `src/components/facet-term-page.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "p as never" src` → nenhuma linha
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Home, /empresa/<slug> e vitrines de faceta mostram os cartões com o selo de plano como antes
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E173)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E174 · Validar com zod o retorno da função que envia o carrinho de orçamento

- **Rastreio:** TIP-04
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E170, E171, E172, E173, E175, E176
- **Objetivo de negócio:** Se a função de envio mudar de formato, o comprador vê erro, em vez de uma confirmação falsa com "0 empresas".
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/orcamento.index.tsx:131 converte por cast o jsonb devolvido por submit_quote_cart (chamada em :116) e usa `?? 0` (:137-138): formato inesperado vira "0 empresas" sem erro. O zod valida formulário, URL e entrada de server function, mas nenhum retorno de RPC.
- **Escopo, fazer:**
  1. Definir em src/lib/schemas.ts o esquema `z.object({ leads_created: z.number(), companies_notified: z.number() })`.
  2. Em orcamento.index.tsx:131 trocar o cast por `.parse(data)`: formato errado cai no catch e mostra erro, sem limpar o carrinho.
  3. Teste do esquema em src/lib/schemas.test.ts.
- **Escopo, NÃO fazer:** Não alterar a RPC submit_quote_cart nem o tratamento do erro 42501 feito na PR #165.
- **Arquivos/objetos esperados:** `src/routes/orcamento.index.tsx`; `src/lib/schemas.ts`; `src/lib/schemas.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: `{}` → o parse lança; `{ leads_created: 2, companies_notified: 1 }` → passa
  - [ ] `rg -n "as \{ leads_created" src/routes/orcamento.index.tsx` → nenhuma linha
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: No próximo pedido real, /orcamento/enviado mostra o número de empresas igual ao de leads gravados
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E174)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E175 · Ajustar faixas de preço, conversa geral, data de alteração e FK de avisos, e aplicar em produção

- **Rastreio:** DAD-12, DAD-13, DAD-14, OBS-DAD-01
- **Onda / ordem:** Onda 8 · depois de E004, E036 · paralelizável com E171, E172, E173, E174, E176, E177
- **Objetivo de negócio:** Duas abas não gravam preços contraditórios, a conversa geral não se parte em duas e visita deixa de contar como alteração do produto.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Sobreposição de faixas é checada por SELECT em gatilho (`supabase/migrations/20260726175832_*.sql:53-88`); o único de conversations não atua com `product_id` nulo (`20260723131644_*.sql:12`); cada visita muda `products.updated_at` (`20261212140000_*.sql:32-44`), usado no sitemap (`sitemap-products.ts:100`); `notifications.user_id` sem FK. `start_conversation` usa `ON CONFLICT (buyer_id, company_id, product_id)` (`supabase/migrations/20261218040000_*.sql:133-136`), então a troca do único mantém as mesmas colunas. O `lastmod` do sitemap e o filtro do IndexNow leem `products.updated_at` (`src/lib/sitemap-products.ts:100`; `src/routes/api/public/hooks/indexnow.ts:139`).
- **Escopo, fazer:**
  1. Faixas: `EXCLUDE USING gist` por produto e intervalo (extensão `btree_gist`); ensaiar com `scripts/sql/ensaio-salvar-produto/2-prova.sql` a troca de faixas da RPC.
  2. Conversas: único `(buyer_id, company_id, product_id)` com `NULLS NOT DISTINCT`, só se a contagem de repetidas em produção for zero; senão, parar e perguntar ao dono.
  3. Produtos: `updated_at` não muda quando o UPDATE só altera `views_count`.
  4. Notificações: FK `user_id` para `auth.users` com `ON DELETE CASCADE`, `NOT VALID`; SQL de volta para os quatro pontos.
  5. Reler a nota de E004: com conversa repetida em produção, não aplicar o único sem a resposta do dono.
  6. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  7. Rodar as consultas da checklist e colar o resultado na PR.
- **Escopo, NÃO fazer:** Não juntar conversas repetidas sem o sim do dono; não mexer no registro de spam (etapa própria); não aplicar sem o sim do dono; não apagar conversa nem notificação de usuário real.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_ajustes_menores_de_integridade.sql (novo)`; `scripts/sql/ensaio-ajustes-menores/ (novo)`; `supabase/migrations/20260726175832_11693ef1-dda4-41f1-bdb2-52e32a33d919.sql`; `supabase/migrations/20260723131644_86f3f146-36c5-4122-add3-ffe93ee38d84.sql`; `supabase/migrations/20261212140000_views_count_contagem_por_evento.sql`; `supabase/migrations/20260715185832_43874acf-3d0f-4bd6-8ac8-118708209ab2.sql`; `supabase/migrations/20260723131309_2161fd28-529f-44a7-a98a-5bd8ee23d3da.sql`; `supabase/migrations/20261218040000_fecha_validacoes_server_side.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No banco local, duas sessões gravando faixas 1-100 e 50-200 no mesmo produto → a segunda falha
  - [ ] No banco local, INSERT em product_views não muda `products.updated_at` do produto
  - [ ] No banco local, segunda conversa geral (produto nulo) com a mesma empresa → `start_conversation` devolve o id da primeira
  - [ ] `select count(*) from pg_constraint where conrelid='public.product_price_tiers'::regclass and contype='x'` → 1
  - [ ] `select count(*) from pg_index where indrelid='public.conversations'::regclass and indisunique and indnullsnotdistinct` → 1
  - [ ] Em transação revertida, `update products set views_count=views_count+1` não altera `updated_at`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `/sitemap-produtos.xml` mantém o `lastmod` de um produto depois de uma visita à página dele.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E175)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar o SQL de volta da PR (quatro blocos independentes).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E176 · Tornar seguro e completo o CSV de pedidos exportado pelo vendedor

- **Rastreio:** VAL-08
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E173, E174, E175, E177, E178, E179
- **Objetivo de negócio:** Nome enviado por visitante não vira fórmula na planilha do vendedor, e o arquivo abre em colunas no Excel em português.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/routes/_authenticated/painel.leads.tsx:216-235` monta o CSV com 8 colunas, separador vírgula e escape só de aspas, vírgula e quebra de linha (:217-220). Faltam tipo, endereço, cidade e departamento. Célula iniciada por `=`, `+`, `-` ou `@` não é neutralizada, e o nome vem do visitante.
- **Escopo, fazer:**
  1. Extrair a montagem para `src/lib/leads-csv.ts` e prefixar `'` em célula iniciada por `=`, `+`, `-` ou `@`.
  2. Trocar o separador para `;` e incluir `kind`, `shipping_address`, `shipping_city` e `department` (ajustar o `select` da lista se não vierem).
  3. Teste `src/lib/leads-csv.test.ts`: nome `=1+1` sai como `'=1+1`; campo com `;` sai entre aspas; o cabeçalho tem 12 colunas.
- **Escopo, NÃO fazer:** Não mudar filtros nem a lista da tela; manter o BOM UTF-8 no início do arquivo.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.leads.tsx`; `src/lib/leads-csv.ts (novo)`; `src/lib/leads-csv.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/leads-csv.test.ts` → 3 testes passando
  - [ ] `rg -c 'join\(","\)' src/routes/_authenticated/painel.leads.tsx` → 0
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: CSV exportado no painel abre em colunas no Excel pt-BR e um nome `=1+1` aparece como texto.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E176)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E177 · Deixar uma única regra por campo em leads, com o mesmo e-mail da RPC, e aplicar em produção

- **Rastreio:** VAL-09, VAL-11
- **Onda / ordem:** Onda 8 · depois de E004, E034 · paralelizável com E173, E175, E176, E178, E179, E180
- **Objetivo de negócio:** E-mail válido com apóstrofo deixa de ser recusado sem explicação e a regra de cada campo do pedido fica única e legível.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** leads tem 3 CHECKs de mensagem (2.000 e 5.000), 3 de nome e 3 de e-mail: na criação (`supabase/migrations/20260716135748_*.sql:15-18`), em `20260716141718_*.sql:8-12` e em `20260716170636_*.sql:44-55`, alguns `NOT VALID`. A RPC usa a regra ampla de e-mail (`20261226234500_*.sql:71`); `leads_email_format`, a restrita. BD-04 aponta para cá. leads recebe os três caminhos públicos de pedido; a migration troca CHECKs, não permissões. A nota de E004 diz se há linha antiga fora da regra final. Aplicação à mão, com prova pelo objeto (`AGENTS.md`).
- **Escopo, fazer:**
  1. Derrubar os CHECKs repetidos e deixar um por campo (nome, e-mail, telefone, mensagem, quantidade), com o limite efetivo de hoje (o mais restrito).
  2. E-mail: a mesma expressão no CHECK, na RPC e no Zod (`src/lib/schemas.ts:39`); validar os CHECKs que a contagem de produção mostrou sem violação.
  3. Em `src/lib/pg-errors.ts`, mensagem própria quando o erro 23514 citar a regra de e-mail de leads.
  4. Estender para os campos de leads a guarda 'duas CHECKs de lista sobre a mesma coluna' de `src/lib/schema-guards.test.ts:1198`.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  6. Em transação revertida, inserir como `anon` um lead no limite de cada campo (nome, mensagem, telefone) e um com apóstrofo no e-mail.
  7. Rodar as consultas da checklist e colar o resultado na PR.
- **Escopo, NÃO fazer:** Não afrouxar limite que a tela publicada já respeita; não aplicar sem o sim do dono; não apagar nem editar lead antigo para a validação passar.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_regra_unica_em_leads.sql (novo)`; `scripts/sql/volta/<timestamp>_regra_unica_em_leads.sql (novo)`; `supabase/migrations/20260716135748_81d1d1ec-482e-4cb6-a1bb-03f35a6a642d.sql`; `supabase/migrations/20260716141718_a06b35a3-d4fc-4343-bd5b-097728a86a41.sql`; `supabase/migrations/20260716170636_993bc3da-aac1-42dc-8d8e-cdab809ab746.sql`; `supabase/migrations/20261226234500_orcamento_volta_a_gravar_lead.sql`; `src/lib/schemas.ts`; `src/lib/pg-errors.ts`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, lead com e-mail contendo apóstrofo enviado pelo REST como anônimo → 201
  - [ ] No banco local, `select count(*) from pg_constraint where conrelid='public.leads'::regclass and contype='c'` → igual ao número de campos com regra listado na PR
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] `select conname from pg_constraint where conrelid='public.leads'::regclass and contype='c'` → exatamente a lista da PR
  - [ ] `select count(*) from pg_constraint where conrelid='public.leads'::regclass and contype='c' and not convalidated` → 0, ou o número justificado na PR
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, INSERT de lead com apóstrofo no e-mail como `anon` passa.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E177)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_regra_unica_em_leads.sql (recria os CHECKs antigos).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
