# Preparação: E001 a E005

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E001 · Reconferir a `main`, as PRs abertas, o último CI e as tags antes de começar

- **Rastreio:** OBS-OPS-03, TST-05, DOC-03.02
- **Onda / ordem:** Preparação · primeira etapa · não corre em paralelo
- **Objetivo de negócio:** Ninguém começa a executar em cima de código que já mudou ou de PR aberta nos mesmos arquivos.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Este plano foi conferido contra a `main` em `a1e25b7` (29/12/2026, PR #185); em 31/12 não havia PR aberta. O código muda depressa: 51 commits entraram entre a auditoria (25/12, `62629a9`) e essa conferência. A auditoria registra que os testes de RLS se pulam sozinhos (TST-05) e que os documentos citam contagens de teste antigas (DOC-03.02). `AGENTS.md` cita 47 tags e proíbe hífen na data da tag; a revalidação de 31/12 contou 53 no remoto (51 `arquivo/` e 2 `backup/`), 4 delas com hífen na data (OBS-OPS-03; ⚠ confirmar: o clone de trabalho não traz as tags).
- **Escopo, fazer:**
  1. Anotar o SHA da `main` e listar os commits desde `a1e25b7`: `git log --oneline a1e25b7..origin/main`.
  2. Listar as PRs abertas e os arquivos de cada uma; anotar na seção 9 do plano as que cruzam com arquivos de alguma etapa.
  3. Abrir o último run do workflow `CI` na `main` e anotar a conclusão, o total de testes executados e o total pulado.
  4. Rodar `git ls-remote --tags origin`, contar por prefixo e listar as tags que não casam `^arquivo/[0-9]{8}/`; anotar no plano. A correção do número em `AGENTS.md` fica para E192.
- **Escopo, NÃO fazer:** Não corrigir nada nesta etapa; não fechar nem alterar PR, branch ou tag de ninguém.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] SHA da `main` do dia anotado no cabeçalho do plano, com a lista de commits desde `a1e25b7` (ou "nenhum")
  - [ ] Lista de PRs abertas anotada com os arquivos de cada uma (ou "nenhuma")
  - [ ] Último run de `CI` na `main`: conclusão, testes executados e testes pulados anotados
  - [ ] Contagem de tags por prefixo e lista das que fogem do formato `arquivo/<AAAAMMDD>/` anotadas (ou "nenhuma")
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada a desfazer: só leitura e registro.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E002 · Confirmar os acessos dos agentes e ler nos painéis backup, travas de login e retenção de log

- **Rastreio:** INF-01, OBS-INF-01, AUTN-03, AUTN-04, OBS-AUTN-01, LOG-06
- **Onda / ordem:** Preparação · depois de E001 · não corre em paralelo
- **Objetivo de negócio:** Saber, com data, por onde os agentes leem produção e o que os painéis dizem de backup, login e log.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em 31/12 nenhum conector de banco listava o projeto de produção `styrwgbaiexckidrmnha`, e a auditoria não teve acesso aos painéis da Supabase, da Vercel e do GitHub (seção "O que não deu para auditar"). INF-01: nenhum workflow de backup (ci, deploy-producao e vigia-branches) e nenhum documento cita backup, dump ou PITR. A auditoria não teve acesso ao painel (linha 1413) e o conector não lista o projeto. Há rotinas que apagam dado: 5 de arquivo e 4 de histórico (pausadas). Restrição de rede do banco: não auditada (linha 552). A auditoria não conseguiu ver as travas do painel (linhas 127-130): limite de tentativas, confirmação de e-mail, senha vazada, captcha e prazo da sessão. docs/OPERACAO.md não registra nenhuma. src/routes/privacidade.tsx:123 afirma que há checagem de senha vazada. A auditoria mediu 0 registros em 24 h na Vercel e nenhum envio de log para fora (LOG-06). O repositório não tem `vercel.json` nem log drain. A medição só se repete no painel ou na API da Vercel, projeto `brindes-web-v1`, que hoje está pausado.
- **Escopo, fazer:**
  1. Confirmar que o conector `GITHUB - MCP - FOREVER` lista PRs e cria branch neste repositório, e por qual caminho se lê o banco de produção (conector que liste o projeto, ou o dono rodando as consultas no SQL Editor); registrar no cabeçalho do plano.
  2. Dono ou agente com acesso: ler em Database › Backups o plano, se há backup diário e PITR, os dias de retenção e a data do último backup.
  3. Ver se os 4 buckets (product-images, company-assets, kit-assets, chat-attachments) entram em algum backup. ⚠ confirmar na doc da Supabase
  4. Ler nas configurações do banco se há restrição de IP e anotar o valor.
  5. Gravar tudo em seção nova 'Backup e restauração' de docs/OPERACAO.md. Sem backup diário: seguir para E100.
  6. Ler a configuração de Auth do projeto styrwgbaiexckidrmnha (painel, ou leitura pela API de gestão), sem alterar nada.
  7. Gravar em docs/OPERACAO.md a seção 'Travas de login' com os cinco valores, a origem de cada um e a data da leitura.
  8. Se senha vazada, confirmação de e-mail ou limite estiverem desligados, seguir para E046; se tudo ligado, fechar OBS-AUTN-01.
  9. Consultar, só leitura, os logs de runtime do projeto na Vercel em 1 h, 24 h e 7 dias e anotar o registro mais antigo disponível
  10. Conferir no painel se há log drain configurado e qual retenção o plano atual dá
  11. Registrar a medição em `docs/OPERACAO.md`. Menos de 30 dias: levar a decisão D32 ao dono; 30 dias ou mais: fechar LOG-06
- **Escopo, NÃO fazer:** Não alterar configuração de painel; não registrar valor de chave, token, senha nem URL de conexão.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Caminho de leitura do banco de produção registrado no plano (conector ou SQL Editor pelo dono), com data
  - [ ] rg -n "Backup e restauração" docs/OPERACAO.md → 1 seção com plano, retenção em dias e data da conferência
  - [ ] A seção responde sim ou não para: backup diário do banco, PITR, cópia dos 4 buckets e restrição de IP
  - [ ] `rg -n "Travas de login" docs/OPERACAO.md` → 1 seção
  - [ ] A seção lista os 5 itens (tentativas, confirmação de e-mail, senha vazada, captcha, prazo da sessão), cada um com valor e data
  - [ ] `git diff --stat` da PR → só docs/OPERACAO.md
  - [ ] A PR registra a data do log mais antigo encontrado e a retenção do plano, com a origem (painel ou API)
  - [ ] `rg -n -i "retenção de log" docs/OPERACAO.md` → 1 seção com a medição datada
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Database › Backups mostra backup concluído nas últimas 24 h, ou a seção registra que não existe
  - [ ] Em produção: Valores lidos do projeto de produção, com a data da leitura registrada no documento.
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter o commit do documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E003 · Medir em produção as migrations aplicadas, as rotinas agendadas e o que cada expurgo apaga hoje

- **Rastreio:** OPER-02, OBS-04, OBS-01, OBS-02, DOC-03.08, NEG-14, NEG-12, RM-10-JOBS-ARQUIVO
- **Onda / ordem:** Preparação · depois de E002 · paralelizável com E004
- **Objetivo de negócio:** Saber se banco e repositório estão na mesma versão e quais rotinas rodam, antes de qualquer correção nova.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Nenhum workflow aplica migration (`AGENTS.md:255-279`): em 27/12 a #188 foi mesclada e a função antiga seguiu em produção. A última conferência registrada é de 27/12, 169 de 169 (`AGENTS.md:250`); hoje a pasta tem 180 arquivos e a publicação está bloqueada desde 28/12. Por leitura do código, o corte de `cron_problems` (`supabase/migrations/20261227240000_cron_problems_corte_com_folga.sql:63-68`) cobre poucas horas e pode marcar job diário como `never_ran` ou esconder falha dele. A documentação cita 15 jobs; as migrations agendam 22. Nada disso foi conferido em produção. A migration 20261226210000 (linhas 23-38) pausou 9 rotinas; docs/ROADMAP.md:1318-1337 registra, em 27/12, os expurgos de `audit_log`, `leads`, `product_views` e `security_events` como pausados. A 20261227143000 apaga só aviso `kind='system'` com 90 dias. /privacidade promete 24 meses e 180 dias. A PR #185 (a1e25b7, 29/12) trouxe supabase/migrations/20261227200000_religa_limpeza_de_arquivo.sql, que religa só os 5 jobs de arquivo. Nenhum workflow aplica migration (AGENTS.md:255-279) e o banco não foi lido em 31/12. docs/ROADMAP.md:1352-1363 ainda descreve o religamento como pendência do dono.
- **Escopo, fazer:**
  1. Ler `supabase_migrations.schema_migrations` em produção (só SELECT) e comparar as versões com `ls supabase/migrations`.
  2. Para as 11 migrations `20261227*`, provar pelo objeto (`pg_get_functiondef`, `cron.job`) e não pelo registro, como manda `AGENTS.md:226-253`.
  3. Registrar em `docs/OPERACAO.md` a data, os dois totais e o que diverge. Se divergir: abrir issue para o dono aplicar à mão; se não: fechar o item.
  4. No banco de produção, só leitura: `SELECT * FROM public.cron_problems();` e `SELECT jobname, schedule, active FROM cron.job ORDER BY 1;`
  5. Para cada `never_ran`, rodar `SELECT max(start_time) FROM cron.job_run_details WHERE jobid = <id>`; se houver execução, o alarme é falso
  6. Ler `SELECT status_code, count(*) FROM net._http_response GROUP BY 1;` e anotar resposta diferente de 200 dos disparos de IndexNow e embeddings
  7. Colar as saídas na PR ou issue. Alarme falso: seguir para E058; sem alarme falso, essa etapa fica só com a retenção de 45 dias
  8. Ler em produção, só leitura: `cron.job` (nome, agenda, `active`) e a data mais antiga de `leads`, `product_views`, `security_events`, `audit_log` e `notifications`.
  9. Gravar em docs/OPERACAO.md a tabela 'Retenção': dado, prazo prometido em /privacidade, rotina, ativa ou pausada, dado mais antigo, data da leitura.
  10. Anotar se também existe o job `product_views_purge_job` (grafia com sublinhado, de 20260716174527:30), que a pausa não lista.
  11. Consultar em produção: SELECT jobname, active FROM cron.job WHERE jobname LIKE 'storage-%' OR jobname LIKE '%purge%' ORDER BY 1.
  12. Ver se a versão 20261227200000 consta em supabase_migrations.schema_migrations (o registro não prova efeito: vale o active).
  13. Atualizar docs/ROADMAP.md:1352-1363 com o resultado e a data. Se algum dos 5 estiver inativo, seguir para E062; se não, fechar o item.
- **Escopo, NÃO fazer:** Não aplicar migration; não alterar, religar nem pausar rotina; não apagar dado; não copiar nome, e-mail ou telefone para documento.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`; `supabase/migrations/`; `supabase/migrations/20261227240000_cron_problems_corte_com_folga.sql (leitura)`; `docs/BANCO-DE-DADOS.md (leitura)`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] `select count(*) from supabase_migrations.schema_migrations` em produção anotado ao lado de `ls supabase/migrations | wc -l` (180)
  - [ ] Lista de versões só na pasta e só no banco escrita no registro (pode ser vazia)
  - [ ] `pg_get_functiondef('public.cron_problems'::regproc)` de produção bate com a definição de `20261227240000_cron_problems_corte_com_folga.sql`
  - [ ] Saída de `SELECT * FROM public.cron_problems();` colada com data e hora UTC
  - [ ] Lista de `cron.job` colada com a contagem de total, ativos e pausados, e a presença ou não dos 4 jobs antigos de OBS-02
  - [ ] Cada `never_ran` da saída classificado como falso ou verdadeiro, com o `max(start_time)` ao lado
  - [ ] `rg -n "Retenção" docs/OPERACAO.md` → 1 seção com uma linha por dado e a data da leitura
  - [ ] A tabela traz o valor de `active` dos 4 jobs de expurgo de histórico
  - [ ] A tabela traz a data mais antiga de `product_views` (usada pela etapa E124)
  - [ ] Resultado da consulta registrado na PR com as 9 linhas (5 de arquivo e 4 de histórico) e a data da leitura
  - [ ] cron.job: active = false em audit-log-purge-monthly, leads_purge_job, product-views-daily-purge e security_events_purge_job
  - [ ] rg -n "Medido em produção em" docs/ROADMAP.md → o trecho dos 5 jobs (linhas 1352-1363) traz a data e o estado lido
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Consulta em produção devolve as 180 versões da pasta, ou a divergência está listada em issue aberta
  - [ ] Em produção: Contagem de `cron.job` em produção registrada (18 esperados pelas migrations ⚠ confirmar)
  - [ ] Em produção: Leitura feita no projeto de produção styrwgbaiexckidrmnha, com a data registrada na tabela.
  - [ ] Em produção: SELECT count(*) FROM cron.job WHERE active AND jobname LIKE 'storage-%' → 5
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada a desfazer no banco: só leitura. Reverter o commit do registro, se preciso.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E004 · Ler as permissões e funções de produção e contar os dados que as novas regras recusariam

- **Rastreio:** DAD-01, DAD-02, DAD-03, DAD-08, DAD-09, AUTZ-02, AUTZ-03, AUTZ-08, ARQ-01, DAD-06, DAD-13, VAL-01, VAL-03, VAL-04, VAL-07, VAL-11, OBS-DAD-01
- **Onda / ordem:** Preparação · depois de E002 · paralelizável com E003, E005
- **Objetivo de negócio:** Cada correção de permissão parte do que o banco real concede hoje, e nenhuma regra nova trava cadastro que já existe.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria não leu o banco de produção (`docs/AUDITORIA-2026-12.md:1412`); a nota de 26/12 (:982-989) só confirma as migrations até `20261226210000`. Nenhum workflow aplica migration (`AGENTS.md`, seção 'Mergear a PR não aplica a migration no banco'), então repositório e banco podem divergir. A auditoria manda listar antes os caminhos de arquivo fora da pasta da empresa (`docs/AUDITORIA-2026-12.md:429`) e contar violações antes de validar CHECK (:1315). As 12 fotos do catálogo estão em `promo-brindes/<slug>.png`, fora de `<company_id>/` (`docs/ROADMAP.md:38`, item 0.3).
- **Escopo, fazer:**
  1. Só leitura em `styrwgbaiexckidrmnha`: `role_table_grants` e `column_privileges` de messages, conversations, product_questions, leads, user_roles e security_events.
  2. Ler `pg_policies` das 6 tabelas e `pg_get_functiondef` de `save_product_with_tiers`, `companies_cleanup_assets` e `product_images_delete_storage`.
  3. Gravar as saídas em nota datada 'Situação em <data>' nas dimensões 3 e 6 de `docs/AUDITORIA-2026-12.md`, no molde da nota :982-989.
  4. Fluxo: se `save_product_with_tiers` não existir, E070 aplica a migration; se existir, aquela etapa só registra a prova.
  5. Contar `product_images.url`, `companies.logo_url` e `banner_url` que não começam por `<company_id>/`; anotar só quantidade e prefixo.
  6. Contar conversas repetidas com `product_id` nulo por (buyer_id, company_id) e notificações cujo `user_id` não existe em `auth.users`.
  7. Contar linhas que violariam cada CHECK da auditoria :1307-1315 (promoção, vídeo, prazo, comentário, amostra, telefone, CNPJ, UF, assunto, anexo) e os repetidos de leads.
  8. Gravar as contagens em nota datada na dimensão 19 de `docs/AUDITORIA-2026-12.md`, marcando cada regra como 'valida na hora' (zero) ou 'fica NOT VALID'.
- **Escopo, NÃO fazer:** Nenhum INSERT, UPDATE, DELETE ou DDL; não transcrever dado pessoal, CNPJ nem valor de chave; não corrigir dado nesta etapa.
- **Arquivos/objetos esperados:** `docs/AUDITORIA-2026-12.md`
- **Checklist de conclusão:**
  - [ ] `select to_regprocedure('public.save_product_with_tiers(uuid,jsonb,jsonb,jsonb,jsonb,jsonb)')` → resultado (nome ou NULL) transcrito na nota
  - [ ] A nota lista, para cada uma das 6 tabelas, os privilégios de `anon` e `authenticated` e o nome de cada policy
  - [ ] A nota diz se o ramo UPDATE de `companies_cleanup_assets` em produção calcula `v_path` (sim ou não)
  - [ ] A nota traz um número (pode ser 0) para cada uma das 3 colunas de arquivo, para conversas repetidas e para notificações sem usuário
  - [ ] A nota traz um número por CHECK proposto (10 regras) com a marca 'valida na hora' ou 'fica NOT VALID'
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter a nota no documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E005 · Conferir em produção lead, carrinho, foto e reenvio e anotar no ROADMAP o 401 dado como sucesso

- **Rastreio:** NEG-01, NEG-02, NEG-03, NEG-04
- **Onda / ordem:** Preparação · depois de E002 · paralelizável com E004
- **Objetivo de negócio:** Ter certeza de que o portal voltou a gerar pedido em produção, e não só no código.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As correções de 25 e 26/12 (migrations 20261225150000, 20261225160000, 20261225180000 e 20261226234500) estão na main. A auditoria (linha 986) confirma as três primeiras em produção; a do carrinho (PR #165) não tem confirmação. docs/ROADMAP.md:398-403 e :500-503 ainda citam o 401 de leads como sucesso.
- **Escopo, fazer:**
  1. Ler em produção: INSERT de `anon` em `public.leads`; `prosecdef` e `proconfig` de `submit_quote_cart`; `indexdef` dos dois índices de caminho de arquivo.
  2. Ler `pg_get_functiondef` das guardas e das RPCs de reenvio: a prova é o objeto, não a tabela de histórico (AGENTS.md).
  3. Registrar resultado e data em docs/ROADMAP.md e anotar em :398-403, :500-503 e :1224 que o 401 era o defeito NEG-01 (corrigido pela 20261225150000).
  4. Se `prosecdef` = false, seguir para E007; se true, fechar NEG-02 em produção.
- **Escopo, NÃO fazer:** Não gravar nada no banco; não enviar lead de teste em produção; não apagar o texto antigo do ROADMAP, só anotar.
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] `SELECT has_table_privilege('anon','public.leads','INSERT')` → true; `prosecdef` de `submit_quote_cart` → true, ou false anotado com a etapa de aplicação aberta
  - [ ] `SELECT indexdef FROM pg_indexes WHERE indexname='idx_product_images_storage_path'` contém `private.extract_storage_path`
  - [ ] `rg -c "20261225150000" docs/ROADMAP.md` → 2 ou mais
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: As consultas devolvem o esperado no projeto de produção styrwgbaiexckidrmnha, com data registrada.
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Não se aplica: só leitura. Reverter o commit do registro, se preciso.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
