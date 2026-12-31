# Onda 3: Avisos, rotinas e alarmes que deveriam rodar (parte 1 de 3): E055 a E060

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E055 · Fazer o /health dizer a verdade: HEAD igual ao GET, causa registrada, gravação e commit no ar

- **Rastreio:** LOG-02, CICD-05
- **Onda / ordem:** Onda 3 · depois da preparação (E001 a E005) · paralelizável com E057, E058, E059, E060, E062, E063
- **Objetivo de negócio:** Um monitor ligado ao site passa a acusar banco fora do ar e gravação parada, e dá para saber qual versão está no ar.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/routes/api/public/health.ts:20` responde HEAD 200 fixo, sem consultar nada; `:44` descarta o erro sem log; `:30` usa a chave pública, então passa mesmo sem a chave de serviço, com a gravação de métricas parada. O campo `commit` no mesmo arquivo é etapa de outra área (CICD-05). `src/routes/api/public/health.ts:23-27` devolve `status`, `service` e `time` (mais `db` e `latency_ms`, `:43-49`); não há commit nem versão. O arquivo não muda desde a auditoria. Outra área (LOG-02) mexe no `HEAD` (`:20`) e no `catch` (`:44`) do mesmo arquivo.
- **Escopo, fazer:**
  1. Extrair a checagem do GET para uma função e chamá-la também no HEAD (mesmo status, sem corpo)
  2. No `catch`, registrar a causa (`[health] banco:` e o erro) antes de marcar `db: down`
  3. Devolver `server_writes` como booleano da presença de chave administrativa, pela regra de `src/integrations/supabase/client.server.ts`, sem expor valor
  4. Criar `src/routes/api/public/health.test.ts` cobrindo HEAD e GET com banco fora e com a chave ausente
  5. Acrescentar ao objeto de `:23-27` o campo `commit: process.env.APP_COMMIT ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null`.
  6. Criar teste que chama `GET /api/public/health` no servidor de teste e exige a chave `commit` no JSON (texto ou `null`).
  7. Rodar `src/lib/env-single-source.test.ts`; se ele reprovar a leitura de `process.env` nesse arquivo, ajustar a lista de permitidos com a justificativa.
- **Escopo, NÃO fazer:** Não acrescentar o campo `commit` (CICD-05, outra área) nem devolver nome ou valor de variável. Não alterar o `HEAD` nem o `catch` (LOG-02, outra área); não expor nenhuma outra variável de ambiente.
- **Arquivos/objetos esperados:** `src/routes/api/public/health.ts`; `src/routes/api/public/health.test.ts (novo)`; `src/lib/health-commit.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/routes/api/public/health.test.ts` → HEAD e GET devolvem 503 com o banco simulado fora
  - [ ] `rg -n "HEAD: \(\) => new Response\(null, \{ status: 200" src/routes/api/public/health.ts` → 0 linhas
  - [ ] No teste, GET sem chave administrativa → corpo traz `"server_writes":false`
  - [ ] `npx vitest run src/lib/health-commit.test.ts` com o servidor na 8080 → passa
  - [ ] `curl -s localhost:8080/api/public/health | grep -c '"commit"'` → 1
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `curl -sI` e `curl -s` em `/api/public/health` devolvem o mesmo status; o GET traz `server_writes`
  - [ ] Em produção: `GET /api/public/health` em produção devolve `commit` igual ao SHA da última publicação `READY`
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E055)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter a PR; o endpoint volta ao comportamento anterior / Reverter o commit; o campo some e nada depende dele ainda.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E056 · Cadastrar monitor externo de 5 minutos no /health com aviso ao dono

- **Rastreio:** LOG-01
- **Onda / ordem:** Onda 3 · depois de E055 · paralelizável com E057, E058, E059, E060, E062, E063
- **Objetivo de negócio:** O dono recebe aviso em até 10 minutos quando o site ou o banco caem, sem depender de cliente avisar.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D10 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Nenhum alerta sai do sistema: `cron_watchdog` só grava em `notifications` de admin (`supabase/migrations/20260802115553_7168eb89-f323-4c65-98e4-dddef12e4b70.sql:160-169`) e não há monitor externo. A pausa de 28/12 foi achada por agente, não por alerta (`docs/ROADMAP.md:1478`). A auditoria diz que o Sentry da empresa já oferece o monitor.
- **Escopo, fazer:**
  1. Criar no Sentry da empresa um monitor de 5 min em GET `https://brindes-web-v1.vercel.app/api/public/health`, falhando em status diferente de 200
  2. Configurar o aviso do monitor para o canal que o dono escolher
  3. Registrar em `docs/OPERACAO.md` onde fica o monitor, o intervalo e quem recebe (por papel, sem e-mail, telefone ou token)
- **Escopo, NÃO fazer:** Não publicar e-mail, telefone ou token no repositório; não contratar plano sem a decisão do dono.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Monitor listado no Sentry com intervalo de 5 min e alvo `/api/public/health` (id ou print na PR)
  - [ ] Falha provocada (site em 503 ou alvo temporário inválido) gera aviso ao dono em até 10 min, com os horários na PR
  - [ ] `rg -n -i "monitor de disponibilidade" docs/OPERACAO.md` → 1 seção com intervalo e destinatário por papel
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: O monitor mostra a última checagem de `/api/public/health` com menos de 10 minutos
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E056)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Desativar o monitor no Sentry e reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E057 · Enviar erro do navegador a um coletor que a equipe vê, mantendo reportLovableError

- **Rastreio:** LOG-03, QUAL-06
- **Onda / ordem:** Onda 3 · depois da preparação (E001 a E005) · paralelizável com E055, E056, E058, E059, E060, E061
- **Objetivo de negócio:** Erro na tela do comprador, como item do orçamento que não sincroniza, passa a chegar a quem pode corrigir.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D10 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `reportLovableError` só entrega ao editor Lovable; fora dele faz `console.error` no navegador do visitante (`src/lib/lovable-error-reporting.ts:26-28`, PR #152). Os 6 pontos do carrinho (`src/hooks/use-quote-cart.ts:181-342`) e o boundary (`src/components/route-error.tsx:27`) usam só esse caminho.
- **Escopo, fazer:**
  1. Criar o projeto no Sentry e guardar o DSN (identificador público, não é segredo) em variável `VITE_` na Vercel
  2. Trocar o destino de `reportLovableError` pelo SDK do coletor, mantendo a assinatura; enviar rota e versão, sem corpo de formulário nem e-mail
  3. Incluir o host de ingestão em `CONNECT_SRC` (`src/lib/security-headers.ts:5-6`) e ajustar `src/lib/csp-policy.test.ts`
  4. Atualizar `src/lib/erro-reportado-contract.test.ts` para exigir o envio ao coletor
- **Escopo, NÃO fazer:** Não ligar gravação de sessão nem tracing; não enviar dado pessoal; não mexer nos 6 pontos do carrinho.
- **Arquivos/objetos esperados:** `src/lib/lovable-error-reporting.ts`; `src/lib/security-headers.ts`; `src/lib/csp-policy.test.ts`; `src/lib/erro-reportado-contract.test.ts`; `package.json`; `package-lock.json`; `bun.lock ⚠ confirmar (CICD-06)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/erro-reportado-contract.test.ts src/lib/csp-policy.test.ts` → passam com o coletor exigido
  - [ ] `npm run build` → conclui sem erro com a dependência nova
  - [ ] Erro proposital no carrinho, em prévia, aparece no coletor com rota e versão (link do evento na PR)
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Evento de teste disparado no site de produção aparece no projeto do coletor com rota e versão
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E057)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; a função volta a escrever só no console.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E058 · Fazer o vigia achar a última execução de job diário, semanal e mensal e aplicar em produção

- **Rastreio:** OBS-04
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E055, E056, E057, E062, E064, E065
- **Objetivo de negócio:** O alarme de rotina parada deixa de dar aviso falso e de esconder falha de rotina diária, e o dono volta a confiar nele.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `cron_problems` só enxerga as `25 * count(*)` linhas mais recentes de `cron.job_run_details` (`20261227240000_…:63-68`); job fora do recorte vira `never_ran` (`:104,124-125`) e `failed` antigo some. O histórico é apagado com 30 dias (`20261227230000_…:39`) e a tolerância mensal é de 32 (`20260802115553_…:37`). A PR desta etapa traz a migration e o ensaio. Migration é aplicada à mão no banco `styrwgbaiexckidrmnha` depois do merge (`AGENTS.md:255-279`). O `AGENTS.md:300-306` manda evitar os minutos :00, :15, :30 e :45 ao trocar `cron_problems`, para o vigia não avaliar estado transitório.
- **Escopo, fazer:**
  1. Migration nova: buscar a última execução dos jobs com tolerância de 4 h ou mais fora do recorte recente, em uma varredura filtrada por `jobid`
  2. Guardar 45 dias de histórico para job não frequente em `cron_history_purge` e retirar de `em_curso` a condição morta `status = 'scheduled'` (`AGENTS.md:281-298`)
  3. Ensaiar em Postgres descartável com a distribuição de produção (job de 1 min com mais da metade das linhas), lição de `docs/ROADMAP.md:1446-1476`
  4. Cabeçalho com tempos medidos e SQL de volta (a função da `20261227240000`); abrir a PR e deixá-la aberta para o dono
  5. Com o sim do dono, mergear e aplicar a migration à mão, fora dos minutos :00, :15, :30 e :45
  6. Provar pelo objeto: `pg_get_functiondef` de `cron_problems` e de `cron_history_purge` contém o trecho novo
  7. Esperar a rodada seguinte do vigia e conferir que `security_events` com `event_type LIKE 'cron_%'` não cresceu por alarme falso
- **Escopo, NÃO fazer:** Não criar índice em `cron.*` (sem permissão); não usar `status` para detectar run em curso; não apagar eventos falsos antigos como limpeza; não aplicar sem o sim do dono.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_cron_problems_ultima_execucao_fora_do_recorte.sql (novo)`; `scripts/sql/ensaio-cron-problems/ (novo)`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Ensaio: job diário com execução de 20 h atrás e 500 linhas mais novas de outros jobs → `cron_problems()` não devolve `never_ran` para ele
  - [ ] Ensaio: job diário cuja última execução `failed` foi há 10 h → `cron_problems()` devolve `failed`
  - [ ] Ensaio: após `cron_history_purge(30)`, job mensal com execução de 31 dias atrás não vira `never_ran`
  - [ ] `SELECT * FROM public.cron_problems();` → nenhum `never_ran` para job que tem linha em `cron.job_run_details`
  - [ ] `SELECT pg_get_functiondef('public.cron_problems'::regproc)` → contém o trecho novo da migration
  - [ ] Uma rodada depois: `SELECT count(*) FROM security_events WHERE event_type = 'cron_never_ran' AND created_at > <hora da aplicação>` → 0
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `SELECT * FROM public.cron_problems();` não lista job diário que rodou nas últimas 26 horas
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E058)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a função da migration 20261227240000 (SQL de volta do cabeçalho).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E059 · Fazer o vigia conferir a resposta dos disparos HTTP, o Vault e a fila, e aplicar em produção

- **Rastreio:** OBS-01, OBS-06
- **Onda / ordem:** Onda 3 · depois de E058 · paralelizável com E055, E056, E057, E062, E064, E065
- **Objetivo de negócio:** Rotina que dispara e recebe erro, ou que fica parada por falta de segredo, passa a aparecer como problema em vez de verde.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `cron_ping_indexnow` e `cron_reindex_embeddings` disparam HTTP assíncrono e devolvem o id (`20261209140000_…:33-40`, `20261211090000_…:43-52`); nada lê `net._http_response`. Sem segredo no Vault o reindex dá WARNING e retorna NULL (`:32-35`). O worker de storage captura tudo com `WHEN OTHERS` (`20261218120000_…:264`). A PR desta etapa traz a migration, o ensaio e o SQL de volta. O repositório relata que a limpeza de storage ficou parada de 16/08 a 18/12 sem alarme (`docs/ROADMAP.md:1199-1208`). Migration é aplicada à mão e provada pelo objeto (`AGENTS.md:255-279`).
- **Escopo, fazer:**
  1. Criar a tabela `cron_http_dispatch` (job, request_id, hora) e gravar nela o id de cada disparo das duas funções de cron que chamam HTTP
  2. Em `cron_problems`, somar: resposta diferente de 200 em `net._http_response`, segredo ausente no Vault e item da fila de storage com mais de 24 h
  3. Somar também rajada de `csp_violation` e de evento de abuso acima de um teto por hora, para o vigia notificar (parte de OBS-06)
  4. Tabela nova com RLS e sem acesso de `anon` e `authenticated`; guardas `to_regclass` para o banco do CI; SQL de volta; PR aberta para o dono
  5. Com o sim do dono, mergear e aplicar a migration à mão, fora dos minutos :00, :15, :30 e :45
  6. Registrar a versão em `supabase_migrations.schema_migrations` e provar pelos objetos do checklist
  7. Depois da execução diária de `indexnow-daily` (04:20 UTC), conferir o disparo gravado e o que o vigia mostra
- **Escopo, NÃO fazer:** Não mudar o agendamento dos jobs nem o corpo do worker de storage; não aplicar sem o sim do dono; não silenciar problema verdadeiro que aparecer (ex.: site em 503).
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_vigia_confere_resultado.sql (novo)`; `scripts/sql/ensaio-vigia-resultado/ (novo)`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Ensaio: resposta com `status_code = 401` ligada a um disparo → `cron_problems()` devolve `http_failed` para o job
  - [ ] Ensaio: sem o segredo no Vault → `cron_problems()` devolve problema para `embeddings-reindex-daily`
  - [ ] Ensaio: item em `storage_cleanup_queue` com `created_at` de 25 h atrás → `cron_problems()` devolve problema de fila parada
  - [ ] `SELECT to_regclass('public.cron_http_dispatch')` → não nulo
  - [ ] Após a execução diária de `indexnow-daily`: `SELECT count(*) FROM public.cron_http_dispatch` → 1 ou mais
  - [ ] `SELECT * FROM public.cron_problems();` → mostra `http_failed` se a resposta do disparo não foi 200; nenhuma linha HTTP se foi 200
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Disparo diário de IndexNow fica gravado e resposta diferente de 200 aparece como problema no painel admin
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E059)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar o SQL de volta do cabeçalho: funções anteriores e DROP da tabela nova.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E060 · Fazer o indicador de arquivos travados contar as desistências reais e aplicar em produção

- **Rastreio:** OBS-03
- **Onda / ordem:** Onda 3 · depois da preparação (E001 a E005) · paralelizável com E055, E056, E057, E062, E064, E065
- **Objetivo de negócio:** A tela do administrador passa a mostrar quando o sistema desistiu de apagar um arquivo, em vez de mostrar sempre zero.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `admin_storage_cleanup_queue_stats` conta `attempts >= 10` na fila (`supabase/migrations/20261210110000_admin_observa_filas_internas.sql:36-40`), mas o worker apaga essas linhas na mesma execução e grava `storage_cleanup_gave_up` no `audit_log` (`20261218120000_…:276-283`). O painel lê `stuck` (`painel.admin.observabilidade.tsx:801-803`). A PR desta etapa traz a migration e o rótulo novo. A função mantém a assinatura, então o site que já está no ar continua funcionando antes e depois. Migration é aplicada à mão no banco `styrwgbaiexckidrmnha` e provada pelo objeto (`AGENTS.md:255-279`).
- **Escopo, fazer:**
  1. Migration que recria `admin_storage_cleanup_queue_stats`, mesma assinatura, com `stuck` = linhas `storage_cleanup_gave_up` do `audit_log` em 30 dias
  2. Trocar o rótulo `Travados (10+ tentativas)` por `Desistências (30 dias)` em `painel.admin.observabilidade.tsx:801`
  3. Guarda em `src/lib/schema-guards.test.ts`, SQL de volta no cabeçalho; abrir a PR e deixá-la aberta para o dono
  4. Com o sim do dono, mergear e aplicar a migration à mão no banco de produção
  5. Registrar a versão em `supabase_migrations.schema_migrations`
  6. Abrir `/painel/admin/observabilidade` como admin e comparar o cartão com a consulta do checklist
- **Escopo, NÃO fazer:** Não mudar a assinatura da função (o site no ar a chama) nem o worker; não aplicar sem o sim do dono; não apagar linhas de `audit_log`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_travados_conta_desistencias.sql (novo)`; `src/routes/_authenticated/painel.admin.observabilidade.tsx`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Ensaio no banco do CI: item com 10 tentativas → após `storage_cleanup_worker()`, `stuck` = 1 (antes da migration era 0)
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa com a guarda nova
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] `SELECT pg_get_functiondef('public.admin_storage_cleanup_queue_stats'::regproc)` → contém `storage_cleanup_gave_up`
  - [ ] Número do cartão = `SELECT count(*) FROM audit_log WHERE action = 'storage_cleanup_gave_up' AND created_at > now() - interval '30 days'`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Cartão de storage do painel admin mostra a contagem de desistências dos últimos 30 dias
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E060)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a função da migration 20261210110000 (SQL de volta do cabeçalho).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
