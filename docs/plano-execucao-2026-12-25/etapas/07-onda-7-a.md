# Onda 7: Funcionalidades não iniciadas que dependem do dono (parte 1 de 3): E138 a E144

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E138 · Fazer o banco cumprir os prazos de retenção decididos e religar as rotinas em produção

- **Rastreio:** NEG-14
- **Onda / ordem:** Onda 7 · depois de E003, E101 · paralelizável com E142, E143, E144, E145, E146, E147
- **Objetivo de negócio:** A promessa de prazo feita ao titular do dado passa a ser cumprida de verdade.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D06 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Só para as opções (B) ou (C) da decisão. Hoje o expurgo de lead está pausado (20261226210000:23-38); quando roda, apaga o lead aos 730 dias, mas o nome do cliente fica no corpo do aviso gravado por `notify_new_lead` (20260723131309:38-58). Conversas, perguntas e carrinhos não têm prazo. Apagar ou anonimizar dado não tem volta. A pausa de 26/12 foi ordem do dono (cabeçalho de 20261226210000: 'religar só com ordem do dono'), e AGENTS.md manda aplicar migration à mão e provar pelo objeto. Esta etapa só roda com a decisão respondida e backup provado.
- **Escopo, fazer:**
  1. Escrever a rotina por dado (apagar ou anonimizar, conforme a decisão) para pedidos, avisos de pedido, conversas, perguntas e carrinhos.
  2. Tratar o nome do cliente gravado em `notifications.body` no mesmo prazo do pedido.
  3. Teste no banco local com linhas antigas e novas: só as antigas mudam.
  4. PR aberta para o dono, com SQL de volta e a contagem, só leitura, do que seria afetado em produção.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  6. Religar ou agendar as rotinas do prazo com `cron.alter_job` ou `cron.schedule` e provar em `cron.job`.
  7. Atualizar a tabela 'Retenção' de docs/OPERACAO.md e avisar a etapa E012.
- **Escopo, NÃO fazer:** Não tocar em `audit_log` sem a decisão dizer; não rodar sem backup provado; não religar os expurgos que a decisão não citar.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_prazos_de_retencao.sql (novo)`; `src/lib/rls-contract.test.ts`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: pedido mais antigo que o prazo some ou fica sem nome, e-mail e telefone
  - [ ] Teste: o aviso desse pedido não traz mais o nome do cliente
  - [ ] Teste: linha dentro do prazo fica intacta
  - [ ] `SELECT jobname, active FROM cron.job` em produção mostra as rotinas do prazo com `active` = true
  - [ ] Contagem de pedidos mais antigos que o prazo com nome preenchido → 0
  - [ ] `rg -n "Retenção" docs/OPERACAO.md` → tabela com a data nova
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, nenhum pedido mais antigo que o prazo publicado guarda nome, e-mail ou telefone.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E138)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Pausar as rotinas com `cron.alter_job(active := false)`; dado já tratado não volta.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E139 · Criar a fila de e-mails de pedido, pergunta, mensagem e moderação e aplicar em produção

- **Rastreio:** NEG-05, NEG-10
- **Onda / ordem:** Onda 7 · depois da preparação (E001 a E005) · paralelizável com E142, E143, E144, E146, E147, E149
- **Objetivo de negócio:** Cada pedido novo passa a gerar um e-mail a enviar, com registro de entrega ou falha.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D07 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Não há envio de e-mail: busca por resend, sendgrid, nodemailer, smtp e `email_outbox` em src/, supabase/migrations e package.json devolve 0. `notify_new_lead` (supabase/migrations/20260723131309_2161fd28-529f-44a7-a98a-5bd8ee23d3da.sql:38-58) só grava em `notifications`. A auditoria pede fila `email_outbox` gravada por trigger. A migration desta etapa só acrescenta tabela e triggers; nada no site publicado lê `email_outbox`, então é compatível com o que está no ar. Enquanto a rota de envio não existir, a fila só acumula.
- **Escopo, fazer:**
  1. Criar `email_outbox` (destinatário, tipo, dados, tentativas, enviado em, erro), sem acesso para visitante nem usuário comum, e função de leitura só para admin.
  2. Triggers gravam na fila em lead novo, pergunta, mensagem e mudança de moderação.
  3. Teste local: 1 lead → 1 linha na fila com o e-mail do dono; usuário comum não lê a fila.
  4. PR aberta para o dono, com o SQL de volta no corpo.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  6. Provar com `to_regclass`, `pg_trigger` e privilégios da tabela.
  7. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não enviar e-mail de dentro do banco; não guardar o texto inteiro do pedido na fila; não enfileirar e-mails retroativos de pedidos antigos.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_email_outbox.sql (novo)`; `src/lib/rls-contract.test.ts`; `src/integrations/supabase/types.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: INSERT de lead → 1 linha em `email_outbox` com o e-mail do dono da empresa
  - [ ] Teste: usuário logado comum faz SELECT na fila → 0 linhas ou 42501
  - [ ] `rg -c "email_outbox" supabase/migrations/<nova>_email_outbox.sql` → 1 ou mais
  - [ ] `SELECT to_regclass('public.email_outbox')` em produção → não nulo
  - [ ] `SELECT has_table_privilege('authenticated','public.email_outbox','SELECT')` → false
  - [ ] Trigger de fila listada em `pg_trigger` de `public.leads`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, `email_outbox` existe e não é legível por usuário comum.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E139)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** DROP das triggers e da tabela (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E140 · Criar a rota agendada que envia os e-mails da fila e mostrar as falhas no painel do admin

- **Rastreio:** NEG-05, NEG-10
- **Onda / ordem:** Onda 7 · depois de E139 · paralelizável com E141, E142, E143, E144, E145, E146
- **Objetivo de negócio:** O anunciante recebe o pedido por e-mail em poucos minutos, mesmo sem abrir o painel.
- **Tipo:** servidor · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D07 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** O padrão de rota chamada por rotina já existe: src/routes/api/public/hooks/indexnow.ts (segredo lido de variável de ambiente) e `cron_ping_indexnow` (supabase/migrations/20261202140100_schedule_indexnow.sql), que usa pg_net. Falta a rota que lê `email_outbox` e chama o provedor escolhido na decisão. src/routes/_authenticated/painel.admin.observabilidade.tsx já tem cartões de rotinas agendadas (`get_cron_health`, linha 442), eventos de segurança e fila de arquivos. A auditoria pede que a falha de e-mail fique visível no painel.
- **Escopo, fazer:**
  1. Criar src/routes/api/public/hooks/email-outbox.ts: exige segredo, lê pendentes com o cliente de servidor, envia, marca enviado ou soma tentativa com o erro.
  2. Agendar por pg_cron com pg_net a cada poucos minutos, em migration própria na mesma PR, que fica aberta para o dono.
  3. O dono cadastra na Vercel a chave do provedor e o segredo da rota; nenhum segredo entra no código.
  4. Teste da rota com provedor simulado: sucesso, falha com nova tentativa e chamada sem segredo.
  5. Acrescentar cartão 'E-mails de aviso' com pendentes, enviados nas últimas 24 h e falhas com o erro, lendo a função de admin criada com a fila.
  6. Mostrar erro de consulta como erro, não como zero.
  7. Cobrir em teste de contrato.
- **Escopo, NÃO fazer:** Não escrever chave no código nem em documento; não enviar para o comprador, só para o anunciante. Não mostrar o conteúdo do pedido nem dado do comprador nesse cartão.
- **Arquivos/objetos esperados:** `src/routes/api/public/hooks/email-outbox.ts (novo)`; `src/lib/email-outbox-route.test.ts (novo)`; `supabase/migrations/<nova>_agenda_email_outbox.sql (novo)`; `docs/OPERACAO.md`; `src/routes/_authenticated/painel.admin.observabilidade.tsx`; `src/lib/email-painel-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/email-outbox-route.test.ts` → 3 casos passam
  - [ ] Request sem segredo em /api/public/hooks/email-outbox → 401
  - [ ] `rg -n "process.env" src/routes/api/public/hooks/email-outbox.ts` → chave e segredo vêm só de variável de ambiente
  - [ ] `npx vitest run src/lib/email-painel-contract.test.ts` → passa
  - [ ] `rg -n "E-mails de aviso" src/routes/_authenticated/painel.admin.observabilidade.tsx` → 1 cartão
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Lead de teste combinado com o dono chega por e-mail em até 5 minutos e a linha da fila fica marcada como enviada.
  - [ ] Em produção: Em /painel/admin/observabilidade de produção, o cartão mostra a contagem real da fila.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E140)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Desagendar o job (`cron.unschedule`) e reverter o commit; a fila só acumula / Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E141 · Fazer o cadastro de comprador não criar empresa e aplicar em produção

- **Rastreio:** NEG-11, AUTN-04
- **Onda / ordem:** Onda 7 · depois da preparação (E001 a E005) · paralelizável com E140, E144, E145, E146, E147, E148
- **Objetivo de negócio:** Quem só quer comprar deixa de virar empresa pendente e de encher a fila de moderação.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `handle_new_user` (supabase/migrations/20261218040000_fecha_validacoes_server_side.sql:154-225) cria empresa `pending` e papel `company_owner` para toda conta nova. supabase/seed.sql depende desse comportamento. O site publicado manda só `company_name` no cadastro (src/routes/auth.tsx:95). A migration desta etapa mantém o comportamento atual para o cadastro que chega sem o tipo, que é o que o site publicado envia (src/routes/auth.tsx:95); por isso pode ser aplicada antes das telas novas.
- **Escopo, fazer:**
  1. Recriar `handle_new_user`: sem empresa e sem papel de dono só quando o cadastro trouxer o tipo 'comprador'; cadastro sem esse campo segue como hoje.
  2. Criar RPC para o comprador virar vendedor depois (cria a empresa `pending` e o papel, uma vez só).
  3. Teste local: cadastro comprador → 0 linhas em `companies`; cadastro atual → 1 linha.
  4. PR aberta para o dono, com o SQL de volta no corpo.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  6. Provar com `pg_get_functiondef('public.handle_new_user()'::regprocedure)` e a existência da RPC nova.
  7. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não apagar empresas pendentes já criadas; não mudar o cadastro que chega sem o campo; não converter contas existentes em comprador.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_conta_de_comprador.sql (novo)`; `src/lib/rls-contract.test.ts`; `supabase/seed.sql`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: usuário criado com tipo 'comprador' → 0 linhas em `companies` para ele
  - [ ] Teste: usuário criado sem o campo → 1 empresa `pending`
  - [ ] Teste: RPC de virar vendedor cria 1 empresa e não duplica na segunda chamada
  - [ ] `pg_get_functiondef` de `handle_new_user` em produção trata o tipo 'comprador'
  - [ ] RPC de virar vendedor existe em `pg_proc` com EXECUTE só para `authenticated`
  - [ ] `SELECT prosecdef FROM pg_proc WHERE proname='handle_new_user'` em produção → true
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, `handle_new_user` é a versão nova e o cadastro atual do site segue criando empresa.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E141)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar `handle_new_user` de 20261218040000 (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E142 · Fazer o painel abrir para conta sem empresa, com atalho 'Quero vender'

- **Rastreio:** NEG-11, AUTN-04
- **Onda / ordem:** Onda 7 · depois de E141 · paralelizável com E138, E139, E140, E144, E145, E146
- **Objetivo de negócio:** O comprador logado tem um painel próprio, sem menus de vendedor quebrados.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.tsx monta o menu fixo (linhas 36-41: produtos, pedidos, perguntas, perfil da empresa) e usa `useMyCompanyId` (linha 68); 7 arquivos dependem de src/hooks/use-my-company.ts. Hoje toda conta tem empresa; com o comprador, deixa de ter.
- **Escopo, fazer:**
  1. Conta sem empresa vê só o que é de comprador (mensagens, favoritos, orçamento); menus de produtos, pedidos, perguntas e perfil da empresa somem.
  2. Botão 'Quero vender' chama a RPC da migration e leva a /painel/perfil.
  3. Teste: painel com `companyId` nulo não lança erro nem consulta com `undefined`.
- **Escopo, NÃO fazer:** Não mudar o painel de quem já tem empresa; não mexer nas telas de admin.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.tsx`; `src/routes/_authenticated/painel.index.tsx`; `src/hooks/use-my-company.ts`; `src/lib/painel-sem-empresa-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/painel-sem-empresa-contract.test.ts` → passa com `companyId` nulo
  - [ ] `rg -n "Quero vender" src/routes/_authenticated` → ao menos 1
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Conta de teste sem empresa abre /painel em produção sem erro e vê o botão 'Quero vender'.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E142)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E143 · Perguntar no cadastro 'quero comprar' ou 'quero vender' e pedir empresa só de quem vende

- **Rastreio:** NEG-11, AUTN-04
- **Onda / ordem:** Onda 7 · depois de E142 · paralelizável com E139, E140, E144, E145, E146, E147
- **Objetivo de negócio:** O cadastro deixa de exigir nome de empresa de quem só quer pedir orçamento.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/auth.tsx:82-83 exige nome de empresa em todo cadastro e :95 envia só `company_name`. A auditoria pede perguntar 'quero comprar' ou 'quero vender' e criar empresa só no segundo caso; o banco já aceita o tipo 'comprador' depois de E141.
- **Escopo, fazer:**
  1. Acrescentar a escolha no formulário; nome da empresa aparece e é obrigatório só em 'quero vender'.
  2. Enviar o tipo nos dados do cadastro, no formato que a migration lê.
  3. Mensagem pós-cadastro diferente para comprador e para vendedor; cobrir os dois em teste.
- **Escopo, NÃO fazer:** Não mudar login, recuperação de senha nem o botão do Google nesta etapa.
- **Arquivos/objetos esperados:** `src/routes/auth.tsx`; `src/lib/auth-cadastro-contract.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/auth-cadastro-contract.test.ts` → casos comprador e vendedor passam
  - [ ] `rg -n "quero comprar|Quero comprar" src/routes/auth.tsx` → ao menos 1
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Cadastro de teste como comprador em produção não cria linha em `companies` (conferido por leitura).
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E143)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; o banco segue aceitando o cadastro antigo.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E144 · Mapear por tabela o dado pessoal ligado a uma conta e o que exportar, apagar ou preservar

- **Rastreio:** SEG-08
- **Onda / ordem:** Onda 7 · depois da preparação (E001 a E005) · paralelizável com E139, E140, E141, E142, E143, E148
- **Objetivo de negócio:** Definir, antes de programar, o que o titular baixa, o que some e o que fica porque outra empresa já recebeu.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-08: não há tela nem função para exportar dados ou excluir a conta. A ação da auditoria (linhas 1115-1116) exige prazo de arrependimento e preservar o pedido já recebido pela outra parte. src/integrations/supabase/types.ts tem 32 tabelas, várias com user_id, owner_id, buyer_id, sender_id, author_id ou asker_user_id.
- **Escopo, fazer:**
  1. Listar em types.ts e nas migrations cada coluna que liga linha a usuário e cada coluna de nome, e-mail e telefone.
  2. Classificar cada tabela: entra na exportação; apaga; anonimiza; preserva (pedido, conversa e avaliação já recebidos por outra parte).
  3. Incluir os arquivos do Storage (logo, banner, anexos de chat) e a linha em auth.users.
  4. Gravar o mapa em docs/SEGURANCA.md, seção nova 'Direitos do titular', e levar as dúvidas à decisão D18.
- **Escopo, NÃO fazer:** Não alterar o texto de /privacidade nem prazos de retenção (NEG-14, de outra área); não consultar dado real de cliente.
- **Arquivos/objetos esperados:** `docs/SEGURANCA.md`; `src/integrations/supabase/types.ts (só leitura)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Seção 'Direitos do titular' tem 1 linha por tabela de types.ts com coluna de usuário, com destino exportar, apagar, anonimizar ou preservar
  - [ ] O mapa cita auth.users e os buckets company-assets e chat-attachments com destino definido
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E144)`, ou o que falta
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter o commit do documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
