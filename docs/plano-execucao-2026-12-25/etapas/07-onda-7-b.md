# Onda 7: Funcionalidades não iniciadas que dependem do dono (parte 2 de 3): E145 a E150

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E145 · Preparar as migrations de exportar os próprios dados e de pedir a exclusão da conta

- **Rastreio:** SEG-08
- **Onda / ordem:** Onda 7 · depois de E144 · paralelizável com E140, E141, E142, E143, E149, E150
- **Objetivo de negócio:** O titular passa a baixar os próprios dados e a pedir a exclusão sozinho, com prazo para desistir.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D18 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** SEG-08, parte 'Baixar meus dados'. Não existe RPC de exportação (rg "export_my|delete_account" src supabase → 0). O mapa da etapa anterior diz quais tabelas entram. A migration fica em PR aberta para o dono (.github/CODEOWNERS) e só acrescenta função, então é compatível com o site que já está no ar. SEG-08, parte 'Excluir minha conta' (auditoria, linhas 1115-1116): prazo de arrependimento e preservação do pedido já recebido pela outra parte. Aceite: conta de teste excluída sem deixar dado pessoal além do prazo legal. Prazo e regra de preservação vêm da decisão D18.
- **Escopo, fazer:**
  1. Criar a RPC export_my_data(), que usa auth.uid() e devolve JSON só com as linhas do próprio usuário nas tabelas do mapa.
  2. REVOKE de PUBLIC e anon; GRANT só a authenticated; nenhum parâmetro de usuário.
  3. Teste no banco local do CI com dois usuários: o JSON de A não traz linha de B; chamada anônima recebe erro.
  4. SQL de volta (DROP FUNCTION) no cabeçalho e tipos em src/integrations/supabase/types.ts.
  5. Criar a tabela de pedidos de exclusão e as RPCs request_account_deletion() e cancel_account_deletion(), ambas com auth.uid().
  6. Criar a função interna que, vencido o prazo, apaga ou anonimiza conforme o mapa, manda os arquivos para a fila do Storage e apaga a linha em auth.users.
  7. Agendar a função em pg_cron e registrar cada execução em audit_log sem dado pessoal.
  8. Teste no banco local: conta excluída não deixa nome, e-mail nem telefone nas tabelas do mapa; o pedido recebido por outra empresa permanece.
- **Escopo, NÃO fazer:** Não aceitar id de usuário como argumento; não incluir dado de terceiros que identifique a outra parte. Não religar os expurgos de histórico pausados; não apagar pedido, conversa ou avaliação já recebidos por outra parte.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_lgpd_exportar_meus_dados.sql (novo)`; `src/lib/lgpd-exportar.test.ts (novo)`; `src/integrations/supabase/types.ts`; `supabase/migrations/<timestamp>_lgpd_excluir_conta.sql (novo)`; `src/lib/lgpd-excluir.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] npx vitest run src/lib/lgpd-exportar.test.ts no banco local → passa: usuário A não recebe linha de B
  - [ ] Chamada anônima à RPC no banco local → erro de permissão
  - [ ] npx tsc --noEmit → 0 erro com os tipos novos
  - [ ] npx vitest run src/lib/lgpd-excluir.test.ts no banco local → passa: 0 linha com e-mail, nome ou telefone da conta excluída
  - [ ] No mesmo teste: o lead recebido por outra empresa continua existindo depois da exclusão
  - [ ] Cancelar dentro do prazo: a conta fica íntegra e a função de exclusão não a toca
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E145)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E146 · Aplicar em produção as duas migrations de direitos do titular e provar pelos objetos

- **Rastreio:** SEG-08
- **Onda / ordem:** Onda 7 · depois de E145, E101 · paralelizável com E141, E142, E143, E148, E149, E150
- **Objetivo de negócio:** As funções de exportar e excluir passam a existir no banco real, prontas para a tela usar.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D18 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Mergear a PR não aplica a migration (AGENTS.md:255-279): a aplicação é à mão, por psql pelo pooler, e a prova é o objeto. As duas migrations só acrescentam função, tabela e job, então são compatíveis com o site no ar. Como a segunda apaga dado, aplicar só depois do backup provado.
- **Escopo, fazer:**
  1. Com o sim do dono, aplicar as duas migrations na ordem, com ON_ERROR_STOP=1, fora dos minutos :00, :15, :30 e :45.
  2. Provar: pg_get_functiondef das RPCs, information_schema da tabela de pedidos e has_function_privilege para anon e authenticated.
  3. Conferir em cron.job o job novo de exclusão e a primeira execução em cron.job_run_details.
- **Escopo, NÃO fazer:** Não testar exclusão com conta real de cliente; não usar schema_migrations como prova (AGENTS.md:226-253).
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_lgpd_exportar_meus_dados.sql`; `supabase/migrations/<timestamp>_lgpd_excluir_conta.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] SELECT has_function_privilege('anon','public.export_my_data()','execute') → false; para authenticated → true
  - [ ] cron.job tem 1 linha ativa para o job de exclusão criado pela migration
  - [ ] pg_get_functiondef('public.request_account_deletion()'::regprocedure) devolve a definição do repositório
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: RPC export_my_data chamada com a conta de teste em produção devolve JSON só com dados dela
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E146)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar o SQL de volta do cabeçalho das duas migrations (job, funções e tabela).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E147 · Pôr 'Baixar meus dados' e 'Excluir minha conta' em /painel/perfil

- **Rastreio:** SEG-08
- **Onda / ordem:** Onda 7 · depois de E146 · paralelizável com E142, E143, E148, E149, E150, E151
- **Objetivo de negócio:** O usuário exerce os direitos da LGPD pela própria tela, sem depender de e-mail e de trabalho manual.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D18 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.perfil.tsx (331 linhas) só edita dados da empresa (linhas 74-114): não há botão de exportar nem de excluir. /privacidade (privacidade.tsx:108-113) manda o titular escrever para um e-mail. As RPCs vêm das etapas de banco; o texto de /privacidade é NEG-14, de outra área.
- **Escopo, fazer:**
  1. Acrescentar a seção 'Privacidade e conta' com o botão que chama export_my_data e baixa o JSON.
  2. Botão 'Excluir minha conta' com confirmação em duas etapas, aviso do prazo e do que é preservado, chamando request_account_deletion.
  3. Mostrar o pedido pendente com a data final e o botão de cancelar; tratar erro com mensagem visível.
- **Escopo, NÃO fazer:** Não apagar nada direto pela tela (só pelas RPCs); não reescrever o formulário de empresa que já funciona.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.perfil.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] npx tsc --noEmit e npx eslint src/routes/_authenticated/painel.perfil.tsx → 0 erro
  - [ ] Com a conta de teste: 'Baixar meus dados' baixa 1 arquivo JSON que contém o e-mail da conta
  - [ ] Pedir exclusão e cancelar: a tabela de pedidos fica sem pedido ativo para a conta
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Conta de teste em produção: pedir exclusão, esperar o prazo e achar 0 linha com o e-mail dela nas tabelas do mapa
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E147)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o PR remove a seção; as RPCs ficam sem uso.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E148 · Criar app_flags com checagem no orçamento e no chat e provar o desligar em produção

- **Rastreio:** OPER-03
- **Onda / ordem:** Onda 7 · depois de E090, E091 · paralelizável com E144, E146, E147, E150, E151, E152
- **Objetivo de negócio:** Sob abuso, dá para desligar só o orçamento ou só o chat, sem tirar o portal inteiro do ar.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D19 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Não existe interruptor (busca por `app_flags|feature flag|maintenance` em `src` e `supabase` = 0). As últimas definições são `submit_quote_cart` em `20261226234500:40` (`SECURITY DEFINER`, `:43`) e `start_conversation` em `20261218040000:117`. A tela publicada tem de seguir funcionando com a flag ligada, que é o padrão. A migration de `app_flags` está em PR aberta, com teste e SQL de volta. Mergear não aplica (`AGENTS.md:255-279`). As 2 funções trocadas são as que geram pedido e conversa: o orçamento já parou em dezembro por detalhe de `SECURITY DEFINER` (`20261226234500:1-12`).
- **Escopo, fazer:**
  1. Criar `app_flags(key, enabled, updated_by, updated_at)` com RLS: leitura pública de `key` e `enabled`, escrita só de admin; semear `orcamento` e `chat` ligados.
  2. Recriar as 2 funções copiando a última definição e acrescentando no início a recusa com mensagem clara quando a flag estiver desligada.
  3. Testes no banco local: flag ligada → as suítes das RPCs passam; desligada → recusa com a mensagem; dono comum não altera flag.
  4. Cabeçalho com `-- VOLTA:` (funções anteriores e `DROP TABLE`); a PR fica aberta.
  5. Depois do sim do dono, mesclar e aplicar com `psql -v ON_ERROR_STOP=1 -f`; conferir `pg_get_functiondef` e `prosecdef` das 2 funções.
  6. Com as flags ligadas, enviar 1 orçamento e abrir 1 conversa de prova em produção; apagar os dados de prova com autorização do dono.
  7. Desligar `chat` com UPDATE, medir o tempo até a recusa, religar e registrar em `docs/OPERACAO.md`.
- **Escopo, NÃO fazer:** Não mudar regra de negócio das 2 funções; `CREATE OR REPLACE` zera `SECURITY DEFINER` se a cláusula não vier no comando; não deixar flag desligada ao fim; não aplicar perto dos minutos `:00`, `:15`, `:30` e `:45` (`AGENTS.md:300-304`).
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_app_flags.sql (novo)`; `src/lib/rpc-orcamento.test.ts`; `src/lib/rpc-conversa-e-moderacao.test.ts`; `src/integrations/supabase/types.ts`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `supabase db reset` local → sem erro; `select key, enabled from app_flags` → 2 linhas ligadas
  - [ ] `npx vitest run src/lib/rpc-orcamento.test.ts src/lib/rpc-conversa-e-moderacao.test.ts` → passa com os casos de flag desligada
  - [ ] `select prosecdef from pg_proc where proname = 'submit_quote_cart'` no banco local → `true`, como antes da migration
  - [ ] `select key, enabled from public.app_flags` em produção → 2 linhas, ambas `true` ao fim
  - [ ] `select prosecdef from pg_proc where proname = 'submit_quote_cart'` em produção → `true`
  - [ ] Com `chat` desligado, `start_conversation` recusa em menos de 1 min; religado, volta a criar conversa
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Desligar `chat` em `app_flags` faz `start_conversation` recusar em até 1 min, sem deploy
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E148)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar o bloco `-- VOLTA:` da migration (funções anteriores e `DROP TABLE`).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E149 · Mostrar aviso de indisponibilidade no orçamento e no chat quando a flag estiver desligada

- **Rastreio:** OPER-03
- **Onda / ordem:** Onda 7 · depois de E148 · paralelizável com E145, E146, E147, E150, E151, E152
- **Objetivo de negócio:** Com a função desligada, o cliente vê um aviso claro em vez de um erro genérico ao enviar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D19 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Com `app_flags` aplicada, as funções recusam a chamada quando desligadas. As telas chamam direto: `src/routes/orcamento.index.tsx:116` (`submit_quote_cart`) e `src/components/message-seller-button.tsx:58` (`start_conversation`). A auditoria pede leitura da flag com cache de 60 s.
- **Escopo, fazer:**
  1. Criar `src/hooks/use-app-flag.ts` que lê `app_flags` com `staleTime` de 60 s e assume ligado se a leitura falhar.
  2. No orçamento e no botão de mensagem, desabilitar o envio e mostrar o aviso quando a flag vier desligada.
  3. Tratar a recusa da função (corrida entre cache e banco) com a mesma mensagem.
- **Escopo, NÃO fazer:** Não bloquear a tela quando a leitura da flag falhar; não criar tela de admin para flags nesta etapa.
- **Arquivos/objetos esperados:** `src/hooks/use-app-flag.ts (novo)`; `src/routes/orcamento.index.tsx`; `src/components/message-seller-button.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx tsc --noEmit` e `npx eslint src/hooks/use-app-flag.ts` → sem erro
  - [ ] No banco local com `chat` desligado → o botão de mensagem aparece desabilitado com o aviso (jornada de navegador)
  - [ ] Com a leitura de `app_flags` falhando (erro simulado) → o envio continua habilitado
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Com `orcamento` desligado em produção, `/orcamento` mostra o aviso e não envia; religado, volta em até 1 min
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E149)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; as funções seguem recusando com a mensagem do banco.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E150 · Copiar as datas comemorativas dos produtos para o eixo de faceta e aplicar em produção

- **Rastreio:** ARQ-03
- **Onda / ordem:** Onda 7 · depois da preparação (E001 a E005) · paralelizável com E144, E145, E146, E147, E148, E149
- **Objetivo de negócio:** Produto marcado em um calendário passa a aparecer também no outro, sem perder nenhuma marcação já feita.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D20 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Dois modelos guardam a mesma ideia: product_commemorative_dates (lida em product-form.tsx:207 e gravada em :475-487) e product_facets do eixo `data`. A migration 20261208180000 (linhas 22-24) registra que as 12 datas usam os mesmos slugs dos 12 termos de `data`: dá para casar por slug. Nenhum workflow aplica migration: depois do merge ela é aplicada à mão no banco styrwgbaiexckidrmnha e provada pelo objeto (AGENTS.md, "Mergear a PR não aplica a migration no banco"). Migration de dado marcada como aplicada não prova que rodou (AGENTS.md:226): a prova é a contagem.
- **Escopo, fazer:**
  1. Criar migration idempotente: para cada par de product_commemorative_dates, inserir em product_facets o termo do eixo `data` de mesmo slug, se ainda não existir.
  2. Não apagar nem alterar product_commemorative_dates: o site que está no ar ainda lê e grava nela.
  3. Teste no banco local: depois da migration, 0 pares sem correspondente em product_facets; rodar duas vezes não duplica.
  4. Escrever o SQL de volta em scripts/sql/ (apaga só os vínculos criados pela migration) e deixar a PR aberta para o dono.
  5. Com o sim do dono, medir antes: pares em product_commemorative_dates e vínculos de product_facets no eixo `data`.
  6. Aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f` pelo pooler, como manda o AGENTS.md, e medir depois.
  7. Registrar antes e depois em docs/ROADMAP.md.
  8. Reaplicar o mesmo arquivo logo após a etapa E151 ir ao ar, para levar vínculos criados no intervalo.
- **Escopo, NÃO fazer:** Não dropar tabela, não mexer em policy e não tocar em rota ou formulário nesta PR; não aplicar sem o sim do dono; não usar `supabase db push`; não apagar dado das tabelas antigas.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_datas_comemorativas_para_facetas.sql (novo)`; `scripts/sql/datas-para-facetas/volta.sql (novo)`; `supabase/migrations/20261208180000_backfill_facetas_evento_publico_data_kits.sql`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Banco local: pares de product_commemorative_dates sem vínculo equivalente em product_facets → 0
  - [ ] Aplicar a migration duas vezes no banco local → mesma contagem de product_facets nas duas
  - [ ] Banco local: datas comemorativas sem termo de mesmo slug no eixo `data` → 0 (consulta anexada à PR)
  - [ ] Produção: pares de product_commemorative_dates sem vínculo equivalente em product_facets → 0
  - [ ] Produção: total de vínculos do eixo `data` depois = antes + pares que faltavam (números no ROADMAP)
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Consulta em produção: 0 pares de product_commemorative_dates sem correspondente em product_facets
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E150)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar scripts/sql/datas-para-facetas/volta.sql.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
