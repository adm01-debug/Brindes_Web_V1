# Onda 2: Dado de um não pode ser lido, forjado ou apagado por outro (parte 4 de 6): E035 a E040

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E035 · Preparar migration que trava comprador e empresa da conversa e a escrita direta em papéis

- **Rastreio:** AUTZ-02, AUTZ-03, DAD-13
- **Onda / ordem:** Onda 2 · depois de E021, E004 · paralelizável com E029, E030, E032, E034, E038, E039
- **Objetivo de negócio:** A loja não entrega o histórico de um cliente a terceiro e ninguém remove administrador sem registro.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A policy 'participants update conversation' não limita coluna (`supabase/migrations/20260723131644_*.sql:16`, :35-40). 'Admins can manage user roles' libera escrita direta em user_roles (`20260716095642_*.sql:95-100`). A tela só arquiva/silencia (`painel.mensagens.index.tsx:191-228`) e troca papel por RPC (`painel.admin.usuarios.tsx:85`).
- **Escopo, fazer:**
  1. SQL da auditoria :207-211: UPDATE em conversations só nas 7 colunas de arquivar, silenciar e `last_message_at`; DROP da policy e REVOKE de escrita em user_roles.
  2. Conferir que `start_conversation` (INVOKER, `20261218040000_*.sql:117-144`) segue gravando `last_message_at` e que `handle_new_user` segue criando o papel do dono.
  3. Testes: negativos (trocar `buyer_id` e `company_id`; DELETE direto em user_roles como admin) e positivos (arquivar, silenciar, conversa repetida, `admin_set_user_role`).
  4. SQL de volta em `scripts/sql/volta/<timestamp>_conversa_e_papeis.sql`.
- **Escopo, NÃO fazer:** Não aplicar em produção; o único de conversa geral (DAD-13, parte de dado) vai em E175.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_conversa_e_papeis.sql (novo)`; `scripts/sql/volta/<timestamp>_conversa_e_papeis.sql (novo)`; `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`; `supabase/migrations/20260723131644_86f3f146-36c5-4122-add3-ffe93ee38d84.sql`; `supabase/migrations/20260716095642_1effba3e-2df1-41ed-93d3-8caac93e8a97.sql`; `supabase/migrations/20261218040000_fecha_validacoes_server_side.sql`; `src/routes/_authenticated/painel.mensagens.index.tsx`; `src/routes/_authenticated/painel.admin.usuarios.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, PATCH de `buyer_id` em conversations → erro 42501; PATCH de `buyer_archived_at` → 204
  - [ ] No CI, DELETE em user_roles com conta admin → erro 42501; RPC `admin_set_user_role` → 2xx
  - [ ] No CI, segunda chamada de `start_conversation` para a mesma empresa e produto → devolve o mesmo id
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E035)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E036 · Aplicar em produção a trava de conversa e de papéis e provar pelo catálogo

- **Rastreio:** AUTZ-02, AUTZ-03, DAD-13
- **Onda / ordem:** Onda 2 · depois de E035 · paralelizável com E032, E033, E034, E037, E038, E039
- **Objetivo de negócio:** O histórico de um cliente não muda de dono e o sistema não fica sem administrador por escrita direta na tabela.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D02 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** A auditoria testou este SQL na cópia do banco: iniciar conversa, responder, arquivar, silenciar e conceder papel pela função seguem funcionando (`docs/AUDITORIA-2026-12.md:204-212`). Nenhum workflow aplica migration; a prova é o objeto no catálogo (`AGENTS.md`).
- **Escopo, fazer:**
  1. Com o sim do dono, mergear e aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  2. Antes de aplicar, conferir em `user_roles` que existe pelo menos 1 admin; depois, rodar as consultas da checklist.
  3. Colar na PR o resultado das consultas e do teste em transação revertida.
- **Escopo, NÃO fazer:** Não aplicar sem o sim do dono; não alterar papel de usuário real para testar.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_conversa_e_papeis.sql (criado em E035)`; `scripts/sql/volta/<timestamp>_conversa_e_papeis.sql (criado em E035)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select has_table_privilege('authenticated','public.conversations','UPDATE')` → f; `has_column_privilege` da coluna `buyer_muted` para UPDATE → t
  - [ ] `select count(*) from pg_policies where tablename='user_roles' and policyname='Admins can manage user roles'` → 0
  - [ ] `select has_table_privilege('authenticated','public.user_roles','DELETE')` → f
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, UPDATE de `buyer_id` falha com 42501; arquivar conversa e a tela de usuários do admin funcionam.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E036)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_conversa_e_papeis.sql.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E037 · Preparar migration que prende foto, logo e banner à pasta da empresa e repõe a limpeza na troca

- **Rastreio:** DAD-03
- **Onda / ordem:** Onda 2 · depois de E004, E021 · paralelizável com E030, E032, E034, E036, E041, E042
- **Objetivo de negócio:** Uma loja não aponta para arquivo de outra, e trocar logo ou banner volta a apagar o arquivo antigo.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A PR #146 fez a limpeza só apagar dentro de `<company_id>/` (`supabase/migrations/20261225160000_*.sql:101-166`, :185-201). Faltam: o gatilho de escrita pedido na auditoria (:429); no ramo UPDATE de `companies_cleanup_assets`, `v_path` deixou de ser calculada (:103-104, :123-124) e o arquivo antigo fica; e DAD-03, parte restante.
- **Escopo, fazer:**
  1. Gatilho BEFORE INSERT OR UPDATE em `product_images.url`, `companies.logo_url` e `banner_url` que recusa caminho novo fora de `<company_id>/`; linha antiga fica como está.
  2. Repor em `companies_cleanup_assets` o cálculo de `v_path` a partir de `OLD.logo_url` e `OLD.banner_url`, como em `20261218120000_*.sql:56` e :72.
  3. DAD-03, parte restante: reconfirmar antes de mexer; o detalhe está no relato ao dono e entra nesta mesma migration.
  4. Completar a guarda de `schema-guards.test.ts:1710-1728` e criar teste no banco local: loja 2 grava caminho da loja 1 → erro; troca de logo remove o arquivo antigo.
- **Escopo, NÃO fazer:** Não aplicar em produção; não mover as 12 fotos de `promo-brindes/`; não descrever a parte restante em texto público.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_arquivo_na_pasta_da_empresa.sql (novo)`; `scripts/sql/volta/<timestamp>_arquivo_na_pasta_da_empresa.sql (novo)`; `supabase/migrations/20261225160000_foto_kit_e_pasta_do_arquivo.sql`; `supabase/migrations/20261218120000_limpeza_storage_volta_a_apagar.sql`; `src/lib/schema-guards.test.ts`; `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, INSERT em product_images com caminho iniciado pelo id de outra empresa → erro
  - [ ] No CI, trocar `logo_url` da própria empresa por arquivo novo → o objeto antigo sai de `storage.objects` ou entra em `storage_cleanup_queue`
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E037)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E038 · Aplicar em produção a trava de pasta dos arquivos e provar pelo catálogo

- **Rastreio:** DAD-03
- **Onda / ordem:** Onda 2 · depois de E037 · paralelizável com E034, E035, E036, E039, E040, E041
- **Objetivo de negócio:** Nenhuma conta cadastrada consegue fazer o banco apagar ou apontar para arquivo de concorrente.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D02 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** A auditoria registra que a migration `20261225160000` está aplicada em produção (`docs/AUDITORIA-2026-12.md:986-987`); a correção preparada recria as mesmas funções. Em 27/12 havia 16 objetos no Storage e fila de limpeza vazia (`docs/ROADMAP.md:1339-1344`). Aplicação à mão, prova pelo objeto (`AGENTS.md`).
- **Escopo, fazer:**
  1. Anotar antes `select count(*) from storage.objects` por bucket e `select count(*) from public.storage_cleanup_queue`.
  2. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  3. Rodar as consultas da checklist e repetir as duas contagens; colar tudo na PR.
- **Escopo, NÃO fazer:** Não aplicar sem o sim do dono; não apagar objeto do Storage à mão para 'testar'.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_arquivo_na_pasta_da_empresa.sql (criado em E037)`; `scripts/sql/volta/<timestamp>_arquivo_na_pasta_da_empresa.sql (criado em E037)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select tgname from pg_trigger where tgrelid in ('public.product_images'::regclass,'public.companies'::regclass) and not tgisinternal` → traz os gatilhos novos
  - [ ] `select pg_get_functiondef('public.companies_cleanup_assets'::regproc)` → o ramo UPDATE atribui `v_path` antes de usar
  - [ ] `select count(*) from storage.objects` por bucket → igual ao valor anotado antes de aplicar
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, gravar em `logo_url` um caminho de outra pasta falha; enviar foto pelo painel segue funcionando.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E038)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_arquivo_na_pasta_da_empresa.sql.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E039 · Corrigir o filtro de HTML que corta texto legítimo e aplicar em produção

- **Rastreio:** DAD-04
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E035, E036, E038, E040, E041, E042
- **Objetivo de negócio:** Preço e condição escritos pelo cliente ('promocional = 5,00') chegam inteiros à loja.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `strip_dangerous_html` remove `on[a-z]+\s*=...` em qualquer texto, fora de tag (`supabase/migrations/20260716142947_*.sql:17-19`). É a única definição da função e sete gatilhos a usam, inclusive o de leads (`docs/SEGURANCA.md:73-77`). A auditoria reproduziu a perda em pedido e em link de produto (`docs/AUDITORIA-2026-12.md:378`). A função é IMMUTABLE e usada por sete gatilhos de escrita (`supabase/migrations/20260716142947_*.sql:1-6`; `docs/SEGURANCA.md:73-77`). A troca só muda o texto que passa a ser gravado daqui em diante; nenhuma tela depende do corte. Aplicação à mão, prova pelo objeto (`AGENTS.md`).
- **Escopo, fazer:**
  1. Migration nova recriando a função: aplicar as três regras de `on...=` só dentro de `<...>`, ou removê-las (auditoria :431-432); manter as regras de tag e `javascript:`.
  2. Ensaio em `scripts/sql/ensaio-filtro-html/` (molde de `ensaio-salvar-produto/`): lead com 'Valor promocional = 5,00 por unidade; condicao=30 dias' volta igual.
  3. Guarda em `src/lib/schema-guards.test.ts`: a última definição não tem regra de `on...=` aplicada fora de tag.
  4. SQL de volta com a definição atual, copiada de `20260716142947_*.sql`.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  6. Rodar as duas consultas da checklist em produção e colar o resultado na PR.
- **Escopo, NÃO fazer:** Não reprocessar textos já gravados (o que foi cortado não se recupera); não aplicar sem o sim do dono; não alterar os gatilhos que chamam a função.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_filtro_html_so_dentro_de_tag.sql (novo)`; `scripts/sql/ensaio-filtro-html/ (novo)`; `supabase/migrations/20260716142947_3fe0a6a3-0ba9-474b-a508-e02b0cc626da.sql`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No banco local, `select public.strip_dangerous_html('Valor promocional = 5,00; condicao=30 dias')` → devolve o texto idêntico
  - [ ] No banco local, `select public.strip_dangerous_html('<img src=x onerror=alert(1)>')` → resultado sem `onerror=`
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] `select public.strip_dangerous_html('promocional = 5,00')` em produção → 'promocional = 5,00'
  - [ ] `select public.strip_dangerous_html('<img src=x onerror=alert(1)>')` em produção → sem `onerror=`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Por SELECT em produção, a função devolve 'condicao=30 dias' sem cortar.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E039)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a definição antiga guardada no SQL de volta da PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E040 · Preparar migration com as regras de validação que hoje só existem na tela

- **Rastreio:** VAL-01, VAL-03, VAL-04, VAL-07
- **Onda / ordem:** Onda 2 · depois de E004, E021 · paralelizável com E034, E036, E038, E039, E044, E045
- **Objetivo de negócio:** Preço promocional negativo, link malicioso, texto gigante e amostra sem endereço passam a ser recusados também pela API.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Regras só no Zod: `src/lib/schemas.ts:79`, :85, :97, :107-119, :229-255 e amostra em :265-268. No banco, `promo_price` e `video_url` não têm CHECK (`supabase/migrations/20260726155422_*.sql:85`, :87); comentário, endereço e assunto não têm teto; o anexo de mensagem entrou sem CHECK (`20260723134228_*.sql:2-6`).
- **Escopo, fazer:**
  1. Migration nova com os CHECKs `NOT VALID` da auditoria :1307-1313 e os de telefone, CNPJ, UF, material, ajuste de variação, assunto e anexo (:1315), com os limites do Zod.
  2. Cada CHECK tem de aceitar o que a tela publicada envia hoje: campo vazio como NULL e anexo em `<id da conversa>/...` (`painel.mensagens.$id.tsx:311`).
  3. Teste de paridade em `rls-escrita.test.ts`: cada caso de VAL-01, 03, 04 e 07 (auditoria :1261-1267) enviado pela API é recusado e o valor válido vizinho é aceito.
  4. Corrigir `docs/SEGURANCA.md:93-95`, que afirma que tela e banco já se espelham e que isso é testado.
- **Escopo, NÃO fazer:** Não aplicar nem rodar `VALIDATE CONSTRAINT` em produção nesta etapa; não endurecer regra além do que o Zod já exige.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_checks_de_validacao.sql (novo)`; `scripts/sql/volta/<timestamp>_checks_de_validacao.sql (novo)`; `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`; `src/lib/schemas.ts`; `docs/SEGURANCA.md`; `supabase/migrations/20260726155422_fc892a01-adf1-41a7-a5b1-2e7152f669cc.sql`; `supabase/migrations/20260723134228_98a14e39-cb0b-4639-8705-5387e4f04723.sql`; `supabase/migrations/20260723121555_9e68b14f-3219-4db0-8489-205249c3678d.sql`; `supabase/migrations/20260723130554_27d1aabb-ee46-4bd1-a0a4-33170367104a.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, PATCH de produto com `promo_price=-5` e com `video_url='javascript:alert(1)'` → erro 23514 nos dois
  - [ ] No CI, lead `kind=sample` sem `shipping_city` → erro 23514; amostra com endereço e cidade → 201
  - [ ] No CI, mensagem com `attachment_size=-5` → erro 23514
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E040)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
