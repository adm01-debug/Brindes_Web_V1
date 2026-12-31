# Onda 5: Base: esteira, testes com papel real, ambiente de teste e volta de versão (parte 2 de 5): E089 a E096

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E089 · Testar por tentativa real as escritas proibidas: plano, moderação e dado de outra empresa

- **Rastreio:** TST-02, TST-03
- **Onda / ordem:** Onda 5 · depois de E021 · paralelizável com E084, E085, E086, E087, E088, E092
- **Objetivo de negócio:** O dono de uma empresa não consegue se dar plano pago nem aprovar o próprio produto com o CI verde.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As guardas `companies_guard_owner_update` e `products_guard_owner_update` são conferidas por regex no texto da função (`src/lib/schema-guards.test.ts:63-98`), nunca por UPDATE. O `supabase/seed.sql:25-31` desliga e religa a trigger da empresa sem nada conferir que voltou. A auditoria pede a tentativa: mudar `plan` como dono deve falhar.
- **Escopo, fazer:**
  1. Em `src/lib/rls-papeis.test.ts`, como dono A logado: UPDATE de `plan`, `featured_until` e `status` da própria empresa → recusado.
  2. Como dono A: UPDATE de `moderation_status` do próprio produto → recusado; UPDATE e DELETE em linha da empresa B → 0 linhas afetadas.
  3. Como comprador: INSERT em `user_roles` → recusado; como admin: o caminho permitido funciona.
  4. Ao fim de cada caso, ler com a chave de serviço e afirmar que o valor no banco não mudou.
- **Escopo, NÃO fazer:** Não apagar os casos de regex de `schema-guards.test.ts`: eles pegam a coluna nova esquecida no mesmo commit.
- **Arquivos/objetos esperados:** `src/lib/rls-papeis.test.ts`; `supabase/seed.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/rls-papeis.test.ts` → passa com os casos de escrita
  - [ ] Com `ALTER TABLE public.companies DISABLE TRIGGER companies_guard_owner_update` na cópia local → o caso de `plan` falha
  - [ ] Leitura final com chave de serviço → `plan` da empresa A igual ao valor do seed
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E089)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Remover os casos de escrita do arquivo.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E090 · Testar no banco local lead, amostra e carrinho gravando de verdade, com recusas e limites

- **Rastreio:** TST-02, NEG-01, NEG-02
- **Onda / ordem:** Onda 5 · depois de E020 · paralelizável com E085, E086, E087, E088, E092, E094
- **Objetivo de negócio:** Se um ajuste de segurança voltar a desligar os pedidos, o CI avisa antes do cliente.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `submit_quote_cart(_customer jsonb, _items jsonb)` (última definição em `supabase/migrations/20261226234500_orcamento_volta_a_gravar_lead.sql:40`) só tem uma sonda anônima com mensagem vazia (`src/lib/rls-contract.test.ts:234-254`), recusada antes de gravar. `scripts/ensaio-orcamento-carrinho.mjs` (#165) é manual e fora do CI. src/lib/rls-contract.test.ts:206-232 só prova o POST anônimo de contato; :234-254 chama `submit_quote_cart` com mensagem vazia e não grava nada. Amostra e comprador logado não têm teste. A prova de gravação está em scripts/ensaio-orcamento-carrinho.mjs, que não roda no CI. supabase/seed.sql não cria produto.
- **Escopo, fazer:**
  1. Criar `src/lib/rpc-orcamento.test.ts`: sucesso com item de empresa aprovada do seed; conferir com a chave de serviço que o lead foi gravado e apagá-lo.
  2. Recusas, lendo os limites no corpo da função (`:68-133`): mensagem fora de 10 a 2.000, lista vazia, mais de 50 itens, produto indisponível, envio repetido.
  3. Papel: chamada anônima e chamada de comprador logado gravam; nenhuma resposta devolve dado de outra empresa.
  4. Acrescentar a supabase/seed.sql um produto ativo e aprovado da empresa de teste.
  5. Em rls-contract.test.ts: POST de amostra (`kind` 'sample') como visitante → 201; `submit_quote_cart` com 1 item como visitante → `leads_created` = 1.
  6. Repetir lead e carrinho com o usuário do seed logado (token obtido no Auth local do CI).
  7. Conferir a linha gravada: empresa, produto e campos de controle com o valor padrão do banco.
- **Escopo, NÃO fazer:** Não alterar a função: divergência entre o que ela faz e o que a tela promete vira issue, não ajuste de teste. Não apontar o teste para produção; não mexer em .github/; não duplicar a semente se a área de testes (TST-01/02) já tiver criado.
- **Arquivos/objetos esperados:** `src/lib/rpc-orcamento.test.ts (novo)`; `supabase/seed.sql`; `src/lib/rls-contract.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/rpc-orcamento.test.ts` no banco local → passa com ≥ 1 sucesso e ≥ 4 recusas
  - [ ] Com `REVOKE EXECUTE` da função para `anon` na cópia local → o caso de sucesso anônimo falha
  - [ ] Depois da execução, contagem com chave de serviço dos leads de prova → 0
  - [ ] `npx vitest run src/lib/rls-contract.test.ts` → casos 'amostra visitante', 'carrinho visitante' e 'carrinho logado' passam
  - [ ] `rg -c "leads_created" src/lib/rls-contract.test.ts` → 2 ou mais
  - [ ] `rg -n "sample" src/lib/rls-contract.test.ts` → ao menos 1 caso de amostra
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E090)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Apagar o arquivo de teste / Reverter o commit; só teste e semente local mudam.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E091 · Testar `start_conversation`, reenvio para análise e `admin_set_user_role` por papel

- **Rastreio:** TST-02
- **Onda / ordem:** Onda 5 · depois de E021 · paralelizável com E086, E087, E088, E092, E094, E095
- **Objetivo de negócio:** Conversa com o vendedor, reenvio de item rejeitado e concessão de papel ganham teste de sucesso, recusa e papel errado.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `start_conversation` (`20261218040000_fecha_validacoes_server_side.sql:117`), `request_product_remoderation` e `request_company_remoderation` (`20261225180000_reenvio_para_analise_funciona.sql:17`, `:68`) e `admin_set_user_role` (`20261210100000_admin_gerencia_roles.sql:44`) só têm teste por texto. O reenvio já falhou em produção (NEG-04)
- **Escopo, fazer:**
  1. Criar `src/lib/rpc-conversa-e-moderacao.test.ts` usando o login por papel de `rls-papeis.test.ts`.
  2. `start_conversation`: comprador abre conversa (sucesso); corpo acima de 4.000 caracteres e chamada anônima são recusados.
  3. Reenvio: dono de item `rejected` volta para `pending` (sucesso); dono de outra empresa e item não rejeitado são recusados.
  4. `admin_set_user_role`: admin concede e retira papel e a linha aparece em `audit_log` (`20261210100000:77`); dono comum é recusado.
- **Escopo, NÃO fazer:** Não alterar as funções; não deixar papel de admin concedido ao fim do teste.
- **Arquivos/objetos esperados:** `src/lib/rpc-conversa-e-moderacao.test.ts (novo)`; `supabase/seed.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/rpc-conversa-e-moderacao.test.ts` → passa com sucesso, recusa e papel errado para cada uma das 4 funções
  - [ ] Com as funções de `20261225180000` trocadas pela versão anterior na cópia local → o caso de sucesso do reenvio falha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E091)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Apagar o arquivo de teste.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E092 · Conferir RLS, triggers, cron e buckets no catálogo do banco do CI, não só por regex

- **Rastreio:** TST-03
- **Onda / ordem:** Onda 5 · depois de E017 · paralelizável com E088, E089, E090, E091, E093, E095
- **Objetivo de negócio:** Uma migration que desligue RLS ou derrube uma trigger de proteção deixa o CI vermelho.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/schema-guards.test.ts` (1.730 linhas) lê o SQL versionado; não há consulta a `pg_trigger`, `pg_class` ou `cron.job`. Um `DROP TRIGGER` ou `DISABLE ROW LEVEL SECURITY` posterior passa; `:543` confere `ENABLE ROW LEVEL SECURITY` só pelo texto. O banco local agenda 2 jobs a menos que produção (auditoria, OBS-02).
- **Escopo, fazer:**
  1. Criar `src/lib/catalogo-do-banco.test.ts` que consulta o banco local por `RLS_TEST_DB_URL` (`psql` do runner ou cliente Postgres em devDependency).
  2. Afirmar: toda tabela de `public` tem `relrowsecurity = true`; as triggers de guarda e de sanitização existem com `tgenabled = 'O'`.
  3. Afirmar a lista esperada de `cron.job`, de buckets privados e da publicação de realtime, a partir de lista versionada no próprio teste.
  4. No CI, falhar se `RLS_TEST_DB_URL` faltar.
- **Escopo, NÃO fazer:** Não apagar `schema-guards.test.ts`; não criar função no banco só para o teste ler o catálogo.
- **Arquivos/objetos esperados:** `src/lib/catalogo-do-banco.test.ts (novo)`; `package.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/catalogo-do-banco.test.ts` no banco local → passa
  - [ ] Com `ALTER TABLE public.messages DISABLE ROW LEVEL SECURITY` na cópia local → o teste falha citando `messages`
  - [ ] Com a trigger de guarda de `companies` removida na cópia local → o teste falha citando a trigger
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E092)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Apagar o arquivo de teste e a devDependency, se houver.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E093 · Semear 3 empresas e 20 produtos com imagem e exigir produto nas páginas medidas pelos contratos

- **Rastreio:** TST-06, BD-09
- **Onda / ordem:** Onda 5 · depois de E020 · paralelizável com E087, E088, E092, E097, E098, E099
- **Objetivo de negócio:** Regressão de peso de página, de imagem ou de sitemap passa a ser pega, porque os testes deixam de rodar com catálogo vazio.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O banco do CI tem 0 produtos: `supabase/seed.sql` não insere produto nem imagem. `HTML_BUDGET_BYTES = 105_000` (`src/lib/performance-budget.test.ts:36`) foi calibrado com 12 produtos (`:23`). `search_products` não aparece em nenhum teste. O aceite da auditoria: `supabase db reset` sobe 3 empresas, 20 produtos e 2 papéis.
- **Escopo, fazer:**
  1. Ampliar `supabase/seed.sql`: terceira empresa aprovada e 20 produtos aprovados com imagem, faixa de preço, categoria e faceta.
  2. Em `performance-budget`, `image-cls` e `crawl-coverage`, exigir ao menos 1 card de produto no HTML antes de medir.
  3. Acrescentar caso que chama `search_products` e espera os 20; recalibrar o teto de HTML com o pior caso medido mais 15%, anotado no comentário.
- **Escopo, NÃO fazer:** Não subir o teto sem medir; não usar imagem hospedada fora (o CI não deve depender de rede de terceiros).
- **Arquivos/objetos esperados:** `supabase/seed.sql`; `src/lib/performance-budget.test.ts`; `src/lib/image-cls.test.ts`; `src/lib/crawl-coverage.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `supabase db reset` local → `select count(*) from products` = 20 e 3 empresas com `status = 'approved'`
  - [ ] `npx vitest run src/lib/performance-budget.test.ts src/lib/image-cls.test.ts src/lib/crawl-coverage.test.ts` com o servidor no ar → 0 falhas
  - [ ] Com os produtos retirados do seed → os mesmos testes falham por falta de produto na página
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E093)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Reverter o commit do seed e dos 3 testes.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E094 · Instalar Playwright e cobrir as jornadas públicas: buscar produto e pedir orçamento

- **Rastreio:** TST-04
- **Onda / ordem:** Onda 5 · depois de E093 · paralelizável com E089, E090, E091, E097, E098, E099
- **Objetivo de negócio:** Botão morto na busca ou no pedido de orçamento passa a ser pego antes do cliente.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Não há ferramenta de navegador no `package.json`; `vitest.config.ts:14-15` roda em ambiente `node` e só inclui `src/**/*.test.ts`. A busca fica em `src/routes/buscar.tsx` e o envio do orçamento em `src/routes/orcamento.index.tsx:116` (`submit_quote_cart`). O catálogo local vem do seed de 20 produtos.
- **Escopo, fazer:**
  1. Adicionar `@playwright/test` como devDependency, `playwright.config.ts` com `baseURL` de `TEST_BASE_URL` e pasta `e2e/`, fora do `include` do Vitest.
  2. Jornada 1: abrir `/buscar`, digitar o nome de um produto do seed e ver o card no resultado.
  3. Jornada 2: adicionar produto ao carrinho de orçamento, preencher, enviar e conferir a tela de enviado e o lead no banco local.
- **Escopo, NÃO fazer:** Não rodar contra produção (INF-02): a jornada 2 grava lead. Não colocar o passo no CI nesta etapa.
- **Arquivos/objetos esperados:** `package.json`; `package-lock.json`; `playwright.config.ts (novo)`; `e2e/busca.spec.ts (novo)`; `e2e/orcamento.spec.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx playwright test e2e/busca.spec.ts e2e/orcamento.spec.ts` contra o app local com banco local → 2 passam
  - [ ] `npx vitest run` → mesmo total de arquivos de antes (a pasta `e2e/` não entra)
  - [ ] Com o botão de enviar orçamento desabilitado de propósito na cópia local → a jornada 2 falha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E094)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Remover `e2e/`, a configuração e a devDependency.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E095 · Cobrir em navegador as jornadas logadas: cadastro, publicar produto e conversar

- **Rastreio:** TST-04, AUTN-06
- **Onda / ordem:** Onda 5 · depois de E094 · paralelizável com E090, E091, E092, E097, E098, E099
- **Objetivo de negócio:** Quebra no login, no cadastro ou na publicação de produto é percebida no teste, não pelo vendedor.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Login e cadastro ficam em `src/routes/auth.tsx`; publicar produto em `src/routes/_authenticated/painel.produtos.novo.tsx`; conversa em `painel.mensagens.$id.tsx` e `src/components/message-seller-button.tsx:58`. A área logada redireciona para `/auth` sem sessão (`_authenticated/route.tsx:13`). Nada disso tem teste (AUTN-06).
- **Escopo, fazer:**
  1. Jornada 3: cadastro de conta nova no Auth local e chegada ao painel.
  2. Jornada 4: dono do seed faz login, cria produto com foto e vê o produto na lista do painel.
  3. Jornada 5: comprador do seed abre conversa pelo botão do produto e o dono vê a mensagem; incluir saída da conta e bloqueio de `/painel` sem sessão.
- **Escopo, NÃO fazer:** Não rodar contra produção (INF-02); não fixar frase de tela que outra área vai mudar (AUTN-05): localizar por papel e rótulo.
- **Arquivos/objetos esperados:** `e2e/cadastro.spec.ts (novo)`; `e2e/publicar-produto.spec.ts (novo)`; `e2e/conversa.spec.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx playwright test` contra o app local → 5 jornadas passam em até 3 min
  - [ ] Na jornada 5, abrir `/painel` sem sessão → URL final começa com `/auth`
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E095)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Apagar os 3 arquivos de jornada.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E096 · Rodar as 5 jornadas de navegador no CI contra o servidor buildado

- **Rastreio:** TST-04
- **Onda / ordem:** Onda 5 · depois de E095, E082 · paralelizável com E091, E092, E097, E098, E099, E100
- **Objetivo de negócio:** As jornadas que geram receita passam a travar a PR, em vez de rodar só na máquina de quem lembrou.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As jornadas ficam em `e2e/` e rodam localmente. O CI (`.github/workflows/ci.yml`) tem um job só, `verify`, com teto de 25 min (`:20`), que já sobe o banco local e o servidor do app. A auditoria pede 5 jornadas verdes em até 3 min no servidor buildado (CICD-03).
- **Escopo, fazer:**
  1. Acrescentar ao `ci.yml`, depois do passo de testes, `npx playwright install --with-deps chromium` e `npx playwright test`.
  2. Publicar o relatório e os traces como artefato só quando falhar.
  3. Medir o tempo do passo em 3 runs e anotar na PR.
- **Escopo, NÃO fazer:** Não tornar o passo opcional (`continue-on-error`); não instalar navegador além do Chromium.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Run do CI da PR → passo das jornadas verde com 5 testes
  - [ ] Tempo do passo `npx playwright test` nos 3 runs ≤ 3 min
  - [ ] PR de prova que remove o botão de enviar orçamento → CI vermelho no passo das jornadas
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E096)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Remover os passos do `ci.yml`.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
