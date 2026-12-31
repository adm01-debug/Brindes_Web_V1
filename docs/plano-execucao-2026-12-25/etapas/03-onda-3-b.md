# Onda 3: Avisos, rotinas e alarmes que deveriam rodar (parte 2 de 3): E061 a E066

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E061 · Fazer o vigia mandar batimento e estado a um monitor externo e provar que a parada avisa

- **Rastreio:** OBS-05, LOG-01
- **Onda / ordem:** Onda 3 · depois de E056 · paralelizável com E057, E062, E064, E065, E066, E067
- **Objetivo de negócio:** Se o agendador do banco parar, ou o vigia achar rotina com problema, o aviso chega ao dono fora do painel.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D10 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** O vigia roda no mesmo `pg_cron` que vigia (`supabase/migrations/20260802115553_7168eb89-f323-4c65-98e4-dddef12e4b70.sql:189`) e só grava em `notifications` de admin (`:160-169`). Se o agendador parar, o alarme para junto, e nenhum aviso sai do sistema. A PR desta etapa traz a migration; o endereço de check-in fica só no Vault do Supabase. O aceite da auditoria para OBS-05 é: parar o `pg_cron` gera aviso. Migration é aplicada à mão no banco `styrwgbaiexckidrmnha` e provada pelo objeto (`AGENTS.md:255-279`).
- **Escopo, fazer:**
  1. Criar no Sentry um monitor do tipo batimento com janela de 15 min e guardar o endereço de check-in no Vault (⚠ confirmar o formato na documentação do Sentry)
  2. Migration: ao fim de `cron_watchdog`, chamar `net.http_post` no check-in, com estado `ok` sem problemas e `error` quando `cron_problems()` devolver linha
  3. Sem o segredo no Vault a função segue sem chamar e sem falhar; SQL de volta no cabeçalho; abrir a PR e deixá-la aberta para o dono
  4. Com o sim do dono, gravar o segredo no Vault, mergear e aplicar a migration à mão no banco de produção
  5. Conferir no Sentry o primeiro check-in do vigia
  6. Em horário combinado com o dono, pausar o job `cron-watchdog` por 2 janelas, confirmar o aviso e religar; registrar os horários na PR
- **Escopo, NÃO fazer:** Não escrever o endereço de check-in em migration ou documento; não deixar o vigia lançar exceção; não deixar o `cron-watchdog` pausado depois do teste; não colar o endereço de check-in na PR.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_vigia_batimento_externo.sql (novo)`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Ensaio com segredo de teste: `SELECT public.cron_watchdog();` enfileira 1 chamada HTTP no `pg_net`
  - [ ] Ensaio sem o segredo: a função retorna sem erro e sem chamada HTTP
  - [ ] `rg -n -i "https://" <arquivo novo da migration>` → nenhum endereço literal de check-in
  - [ ] Monitor de batimento no Sentry mostra check-in com menos de 15 min
  - [ ] Pausa de 2 janelas do `cron-watchdog` gerou aviso ao dono (horários registrados na PR)
  - [ ] `SELECT active FROM cron.job WHERE jobname = 'cron-watchdog'` → `true` ao fim do teste
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: O Sentry registra um check-in do vigia a cada 15 minutos
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E061)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Apagar o segredo do Vault (a função deixa de chamar) e reaplicar a função anterior.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E062 · Aplicar em produção a migration que religa os 5 jobs de limpeza de arquivo, se a prova pedir

- **Rastreio:** RM-10-JOBS-ARQUIVO
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E059, E060, E061, E063, E064, E065
- **Objetivo de negócio:** Trocar capa de kit ou apagar anexo volta a remover o arquivo antigo do Storage.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Só executar se a etapa de prova achar job de arquivo inativo. A migration 20261227200000 pode rodar mais de uma vez (só ativa job inativo, linhas 31-42) e não toca os 4 expurgos de histórico. Medição de 27/12: 16 objetos e 0 órfão (docs/ROADMAP.md:1338-1349), então religar não apaga nada hoje.
- **Escopo, fazer:**
  1. Repetir em leitura a contagem de órfãos por bucket com a condição de cada ramo de storage_purge_orphans; parar se algum bucket tiver órfão inesperado.
  2. Com o sim do dono, aplicar por psql pelo pooler com ON_ERROR_STOP=1, fora dos minutos :00, :15, :30 e :45.
  3. Provar pelo objeto (cron.job.active) e conferir a rodada seguinte do storage-cleanup-worker em cron.job_run_details.
- **Escopo, NÃO fazer:** Não usar a regra de um bucket em outro (lição de docs/ROADMAP.md:1365-1387); não religar expurgo de histórico.
- **Arquivos/objetos esperados:** `supabase/migrations/20261227200000_religa_limpeza_de_arquivo.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] SELECT count(*) FROM cron.job WHERE active AND jobname LIKE 'storage-%' → 5
  - [ ] SELECT count(*) FROM storage.objects → igual à contagem feita antes de aplicar
  - [ ] cron.job_run_details: storage-cleanup-worker com execução succeeded nos 10 min seguintes
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: /kits mostra as 4 capas e a home as imagens dos 12 produtos depois da primeira rodada dos jobs
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E062)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** cron.alter_job(jobid, active := false) nos 5 jobs (cabeçalho da 20261226210000).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E063 · Gerar aviso ao vendedor quando o admin aprova, rejeita ou suspende, e aplicar em produção

- **Rastreio:** NEG-10
- **Onda / ordem:** Onda 3 · depois da preparação (E001 a E005) · paralelizável com E062, E064, E065, E066, E067, E068
- **Objetivo de negócio:** O vendedor fica sabendo quando entrou no ar, quando saiu e por quê.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O admin muda `companies.status` e `products.moderation_status` por UPDATE direto (painel.admin.empresas.tsx:115 e painel.admin.produtos.tsx:197, em src/routes/_authenticated). Nenhuma trigger grava em `notifications` nessas mudanças; os avisos de hoje são de lead, pergunta e avaliação (migration 20260723131309). A migration desta etapa só acrescenta triggers em `companies` e `products`; o site publicado já mostra `notifications` na campainha (src/hooks/use-notifications.ts), então não precisa de tela nova.
- **Escopo, fazer:**
  1. Criar triggers AFTER UPDATE que gravam aviso ao dono quando o status de empresa ou produto muda para aprovado, rejeitado ou suspenso, com o motivo quando houver.
  2. Usar o `kind` `system`, que o site publicado já conhece (src/hooks/use-notifications.ts:14), com link para /painel/perfil ou para a edição do produto.
  3. Teste no banco local: cada transição gera 1 aviso; salvar sem mudar status gera 0.
  4. PR aberta para o dono, com o SQL de volta no corpo.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  6. Provar listando as triggers novas em `pg_trigger` das duas tabelas.
  7. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não mudar as guardas de status; não gerar aviso retroativo para aprovações antigas; não mudar status de ninguém para testar.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_aviso_de_moderacao.sql (novo)`; `src/lib/rls-contract.test.ts`; `src/lib/schema-guards.test.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: admin aprova empresa → 1 linha nova em `notifications` do dono
  - [ ] Teste: UPDATE sem mudança de status → 0 linhas novas em `notifications`
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa
  - [ ] `SELECT tgname FROM pg_trigger WHERE tgrelid='public.companies'::regclass AND NOT tgisinternal` lista a trigger nova
  - [ ] A mesma consulta em `public.products` lista a trigger nova
  - [ ] Função das triggers existe em `pg_proc` com `proconfig` contendo `search_path=public`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Na próxima moderação real em produção, o dono da empresa recebe 1 aviso com o resultado.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E063)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** DROP das duas triggers e da função (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E064 · Verificar se apagar por SQL em storage.objects deixa o arquivo físico guardado no bucket

- **Rastreio:** DAD-10
- **Onda / ordem:** Onda 3 · depois da preparação (E001 a E005) · paralelizável com E060, E061, E062, E063, E066, E067
- **Objetivo de negócio:** Saber se arquivo 'apagado' do site, inclusive anexo de conversa, continua guardado sem ninguém ver.
- **Tipo:** verificação · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Toda limpeza apaga por SQL em `storage.objects` (11 DELETE em `supabase/migrations/20261218120000_*.sql`, 4 em `20261225160000_*.sql`). A auditoria cita a documentação da Supabase: isso não remove o arquivo do bucket (`docs/AUDITORIA-2026-12.md:384`). Medição de 27/12: 16 objetos, 0 órfãos lógicos (`docs/ROADMAP.md:1339-1344`).
- **Escopo, fazer:**
  1. No painel da Supabase (uso de Storage), anotar o tamanho ocupado e comparar com `select bucket_id, sum((metadata->>'size')::bigint) from storage.objects group by 1`.
  2. No banco local (`supabase start`), enviar um arquivo, apagar a linha por SQL com a GUC `storage.allow_delete_query` e conferir se o arquivo físico some do volume.
  3. Registrar em nota datada na dimensão 6 de `docs/AUDITORIA-2026-12.md`. Fluxo: se sobra arquivo físico, seguir para E065; se não, fechar DAD-10.
- **Escopo, NÃO fazer:** Não apagar nada em produção nesta etapa.
- **Arquivos/objetos esperados:** `docs/AUDITORIA-2026-12.md`; `supabase/migrations/20261218120000_limpeza_storage_volta_a_apagar.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] A nota traz, por bucket, o tamanho do painel e a soma de `metadata->>'size'`, com data
  - [ ] A nota termina com 'DAD-10: confirmado' ou 'DAD-10: não confirmado' e indica a etapa seguinte
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E064)`, ou o que falta
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter a nota no documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E065 · Apagar arquivo pela Storage API em rota agendada e aplicar a limpeza em produção

- **Rastreio:** DAD-10
- **Onda / ordem:** Onda 3 · depois de E064, E006 · paralelizável com E061, E062, E063, E066, E067, E068
- **Objetivo de negócio:** Arquivo removido do site sai de fato do armazenamento, inclusive anexo de conversa.
- **Tipo:** servidor · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Só o navegador apaga pela Storage API (`portal.ts:105`). As rotinas agendadas chamam `storage_cleanup_worker` e `storage_purge_orphans`, que fazem DELETE por SQL (`supabase/migrations/20261218120000_*.sql:224-289`). Já existe o padrão de rota com segredo chamada por pg_cron e pg_net (`src/routes/api/public/hooks/embeddings.ts:16-20`). A rota precisa estar publicada antes de o job chamá-la, e o segredo tem de existir nos dois lados: variável na Vercel e Vault do banco (mesmo desenho de `EMBEDDINGS_HOOK_SECRET`, `hooks/embeddings.ts:16-20`). Os 5 jobs de arquivo foram religados em 27/12 (`supabase/migrations/20261227200000_*.sql:34`).
- **Escopo, fazer:**
  1. Criar `src/routes/api/public/hooks/storage-cleanup.ts`: exige segredo em cabeçalho, lê `storage_cleanup_queue` e remove cada item com `storage.from(bucket).remove()`.
  2. Antes de remover, a rota confere que o caminho não é mais referenciado pela tabela do bucket (mesma regra de `storage_purge_orphans`).
  3. Migration: gatilhos e varredura passam a só enfileirar; job do pg_cron chama a rota por pg_net com segredo lido do Vault; sem segredo, o job pula e avisa.
  4. Documentar em `docs/OPERACAO.md` a variável nova e a entrada do Vault; SQL de volta religando o worker atual.
  5. O dono cria o segredo na Vercel e no Vault (o executor não vê nem escreve o valor).
  6. Com a rota no ar e o sim do dono, aplicar a migration com `psql -v ON_ERROR_STOP=1 -f` fora dos minutos :00, :15, :30 e :45; registrar a versão.
  7. Esperar duas janelas do job e rodar as consultas da checklist; conferir que `security_events` com `cron_%` não cresceu.
- **Escopo, NÃO fazer:** Não escrever valor de segredo em arquivo; não religar expurgo de histórico (leads, auditoria, visitas); não aplicar com a rota fora do ar; não gravar o segredo em migration, PR ou documento.
- **Arquivos/objetos esperados:** `src/routes/api/public/hooks/storage-cleanup.ts (novo)`; `supabase/migrations/<timestamp>_limpeza_pela_storage_api.sql (novo)`; `scripts/sql/volta/<timestamp>_limpeza_pela_storage_api.sql (novo)`; `src/routes/api/public/hooks/embeddings.ts`; `supabase/migrations/20261218120000_limpeza_storage_volta_a_apagar.sql`; `supabase/migrations/20261211090000_agenda_reindex_embeddings.sql`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste da rota: sem cabeçalho de segredo → 401; sem a variável configurada → 503
  - [ ] No banco local, item enfileirado de arquivo sem referência → some do bucket e da fila depois de uma chamada da rota
  - [ ] `rg -c "DELETE FROM storage.objects" supabase/migrations/<timestamp>_limpeza_pela_storage_api.sql` → 0
  - [ ] `select jobname, active from cron.job where jobname like 'storage-%'` → o job novo ativo e o worker por SQL inativo
  - [ ] POST na rota em produção sem segredo → 401
  - [ ] `select count(*) from public.storage_cleanup_queue where attempts >= 3` → 0 depois de duas janelas do job
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Trocar a capa de um kit de teste remove o arquivo antigo do bucket em até uma janela do job.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E065)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Aplicar o SQL de volta da PR, que religa o worker por SQL.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E066 · Registrar o bloqueio de spam de pedidos mesmo com o envio recusado e aplicar em produção

- **Rastreio:** DAD-15
- **Onda / ordem:** Onda 3 · depois de E009 · paralelizável com E062, E063, E064, E065, E067, E068
- **Objetivo de negócio:** O painel de segurança passa a mostrar que houve tentativa de encher a caixa de pedidos de uma empresa.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `leads_rate_limit` insere `lead_rate_limit_*` em security_events e em seguida lança exceção na mesma transação, que desfaz o registro (`supabase/migrations/20260716194104_*.sql:121-127`, :138-144). A auditoria reproduziu: 0 eventos (`docs/AUDITORIA-2026-12.md:389`) e pede registrar o bloqueio fora da transação que falha (:441). A função é gatilho de INSERT em leads, a tabela dos três caminhos públicos de pedido; a migration não muda quem é bloqueado, só onde o bloqueio fica registrado. Regra do repositório ao criar job: evitar os minutos :00, :15, :30 e :45 e esperar a janela seguinte do vigia antes de concluir (`AGENTS.md`, seção do cron).
- **Escopo, fazer:**
  1. Migration nova: no bloqueio, incrementar uma sequence dedicada (`nextval` não é desfeito pelo rollback; ⚠ confirmar no ensaio) e remover o INSERT que é desfeito.
  2. Rotina agendada que compara a sequence com o último valor visto e grava em security_events um evento `lead_rate_limit` com a quantidade nova.
  3. Partir da função já alterada em E009; manter a exceção, a mensagem e o código 22023 que a tela trata (`src/lib/pg-errors.ts:15-17`).
  4. Ensaio em `scripts/sql/ensaio-bloqueio-de-spam/` (molde de `scripts/sql/ensaio-salvar-produto/`): 6 envios iguais → o 6º falha e, após a rotina, existe 1 evento.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  6. Rodar as consultas da checklist; em transação revertida, enviar um lead como `anon` e conferir que passa.
  7. Esperar a janela seguinte do vigia e conferir que `security_events` com `cron_%` não cresceu.
- **Escopo, NÃO fazer:** Não trocar a exceção por descarte silencioso (o visitante veria 'enviado' sem ter enviado); não aplicar sem o sim do dono; não gerar spam de verdade em produção para testar.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_registro_de_bloqueio_de_spam.sql (novo)`; `scripts/sql/ensaio-bloqueio-de-spam/ (novo)`; `supabase/migrations/20260716194104_74d8e5cc-846d-424d-b27c-56716d7dca00.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No banco local, depois de 6 envios e da rotina: `select count(*) from security_events where event_type like 'lead_rate_limit%'` → 1
  - [ ] No banco local, o 6º envio devolve erro 22023 com o texto 'Limite de envios atingido'
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] `select pg_get_functiondef('public.leads_rate_limit'::regproc)` → contém `nextval` e não contém INSERT em security_events
  - [ ] `select count(*) from cron.job where jobname = '<nome da rotina na PR>' and active` → 1
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, INSERT em leads como `anon` passa; em 24 h não surge evento `cron_%` novo causado pela rotina.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E066)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar o SQL de volta da PR (função antiga e rotina desagendada).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
