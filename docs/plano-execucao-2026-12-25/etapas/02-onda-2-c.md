# Onda 2: Dado de um não pode ser lido, forjado ou apagado por outro (parte 3 de 6): E029 a E034

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E029 · Fazer o cron do IndexNow enviar o segredo do Vault e só então criar a variável na Vercel

- **Rastreio:** SEG-10, INF-VAR-INDEXNOW_HOOK_SECRET
- **Onda / ordem:** Onda 2 · depois de E006 · paralelizável com E026, E027, E028, E030, E031, E032
- **Objetivo de negócio:** Terceiros deixam de poder gastar a cota de aviso aos buscadores, e o aviso diário continua saindo.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-10: /api/public/hooks/indexnow fica aberto quando INDEXNOW_HOOK_SECRET falta (indexnow.ts:98-109). cron_ping_indexnow manda só Content-Type (supabase/migrations/20261209140000_indexnow_origem_publica.sql:33-38): com a variável criada hoje, o cron levaria 401. cron_reindex_embeddings já lê do Vault (20261211090000:27-35). Ordem da auditoria (linhas 581-583): primeiro o cron envia o cabeçalho, depois a variável passa a existir. Aceite: 401 sem header e 200 pelo cron. A resposta do cron fica em net._http_response. docs/ROADMAP.md:1010 dá a variável como configurada; a auditoria leu a lista de nomes da Vercel e ela não existe.
- **Escopo, fazer:**
  1. Nova migration: recriar cron_ping_indexnow lendo 'indexnow_hook_secret' em vault.decrypted_secrets e enviando x-indexnow-secret quando existir.
  2. Sem o segredo no Vault, manter o envio de hoje, sem cabeçalho (compatível com o site no ar); manter o REVOKE e o agendamento.
  3. Pôr o SQL de volta no cabeçalho e ensaiar no banco local os dois casos (com e sem segredo); a PR fica aberta para o dono.
  4. Dono: gerar um valor aleatório, gravar no Vault com o nome 'indexnow_hook_secret' (fora de migration) e aplicar a migration por psql.
  5. Disparar SELECT public.cron_ping_indexnow('https://brindes-web-v1.vercel.app') e ler o status em net._http_response.
  6. Dono: criar INDEXNOW_HOOK_SECRET na Vercel com o mesmo valor, publicar e repetir o disparo.
- **Escopo, NÃO fazer:** Não mexer em indexnow.ts; não aplicar nos minutos :00, :15, :30 e :45 (AGENTS.md:300-304); não colar o valor do segredo em PR ou chat.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_indexnow_cron_le_segredo_do_vault.sql (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] npx vitest run src/lib/schema-guards.test.ts → passa com a migration nova
  - [ ] Banco local: pg_get_functiondef('public.cron_ping_indexnow(text)'::regprocedure) contém x-indexnow-secret e vault.decrypted_secrets
  - [ ] rg -n "sb_secret_|[0-9a-f]{32,}" <migration nova> → 0 ocorrência
  - [ ] curl -s -o /dev/null -w '%{http_code}' -X POST https://brindes-web-v1.vercel.app/api/public/hooks/indexnow → 401
  - [ ] Depois do disparo pelo cron: a linha mais nova de net._http_response para o hook tem status_code 200
  - [ ] Produção: pg_get_functiondef de cron_ping_indexnow contém x-indexnow-secret
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Na manhã seguinte ao job das 04:20 UTC: net._http_response do indexnow com status 200
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E029)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Apagar INDEXNOW_HOOK_SECRET na Vercel e publicar: o endpoint volta ao modo de hoje.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E030 · Ensaiar no banco local se o PostgREST aceita INSERT com permissão por coluna

- **Rastreio:** DAD-08, DAD-02, VAL-04
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E025, E026, E027, E028, E029, E035
- **Objetivo de negócio:** Não derrubar de novo o formulário de contato: decidir com prova se a trava de colunas usa permissão ou gatilho.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A ação P0 da auditoria (:421-423) troca o INSERT de leads por permissão por coluna. A migration `20261225150000_restaura_insert_de_leads_para_anon.sql:18-22` afirma que o PostgREST responde 42501 nesse caso e regravou o INSERT de tabela inteira para `anon` (:32). O formulário envia 8 colunas (`lead-form.tsx:84-93`).
- **Escopo, fazer:**
  1. Com `supabase start`, trocar à mão no banco local o INSERT de leads por `GRANT INSERT (colunas da auditoria :422-423)` para `anon` e `authenticated`.
  2. Enviar pelo REST local o mesmo corpo de `lead-form.tsx:84-93` e de `sample-request-form.tsx:62-77`, com e sem `Prefer: return=representation`, e anotar o status.
  3. Repetir para product_questions com conta logada (corpo de `src/components/product-qa.tsx:113-119`).
  4. Registrar em `docs/BANCO-DE-DADOS.md` (seção 'GRANT de tabela e de coluna', :38) o resultado e a decisão: 201 → permissão por coluna; 42501 → gatilho BEFORE INSERT.
- **Escopo, NÃO fazer:** Não criar migration nem tocar produção; o ensaio vive só no banco local descartável.
- **Arquivos/objetos esperados:** `docs/BANCO-DE-DADOS.md`; `supabase/migrations/20261225150000_restaura_insert_de_leads_para_anon.sql`; `src/components/lead-form.tsx`; `src/components/sample-request-form.tsx`; `src/components/product-qa.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `docs/BANCO-DE-DADOS.md` registra o status HTTP obtido para leads (anônimo) e product_questions (logado) com permissão por coluna
  - [ ] A seção termina com uma linha 'Decisão:' dizendo qual técnica E033 e E031 usam
  - [ ] `git diff --stat origin/main -- supabase/migrations` → vazio
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E030)`, ou o que falta
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter o trecho do documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E031 · Preparar migration que limita por coluna a escrita em mensagens e perguntas

- **Rastreio:** DAD-01, DAD-02, VAL-04
- **Onda / ordem:** Onda 2 · depois de E021, E030, E004 · paralelizável com E026, E027, E028, E029, E034, E036
- **Objetivo de negócio:** Comprador não reescreve mensagem do vendedor e ninguém publica pergunta já respondida em nome da loja.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** messages tem UPDATE de tabela inteira; a policy 'recipient marks read' só confere participante (`supabase/migrations/20260723131644_*.sql:53`, :81-84). product_questions idem, em INSERT e UPDATE (`20260723130843_*.sql:18`, :30-41). A tela só grava `read_at` (`painel.mensagens.$id.tsx:237`) e a resposta (`painel.perguntas.tsx:120-133`).
- **Escopo, fazer:**
  1. SQL da auditoria :416-420: UPDATE só de `read_at` em messages; em product_questions, INSERT só das 5 colunas da pergunta e UPDATE só dos 4 campos da resposta.
  2. No INSERT, usar a técnica decidida em E030; em messages, fixar `created_at` e `read_at` no INSERT (VAL-04, data futura).
  3. Em `rls-escrita.test.ts`: negativos (trocar `body` e `sender_id`; pergunta já `answered`; dono reescreve `question`) e positivos (marcar lida, perguntar, responder).
  4. Guardar o SQL de volta em `scripts/sql/volta/<timestamp>_coluna_chat_perguntas.sql`, fora de `supabase/migrations`, como `scripts/sql/ensaio-salvar-produto/volta.sql`.
- **Escopo, NÃO fazer:** Não aplicar em produção; não mexer em conversations nem leads (migrations próprias); não detalhar a falha além dos IDs.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_coluna_chat_perguntas.sql (novo)`; `scripts/sql/volta/<timestamp>_coluna_chat_perguntas.sql (novo)`; `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`; `supabase/migrations/20260723131644_86f3f146-36c5-4122-add3-ffe93ee38d84.sql`; `supabase/migrations/20260723130843_7c954b7f-0ee2-40ff-8f87-aedc798fb596.sql`; `src/routes/_authenticated/painel.mensagens.$id.tsx`; `src/routes/_authenticated/painel.perguntas.tsx`; `src/components/product-qa.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, PATCH de `body` em mensagem alheia → erro 42501; PATCH de `read_at` pelo destinatário → 204
  - [ ] No CI, POST de pergunta com `status=answered` → recusado; POST com as 5 colunas de `product-qa.tsx:113-119` → 201
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E031)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E032 · Aplicar em produção a trava de colunas de mensagens e perguntas e provar pelo catálogo

- **Rastreio:** DAD-01, DAD-02, VAL-04
- **Onda / ordem:** Onda 2 · depois de E031 · paralelizável com E026, E029, E033, E035, E036, E037
- **Objetivo de negócio:** A proteção passa a valer no banco real: conversa e resposta voltam a servir de prova de preço e prazo combinados.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D02 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Mergear a PR não aplica a migration (`AGENTS.md`, seção 'Mergear a PR não aplica a migration no banco'): depois do sim do dono ela é aplicada à mão em `styrwgbaiexckidrmnha` e provada pelo objeto. O site publicado só grava `read_at`, as 5 colunas da pergunta e os 4 campos da resposta, então a trava é compatível com ele.
- **Escopo, fazer:**
  1. Com o sim do dono na PR, mergear e aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f` pelo pooler, fora dos minutos :00, :15, :30 e :45.
  2. Registrar a versão em `supabase_migrations.schema_migrations` (`docs/OPERACAO.md:49-55`).
  3. Rodar as consultas de prova da checklist e colar o resultado na PR.
- **Escopo, NÃO fazer:** Não aplicar sem o sim do dono; não ensaiar a falsificação em produção com conta de cliente real.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_coluna_chat_perguntas.sql (criado em E031)`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select has_table_privilege('authenticated','public.messages','UPDATE')` → f e `has_column_privilege('authenticated','public.messages','read_at','UPDATE')` → t
  - [ ] `select has_column_privilege('authenticated','public.product_questions','status','INSERT')` → f (ou há gatilho novo em `pg_trigger`, se a técnica foi essa)
  - [ ] `select count(*) from supabase_migrations.schema_migrations where version='<timestamp>'` → 1
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, UPDATE de `body` como participante falha com 42501 e UPDATE de `read_at` passa.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E032)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_coluna_chat_perguntas.sql (devolve os GRANTs).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E033 · Preparar migration que fixa status e data do pedido e registra histórico de status

- **Rastreio:** DAD-08, DAD-09
- **Onda / ordem:** Onda 2 · depois de E021, E030 · paralelizável com E027, E028, E029, E032, E036, E038
- **Objetivo de negócio:** Pedido não entra com data ou status inventados, a loja não altera o que o cliente escreveu e toda mudança de status deixa rastro.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria registra INSERT e UPDATE de tabela inteira em leads (DAD-08 e DAD-09). `leads_rate_limit` conta por `created_at` (`20260716194104_*.sql:113-117`). A tela só altera `status` e `read_at` (`painel.leads.tsx:173-175`). Sem gatilho de auditoria. DAD-08: reconfirmar antes de mexer.
- **Escopo, fazer:**
  1. No INSERT, fixar `status='new'`, `read_at` nulo e `created_at=now()` para quem não é papel de serviço, pela técnica decidida em E030.
  2. No UPDATE: `REVOKE UPDATE` e `GRANT UPDATE (status, read_at)` para `authenticated` (auditoria :424); conferir que a RPC `mark_leads_read` segue funcionando.
  3. Gatilho AFTER UPDATE OF status que grava em `audit_log` quem mudou, de qual status para qual; SQL de volta em `scripts/sql/volta/`.
  4. Testes: negativos (INSERT com `created_at` antigo e `status=won`; dono altera `message`) e positivos (contato anônimo, amostra, dono muda status).
- **Escopo, NÃO fazer:** Não aplicar em produção; não mudar a permissão de INSERT em leads sem o teste positivo de contato e amostra verde.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_coluna_leads.sql (novo)`; `scripts/sql/volta/<timestamp>_coluna_leads.sql (novo)`; `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`; `src/lib/rls-contract.test.ts`; `supabase/migrations/20260716135748_81d1d1ec-482e-4cb6-a1bb-03f35a6a642d.sql`; `supabase/migrations/20261225150000_restaura_insert_de_leads_para_anon.sql`; `supabase/migrations/20260716194104_74d8e5cc-846d-424d-b27c-56716d7dca00.sql`; `src/routes/_authenticated/painel.leads.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, `rls-contract.test.ts` 'contato/pedido de amostra: POST anônimo em leads é autorizado' → continua 201
  - [ ] No CI, lead enviado com `created_at` de 2020 e `status=won` → recusado, ou gravado com a data de hoje e `status=new`
  - [ ] No CI, PATCH de `message` pelo dono → erro 42501; PATCH de `status` → 1 linha nova em `audit_log`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E033)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E034 · Aplicar em produção a trava de colunas e o histórico de status dos pedidos

- **Rastreio:** DAD-08, DAD-09
- **Onda / ordem:** Onda 2 · depois de E033 · paralelizável com E029, E031, E035, E036, E037, E038
- **Objetivo de negócio:** A caixa de pedidos da loja deixa de aceitar data e status forjados e passa a guardar quem mudou cada status.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D02 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** leads é a única tabela em que o site anônimo grava direto (`lead-form.tsx:84`, `sample-request-form.tsx:62`); a revogação em laço de 10/12 derrubou contato, amostra e orçamento com 401 até 25/12 (`supabase/migrations/20261225150000_*.sql:1-16`). A migration preparada mantém esses três caminhos e é aplicada à mão, com prova pelo objeto.
- **Escopo, fazer:**
  1. Com o sim do dono, mergear e aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  2. Logo depois, provar em transação revertida os três caminhos públicos: INSERT como `anon` (contato e amostra) e a RPC `submit_quote_cart`.
  3. Rodar as consultas da checklist e colar o resultado na PR; se o INSERT anônimo falhar, aplicar o SQL de volta na hora.
- **Escopo, NÃO fazer:** Não deixar o banco com contato recusado: qualquer 42501 no INSERT anônimo pede a volta imediata.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_coluna_leads.sql (criado em E033)`; `scripts/sql/volta/<timestamp>_coluna_leads.sql (criado em E033)`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select has_table_privilege('authenticated','public.leads','UPDATE')` → f e `has_column_privilege('authenticated','public.leads','status','UPDATE')` → t
  - [ ] `select has_any_column_privilege('anon','public.leads','INSERT')` → t
  - [ ] `select tgname from pg_trigger where tgrelid='public.leads'::regclass and not tgisinternal` → inclui o gatilho de histórico
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, INSERT em leads como `anon` passa e UPDATE de `message` como dono falha com 42501.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E034)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_coluna_leads.sql (devolve os GRANTs de tabela).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
