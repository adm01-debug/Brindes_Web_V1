# Onda 3: Avisos, rotinas e alarmes que deveriam rodar (parte 3 de 3): E067 a E069

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E067 · Abrir issue automática quando o CI ou o deploy falham na `main`

- **Rastreio:** OBS-CICD-01
- **Onda / ordem:** Onda 3 · depois da preparação (E001 a E005) · paralelizável com E062, E063, E064, E065, E066, E068
- **Objetivo de negócio:** Uma publicação que falha deixa de depender de alguém olhar a aba Actions: o dono recebe o aviso do GitHub.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Nenhum passo avisa falha (`docs/AUDITORIA-2026-12.md:313`): resta o e-mail do GitHub a quem fez o push, e quem mescla é agente. O repositório já abre e atualiza issue em `scripts/vigia-branches.mjs`, chamado por `.github/workflows/vigia-branches.yml:42-47` com `issues: write` (`:28-30`).
- **Escopo, fazer:**
  1. Criar `.github/workflows/aviso-de-falha.yml` com `on: workflow_run` (`CI` e `Deploy de produção`, `completed`), filtrando `conclusion == 'failure'` e branch `main`.
  2. No job, com `issues: write`, abrir ou atualizar uma issue única "Falha na main" com o nome do workflow, o SHA e o link do run.
  3. Fechar a issue quando o run seguinte do mesmo workflow na `main` terminar em `success`.
- **Escopo, NÃO fazer:** Não copiar trecho de log nem variável para a issue (repositório público); não criar canal novo sem o dono pedir.
- **Arquivos/objetos esperados:** `.github/workflows/aviso-de-falha.yml (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'workflow_run' .github/workflows/aviso-de-falha.yml` → gatilho com os 2 nomes de workflow
  - [ ] Primeiro run vermelho na `main` depois do merge → 1 issue "Falha na main" com o link do run
  - [ ] Run verde seguinte do mesmo workflow → a issue é fechada pelo job
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Issue "Falha na main" aberta em até 5 min depois de um run vermelho de CI ou deploy na `main`
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E067)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Apagar o arquivo do workflow e fechar a issue.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E068 · Criar job diário que compara as migrations registradas em produção com a pasta do repositório

- **Rastreio:** OPER-02
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E062, E063, E064, E065, E066, E067
- **Objetivo de negócio:** Banco e repositório fora de sincronia viram aviso em até 24 h, em vez de tela quebrada descoberta pelo cliente.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D15 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Nada compara `supabase_migrations.schema_migrations` com `supabase/migrations/` (busca por `schema_migrations` em `.github` e `scripts` = 0). `docs/OPERACAO.md:49-59` manda aplicar e registrar à mão. O registro pode mentir (`AGENTS.md:226-253`): o job é alarme de divergência, não prova de aplicação.
- **Escopo, fazer:**
  1. Criar `scripts/confere-migrations.mjs`: recebe a lista de versões do banco, compara com os nomes da pasta, lista o que falta de cada lado e sai 1 se divergir.
  2. Criar teste unitário do script com 3 casos: igual, versão só na pasta, versão só no banco.
  3. Criar `.github/workflows/confere-banco.yml` (cron diário, só SELECT com a credencial de leitura) que abre ou atualiza issue quando divergir.
- **Escopo, NÃO fazer:** Não usar chave de serviço nem senha de dono do banco no workflow; o job nunca aplica migration.
- **Arquivos/objetos esperados:** `scripts/confere-migrations.mjs (novo)`; `src/lib/confere-migrations.test.ts (novo)`; `.github/workflows/confere-banco.yml (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/confere-migrations.test.ts` → 3 casos passam
  - [ ] `node scripts/confere-migrations.mjs` com 1 versão a menos na entrada → sai 1 e imprime o arquivo que falta no banco
  - [ ] Run manual (`workflow_dispatch`) com a pasta em dia → verde e nenhuma issue aberta
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Arquivo de migration mesclado e ainda não aplicado gera issue de divergência em até 24 h
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E068)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Apagar o workflow e o script; remover o segredo de leitura.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E069 · Verificar a onda 3 em produção: avisos, rotinas e alarmes que deveriam rodar

- **Rastreio:** IDs tratados na onda 3 (16, ver matriz)
- **Onda / ordem:** Onda 3 · depois de E055 a E068 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que os avisos e as rotinas rodam e que o alarme avisa quando param.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 3 vai da E055 à E068. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E055 a E068 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E056) O monitor mostra a última checagem de `/api/public/health` com menos de 10 minutos
  - [ ] (E057) Evento de teste disparado no site de produção aparece no projeto do coletor com rota e versão
  - [ ] (E058) `SELECT * FROM public.cron_problems();` não lista job diário que rodou nas últimas 26 horas
  - [ ] (E059) Disparo diário de IndexNow fica gravado e resposta diferente de 200 aparece como problema no painel admin
  - [ ] (E060) Cartão de storage do painel admin mostra a contagem de desistências dos últimos 30 dias
  - [ ] (E061) O Sentry registra um check-in do vigia a cada 15 minutos
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
