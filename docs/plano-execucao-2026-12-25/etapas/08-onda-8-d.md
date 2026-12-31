# Onda 8: Desempenho, limpeza e documentação (parte 4 de 6): E178 a E182

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E178 · Preparar migration de privilégio mínimo: revogar o padrão e conceder só o que cada papel usa

- **Rastreio:** AUTZ-06, AUTZ-08, AUTZ-09
- **Onda / ordem:** Onda 8 · depois de E107, E020 · paralelizável com E173, E174, E176, E177, E181, E182
- **Objetivo de negócio:** Uma regra de acesso errada deixa de virar falha imediata: o banco ganha segunda barreira por tabela e por função.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `authenticated` escreve em quase toda tabela por privilégio padrão. messages tem 2 policies de SELECT iguais (`supabase/migrations/20260723131644_*.sql:70`; `20261208210000_*.sql:104-105`); `has_role` roda para `anon` (`20261209150000_*.sql:13-14`); `security_events_insert_csp_anon` aceita conteúdo livre (`20261208210000_*.sql:84-88`).
- **Escopo, fazer:**
  1. Migration nova: `ALTER DEFAULT PRIVILEGES ... REVOKE ALL` e, por tabela, REVOKE geral seguido dos GRANTs listados em `scripts/sql/privilegios/em-uso.md`.
  2. Remover a policy duplicada de messages e a de INSERT em security_events (a rota grava pelo servidor, `csp-report.ts:148`); em kits, usar helper sem parâmetro.
  3. Revisar o EXECUTE de funções internas concedido a `anon` e `authenticated` depois da auditoria: reconfirmar antes de mexer; detalhe no relato ao dono.
  4. Atualizar `scripts/sql/privilegios/esperado.txt`: o diff desse arquivo é o que o dono revisa.
- **Escopo, NÃO fazer:** Não aplicar em produção; não revogar o que `em-uso.md` lista como usado pela tela publicada; manter o INSERT de `anon` em leads.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_privilegio_minimo.sql (novo)`; `scripts/sql/volta/<timestamp>_privilegio_minimo.sql (novo)`; `scripts/sql/privilegios/esperado.txt (criado em E107)`; `scripts/sql/privilegios/em-uso.md (criado em E107)`; `supabase/migrations/20260723131644_86f3f146-36c5-4122-add3-ffe93ee38d84.sql`; `supabase/migrations/20261208210000_restaura_objetos_fora_de_migration.sql`; `supabase/migrations/20261209150000_grants_helpers_em_policies.sql`; `supabase/migrations/20260723120808_716b88ae-3f1a-47a7-8b6b-a77ccded0c41.sql`; `supabase/migrations/20261210150000_revoga_write_anon.sql`; `src/routes/api/public/hooks/csp-report.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, `npx vitest run` inteiro passa com a migration aplicada no banco local
  - [ ] No CI, GET em `/rest/v1/kits` como anônimo → 200 (a troca de `has_role` não repete o 500 de /kits)
  - [ ] `wc -l < scripts/sql/privilegios/esperado.txt` → menor que o valor da fotografia inicial
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E178)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E179 · Aplicar em produção o privilégio mínimo e comparar o catálogo com o esperado versionado

- **Rastreio:** AUTZ-06, AUTZ-08, AUTZ-09
- **Onda / ordem:** Onda 8 · depois de E178, E006 · paralelizável com E175, E176, E177, E181, E182, E183
- **Objetivo de negócio:** O banco real passa a negar por padrão o que nenhuma tela usa, mesmo que uma regra de acesso seja aberta por engano.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** É a migration de maior alcance da área: toca os privilégios de todas as tabelas de `public`. A revogação em laço de 10/12 derrubou contato, amostra e orçamento até 25/12 (`supabase/migrations/20261225150000_*.sql:10-16`). Por isso só entra com o site publicável e com o SQL de volta à mão.
- **Escopo, fazer:**
  1. Com o sim do dono, aplicar com `psql -v ON_ERROR_STOP=1 -f` em horário de pouco uso; registrar a versão em `schema_migrations`.
  2. Rodar `scripts/sql/privilegios/consulta.sql` em produção e comparar com `esperado.txt`.
  3. Percorrer no site: home, busca, /kits, contato, login, painel do vendedor e painel de admin; qualquer 401, 403 ou 500 novo pede a volta imediata.
- **Escopo, NÃO fazer:** Não aplicar junto com outra migration; não aplicar com as publicações da Vercel bloqueadas.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_privilegio_minimo.sql (criado em E178)`; `scripts/sql/volta/<timestamp>_privilegio_minimo.sql (criado em E178)`; `scripts/sql/privilegios/consulta.sql (criado em E107)`; `scripts/sql/privilegios/esperado.txt (criado em E107)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Saída de `scripts/sql/privilegios/consulta.sql` em produção → igual a `esperado.txt`
  - [ ] `select has_function_privilege('anon','public.has_role(uuid,public.app_role)','EXECUTE')` → f
  - [ ] `select count(*) from pg_policies where tablename='messages' and cmd='SELECT'` → 1
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Home, busca, /kits, contato, login e os dois painéis respondem sem erro 401, 403 ou 500 depois de aplicar.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E179)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_privilegio_minimo.sql (GRANTs anteriores).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E180 · Trocar auth.uid() por (select auth.uid()) nas policies e aplicar em produção com prova

- **Rastreio:** PERF-11
- **Onda / ordem:** Onda 8 · depois de E179 · paralelizável com E175, E176, E177, E182, E184, E185
- **Objetivo de negócio:** As consultas de quem está logado deixam de ficar mais lentas conforme o catálogo cresce.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria mediu 75 policies de `public` com `auth.uid()` avaliado por linha e nenhuma com `(select auth.uid())`; hoje `rg "\(select auth.uid\(\)\)" supabase/migrations` = 0. O total vem do banco (o repositório acumula 132 CREATE POLICY): ⚠ confirmar contando em pg_policies no banco local montado pelas migrations. Migration só de reescrita de expressão em policies. Nenhum workflow aplica migration (AGENTS.md); por mexer em RLS, exige o sim do dono e prova pelo objeto. Produção pode ter policy que as migrations não têm (o ROADMAP registra deriva na quarta rodada): comparar antes de aplicar.
- **Escopo, fazer:**
  1. No banco local, listar de pg_policies as policies de `public` cujo qual ou with_check tem auth.uid() fora de (select ...).
  2. Gerar a migration com um ALTER POLICY por policy, trocando só a expressão, sem alterar papel, comando ou regra.
  3. Guardar em scripts/sql/ o SQL de volta com as definições originais e o diff de pg_policies antes e depois.
  4. Deixar a PR aberta para o dono, listando na descrição cada policy alterada.
  5. Antes: exportar pg_policies de `public` em produção e comparar com o banco local; se houver policy só em produção, parar e relatar.
  6. Com o sim do dono, aplicar com `psql -v ON_ERROR_STOP=1 -f` pelo pooler, fora do horário de pico.
  7. Depois: conferir pg_policies e repetir uma leitura como anônimo e uma como usuário logado de teste.
- **Escopo, NÃO fazer:** Não criar, apagar nem afrouxar policy; não tocar em storage; gerar só depois das correções de permissão das outras áreas; não aplicar se a lista de produção divergir da local; não usar `supabase db push`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_policies_select_auth_uid.sql (novo)`; `scripts/sql/policies-select-auth-uid/volta.sql (novo)`; `src/lib/rls-contract.test.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Banco local: policies de public com `auth.uid()` fora de `(select ...)` → 0
  - [ ] `npx vitest run src/lib/rls-contract.test.ts` → passa
  - [ ] Diff de pg_policies antes e depois (anexo à PR) difere só pela troca da expressão
  - [ ] Produção: policies de public com `auth.uid()` fora de `(select ...)` → 0
  - [ ] Produção: GET /rest/v1/products como anônimo → 200, como antes da aplicação
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: pg_policies em produção sem auth.uid() solto e catálogo público respondendo 200
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E180)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar scripts/sql/policies-select-auth-uid/volta.sql.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E181 · Fazer o filtro de preço da busca considerar a promoção e aplicar em produção

- **Rastreio:** NEG-16
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E177, E178, E179, E182, E184, E185
- **Objetivo de negócio:** Produto em oferta deixa de sumir quando o comprador filtra por preço.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `search_products` filtra por `p.price` (supabase/migrations/20261218080000_search_products_recorte_por_ids.sql:108-109) e ignora `promo_price`, embora a ordenação use a promoção. A auditoria reproduziu: produto de R$ 20 por R$ 5 não aparece em 'até R$ 10'. A migration desta etapa troca só duas condições de `search_products`; assinatura e colunas de retorno ficam iguais, então o site publicado continua chamando a função do mesmo jeito.
- **Escopo, fazer:**
  1. Recriar `search_products` trocando o filtro para o preço efetivo (promoção vigente, senão preço), igual ao usado na ordenação, sem mudar assinatura nem grants.
  2. Teste local: produto de 20 por 5 aparece em 'até 10' e some em 'a partir de 10'.
  3. PR aberta para o dono, com o SQL de volta no corpo.
  4. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  5. Provar com `pg_get_functiondef` e uma busca de leitura com faixa de preço.
  6. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não mudar ordenação, facetas nem invariantes de visibilidade; não aplicar junto com outra migration que recrie `search_products`.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_search_products_filtro_preco_promocional.sql (novo)`; `src/lib/rls-contract.test.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: `_price_max` = 10 devolve o produto com `promo_price` 5 e `price` 20
  - [ ] Teste: `_price_min` = 10 não devolve esse produto
  - [ ] `rg -l "FUNCTION public.search_products" supabase/migrations | sort | tail -1` → a migration nova
  - [ ] `pg_get_functiondef` de `search_products` em produção usa `promo_price` nas duas condições de preço
  - [ ] Busca de leitura em produção com preço máximo devolve 200
  - [ ] `SELECT has_function_privilege('anon', oid, 'EXECUTE') FROM pg_proc WHERE proname='search_products'` → true
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /buscar de produção, produto em promoção aparece na faixa do preço promocional.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E181)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a definição de 20261218080000 (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E182 · Corrigir 4 pontos de tela: link do aviso de avaliação, selo vencido, lido ao abrir e /contato

- **Rastreio:** NEG-17, NEG-18, NEG-19, NEG-20
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E179, E180, E181, E183, E184, E185
- **Objetivo de negócio:** Quatro enganos pequenos de tela deixam de confundir vendedor e comprador.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `notify_new_review` grava o link `/empresa/<id>` (supabase/migrations/20260723131309_2161fd28-529f-44a7-a98a-5bd8ee23d3da.sql:139), mas src/routes/empresa.$slug.tsx busca por `slug` (linha 56) e responde 'não encontrada'. Os avisos já gravados têm o link com id, então corrigir só a trigger não consertaria os antigos. src/routes/fornecedores.$slug.tsx:199 e :260 chamam `<PlanBadge>` sem `featuredUntil`; src/routes/empresas-a-z.tsx:50 não lê `featured_until` e :240 mostra o plano cru. Em painel.admin.empresas.tsx:313 a validade é lida com `toISOString()` (UTC): 31/01 volta como 01/02 no campo. src/routes/_authenticated/painel.leads.tsx:135-158 chama `mark_leads_read` com todos os não lidos assim que a lista carrega; o selo 'Não lido' (linha 338) some sem o vendedor ter aberto o pedido. A RPC aceita uma lista de ids. src/routes/planos.tsx:195 manda para `/contato?plano=pro` ou `premium`, mas src/routes/contato.tsx não lê o parâmetro (0 ocorrência de `validateSearch` ou `plano`). O formulário só monta `mailto:` (linhas 92-101); quem não tem programa de e-mail fica sem caminho.
- **Escopo, fazer:**
  1. Em empresa.$slug.tsx, quando o parâmetro tiver formato de UUID (`isUuid` de src/lib/uuid.ts), buscar a empresa aprovada por `id` e redirecionar para /empresa/<slug>.
  2. Manter a lista de colunas públicas da consulta (`COMPANY_PUBLIC_FIELDS`).
  3. Teste: UUID de empresa aprovada redireciona; UUID inexistente dá 404.
  4. Ler `featured_until` nas duas rotas e passar ao `PlanBadge`; em empresas-a-z, usar `isFeatured` de src/lib/plan.ts.
  5. No admin, converter a data de e para 'America/Sao_Paulo' ao mostrar e ao gravar o fim do dia.
  6. Teste: plano vencido ontem não mostra selo; 31/01 gravado volta como 31/01.
  7. Remover a marcação automática ao carregar.
  8. Marcar como lido só o pedido em que o vendedor agir (abrir detalhe, mudar status, responder) e criar o botão 'Marcar todos como lidos'.
  9. Teste: carregar a lista não chama `mark_leads_read`; agir em 1 pedido chama com 1 id.
  10. Validar `?plano=` (pro ou premium) na rota e preencher o assunto com o plano escolhido.
  11. Mostrar o endereço de contato em texto, com botão de copiar, junto do formulário.
  12. Teste: /contato?plano=pro abre com o assunto preenchido; valor inválido é ignorado.
- **Escopo, NÃO fazer:** Não usar `select("*")` em `companies`; não criar migration para isso. Não mudar a ordem das listas nem a regra de `isFeatured`. Não criar regra de transição de status (decisão D30); não mudar a RPC. Não gravar contato no banco aqui (depende da fila de e-mail e da decisão do provedor).
- **Arquivos/objetos esperados:** `src/routes/empresa.$slug.tsx`; `src/lib/empresa-por-id-contract.test.ts (novo)`; `src/routes/fornecedores.$slug.tsx`; `src/routes/empresas-a-z.tsx`; `src/routes/_authenticated/painel.admin.empresas.tsx`; `src/lib/plan.test.ts (novo, ou o criado em outra etapa)`; `src/routes/_authenticated/painel.leads.tsx`; `src/lib/leads-lido-contract.test.ts (novo)`; `src/routes/contato.tsx`; `src/lib/contato-plano-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/empresa-por-id-contract.test.ts` → casos redireciona e 404 passam
  - [ ] `rg -n "isUuid" 'src/routes/empresa.$slug.tsx'` → ao menos 1
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] `rg -n "featured_until" src/routes/empresas-a-z.tsx 'src/routes/fornecedores.$slug.tsx'` → os 2 arquivos
  - [ ] `npx vitest run src/lib/plan.test.ts` → casos 'vencido ontem' e '31/01' passam
  - [ ] `rg -n "toISOString\(\)\.slice\(0, 10\)" src/routes/_authenticated/painel.admin.empresas.tsx` → 0 linhas
  - [ ] `npx vitest run src/lib/leads-lido-contract.test.ts` → 2 casos passam
  - [ ] `rg -n "autoReadRef" src/routes/_authenticated/painel.leads.tsx` → 0 linhas
  - [ ] `npx vitest run src/lib/contato-plano-contract.test.ts` → 2 casos passam
  - [ ] `rg -n "validateSearch" src/routes/contato.tsx` → 1 ocorrência
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Abrir /empresa/<id de empresa aprovada> em produção redireciona para /empresa/<slug>.
  - [ ] Em produção: Em /empresas-a-z de produção, empresa com plano vencido aparece sem selo.
  - [ ] Em produção: Em /painel/leads de produção, abrir a tela mantém o selo 'Não lido' nos pedidos não abertos.
  - [ ] Em produção: Abrir /contato?plano=premium em produção mostra o assunto já com 'Premium'.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E182)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
