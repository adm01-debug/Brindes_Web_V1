# Onda 4: Ligar ou remover o que ficou solto (parte 2 de 2): E077 a E081

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E077 · Habilitar o provedor Google na Supabase com credencial do dono e provar o login nativo

- **Rastreio:** RM-2.7
- **Onda / ordem:** Onda 4 · depois de E006 · paralelizável com E073, E074, E075, E076, E079, E080
- **Objetivo de negócio:** O botão Entrar com Google deixa de depender do Lovable para funcionar.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** RM-2.7 (docs/ROADMAP.md:213-258): o provedor Google está desligado no projeto e o botão passa pelo Lovable. src/lib/google-oauth.ts:15-17 e :41-48 já escolhe o caminho nativo quando /auth/v1/settings devolve external.google = true. Recomendação: ligar, não remover. Falta só a credencial do Google Cloud, que é do dono.
- **Escopo, fazer:**
  1. Dono: criar no Google Cloud um cliente OAuth do tipo Web com o redirect <url do projeto>/auth/v1/callback e a origem do site.
  2. Dono: em Authentication › Providers › Google da Supabase, colar Client ID e Client Secret e habilitar.
  3. Agente: conferir /auth/v1/settings e fazer um login de ponta a ponta em /auth com conta Google de teste.
  4. Atualizar docs/ROADMAP.md (2.7 e 5b) com a data.
- **Escopo, NÃO fazer:** Não remover o caminho do Lovable nem mexer na CSP nesta etapa; não registrar o Client Secret no repositório.
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`; `src/lib/google-oauth.ts (só leitura)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] GET <url do projeto>/auth/v1/settings com a chave pública → external.google = true
  - [ ] GET <url do projeto>/auth/v1/authorize?provider=google → 302 para accounts.google.com (antes: 400)
  - [ ] Login com conta Google de teste em /auth termina em /painel sem passar por domínio lovable
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Em https://brindes-web-v1.vercel.app/auth, Entrar com Google leva a accounts.google.com e volta logado
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E077)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Desabilitar o provedor no painel: o botão volta sozinho ao caminho do Lovable.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E078 · Tirar os domínios do Lovable do connect-src da CSP depois que o Google nativo estiver ligado

- **Rastreio:** RM-2.7
- **Onda / ordem:** Onda 4 · depois de E077 · paralelizável com E073, E074, E075, E076, E079, E080
- **Objetivo de negócio:** A política de segurança da página para de liberar conexão com um serviço de que o site não precisa mais.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/lib/security-headers.ts:5-6 libera https://*.lovable.app e https://*.lovable.dev no connect-src. docs/ROADMAP.md:250-255: com o provedor Google desligado, a CSP ainda sustenta o botão; só dá para tirar depois de habilitar. src/lib/lovable-error-reporting.ts só age dentro do editor do Lovable.
- **Escopo, fazer:**
  1. Confirmar external.google = true em produção; se não estiver, parar.
  2. Remover os dois domínios de CONNECT_SRC em src/lib/security-headers.ts e fazer src/lib/csp-policy.test.ts cobrar a ausência.
  3. Com o site buildado, conferir no navegador que login Google e navegação não geram violação de CSP.
- **Escopo, NÃO fazer:** Não apagar src/integrations/lovable nem o ramo de reserva de google-oauth.ts sem decisão do dono sobre sair do Lovable.
- **Arquivos/objetos esperados:** `src/lib/security-headers.ts`; `src/lib/csp-policy.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] rg -n "lovable" src/lib/security-headers.ts → 0 ocorrência
  - [ ] npx vitest run src/lib/csp-policy.test.ts → passa com o caso novo
  - [ ] curl -s -I https://brindes-web-v1.vercel.app/ → content-security-policy sem a palavra lovable
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Relatórios de CSP (hook csp-report) sem violação nova de connect-src nas 24 h seguintes à publicação
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E078)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter o PR devolve os dois domínios.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E079 · Desagendar por migration os 4 jobs antigos recriados pelas migrations e aplicar em produção

- **Rastreio:** OBS-02, DOC-03.09, OBS-D10-03
- **Onda / ordem:** Onda 4 · depois de E003 · paralelizável com E074, E075, E076, E077, E078, E080
- **Objetivo de negócio:** Um banco reconstruído deixa de nascer com rotinas mortas: uma que falha todo dia e duas que apagam dados contra a regra de guardar tudo.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/migrations/20260716174527_e84afc14-4d09-4780-b97e-daa0131d7955.sql:28-31` agenda 4 jobs que nenhuma migration remove; `20261210120000_remove_metrics_orfas.sql:34` só desagenda o nome com hífen. A pausa de 26/12 (`20261226210000_…:26-34`) não lista `product_views_purge_job` nem `audit_log_purge_job`. A PR desta etapa traz a migration e o teste. A etapa E003 registrou se os 4 jobs existem em produção; a documentação indica que não, e então a aplicação só registra a versão. Migration é aplicada à mão e provada pelo objeto (`AGENTS.md:255-279`).
- **Escopo, fazer:**
  1. Migration nova que desagenda, com `EXISTS`, `metrics_daily_snapshot_job`, `refresh_company_stats_job`, `product_views_purge_job` e `audit_log_purge_job`
  2. No cabeçalho, registrar que o comentário de `20261226233000_limpa_alertas_cron_falsos.sql:19-21` estava errado: esses jobs não tinham sido removidos
  3. Teste que lê `cron.job` no banco do CI e confere que toda função chamada existe (⚠ confirmar o acesso: a CI só exporta `API_URL` e `ANON_KEY`)
  4. Estender a guarda de `src/lib/schema-guards.test.ts:265-268` aos 4 nomes com sublinhado; abrir a PR e deixá-la aberta para o dono
  5. Com o sim do dono, mergear e aplicar a migration à mão no banco `styrwgbaiexckidrmnha`
  6. Registrar a versão em `supabase_migrations.schema_migrations`
  7. Comparar `cron.job` com a lista registrada na etapa de leitura e colar a saída na PR
- **Escopo, NÃO fazer:** Não editar migration já aplicada; não desagendar `leads_purge_job` nem os jobs com hífen em uso; não reativar job pausado em 26/12; não aplicar sem o sim do dono.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_desagenda_jobs_antigos.sql (novo)`; `src/lib/schema-guards.test.ts`; `.github/workflows/ci.yml ⚠ só se o teste precisar de acesso ao banco`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Banco do CI: `SELECT count(*) FROM cron.job WHERE jobname IN (<os 4 nomes>)` → 0
  - [ ] Teste novo passa e falha se uma migration reagendar `metrics_daily_snapshot_job` (função inexistente)
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa com as 4 guardas novas
  - [ ] `SELECT jobname FROM cron.job WHERE jobname IN (<os 4 nomes>)` em produção → 0 linhas
  - [ ] `SELECT count(*) FROM cron.job` = total da etapa de leitura menos os jobs removidos
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Nenhum dos 4 jobs antigos existe em `cron.job` de produção
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E079)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reagendar pelo SQL de volta do cabeçalho, se algum job removido fizer falta.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E080 · Remover do csp-report o plano B com chave pública, que nunca grava

- **Rastreio:** OBS-06
- **Onda / ordem:** Onda 4 · depois da preparação (E001 a E005) · paralelizável com E074, E075, E076, E077, E078, E079
- **Objetivo de negócio:** Sai do código um caminho de reserva que nunca funcionou; a perda de um alerta de segurança segue registrada.
- **Tipo:** limpeza · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em `src/routes/api/public/hooks/csp-report.ts:156-178`, se a gravação com chave administrativa falha, o código tenta a chave pública; `anon` não tem GRANT de INSERT de propósito (`supabase/migrations/20261202180000_csp_report_pode_gravar.sql:25-29`), então a tentativa sempre falha. A PR #161 já registra a perda.
- **Escopo, fazer:**
  1. Remover o bloco que cria o cliente com chave pública e tenta o segundo INSERT; manter o registro do relatório perdido
  2. Retirar os imports que ficarem sem uso no arquivo (`createClient`, `serverSupabaseKey`, `serverSupabaseUrl`)
  3. Rodar typecheck e lint do arquivo
- **Escopo, NÃO fazer:** Não conceder INSERT a `anon`; não mudar a resposta 204 do endpoint.
- **Arquivos/objetos esperados:** `src/routes/api/public/hooks/csp-report.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "serverSupabaseKey" src/routes/api/public/hooks/csp-report.ts` → 0 linhas
  - [ ] `npx tsc --noEmit` e `npx eslint src/routes/api/public/hooks/csp-report.ts` → 0 erros
  - [ ] `rg -c "relatório perdido" src/routes/api/public/hooks/csp-report.ts` → 1
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: POST de relatório de CSP válido no endpoint público continua respondendo 204
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E080)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída de `npx tsc --noEmit`, `npx eslint .` e `npm run build`.
- **Rollback:** Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E081 · Verificar a onda 4 em produção: ligar ou remover o que ficou solto

- **Rastreio:** IDs tratados na onda 4 (12, ver matriz)
- **Onda / ordem:** Onda 4 · depois de E070 a E080 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que o que estava solto foi ligado ou removido, sem sobra.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 4 vai da E070 à E080. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E070 a E080 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E070) Nada muda para o vendedor: salvar produto pelo painel continua como hoje
  - [ ] (E077) Em https://brindes-web-v1.vercel.app/auth, Entrar com Google leva a accounts.google.com e volta logado
  - [ ] (E079) Nenhum dos 4 jobs antigos existe em `cron.job` de produção
  - [ ] (E078) Relatórios de CSP (hook csp-report) sem violação nova de connect-src nas 24 h seguintes à publicação
  - [ ] (E080) POST de relatório de CSP válido no endpoint público continua respondendo 204
  - [ ] (E073) No painel, editar e salvar um produto mantém faixas e variações; a aba de rede mostra 1 chamada `rpc/save_product_with_tiers`
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
