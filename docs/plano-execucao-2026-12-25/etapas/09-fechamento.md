# Fechamento: E191 a E200

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E191 · Rodar o script de números e regravar nos documentos o que o plano mudou

- **Rastreio:** DOC-03, DOC-03.01, DOC-03.02, DOC-03.04, DOC-03.05
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E194, E195, E196, E197, E198
- **Objetivo de negócio:** Os documentos voltam a citar os números que o código tem no fim do plano.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As ondas mudam contagens que os documentos citam (migrations, testes, policies, rotinas, buckets). A auditoria achou 17 contradições entre documento e código (DOC-03) e, em 31/12, as 17 seguiam abertas. O script de E111 e o check de E112 medem pelo código.
- **Escopo, fazer:**
  1. Rodar o script de números na `main` final e comparar com `AGENTS.md`, `README.md`, `docs/README.md`, `docs/BANCO-DE-DADOS.md` e `docs/OPERACAO.md`.
  2. Corrigir cada número divergente em uma PR só de documento, citando o comando que mediu.
  3. Conferir que o check de números do CI passa na PR.
- **Escopo, NÃO fazer:** Não alterar código nem migration; não escrever número que o script não mediu.
- **Arquivos/objetos esperados:** `AGENTS.md`; `README.md`; `docs/README.md`; `docs/BANCO-DE-DADOS.md`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Script de números na `main` final → 0 divergência entre documento e medição
  - [ ] Check de números do CI → verde na PR desta etapa
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E192 · Atualizar `AGENTS.md` com as regras que o plano mudou: migrations, CI, publicação e variáveis

- **Rastreio:** DOC-04, DOC-01, OPER-02, CICD-04, BD-03, OBS-OPS-03
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E193, E194, E195, E196, E197, E198
- **Objetivo de negócio:** O próximo agente lê em um só lugar as regras que valem depois do plano, e não as de dezembro.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `AGENTS.md` é o que todo agente lê antes de mexer. A auditoria registra que ele informa visibilidade errada do repositório (DOC-04) e afirma coisas sobre chaves sem origem (DOC-01). As ondas 2, 3 e 5 mudam como a migration é conferida (OPER-02, BD-03) e como a publicação espera o CI (CICD-04).
- **Escopo, fazer:**
  1. Listar no CSV as etapas concluídas de tipo ci, infra e banco e, para cada uma, a regra de `AGENTS.md` que ela muda.
  2. Reescrever só os trechos afetados, com a data e o número da etapa que mudou a regra.
  3. Corrigir a contagem de tags citada em `AGENTS.md` com o número medido em E001; se houver tag fora do formato, abrir issue para o dono.
  4. Conferir que nenhum trecho traz valor, prefixo ou formato de segredo.
- **Escopo, NÃO fazer:** Não reescrever o arquivo inteiro; não registrar como regra o que ficou em etapa bloqueada.
- **Arquivos/objetos esperados:** `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Cada etapa concluída de tipo ci, infra ou banco aparece citada (Exxx) no trecho de `AGENTS.md` que ela mudou, ou a PR diz que não muda regra
  - [ ] `rg -n "sb_secret_|eyJ[A-Za-z0-9_-]{20,}" AGENTS.md` → 0 linha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E193 · Conferir `SEGURANCA.md` e `OPERACAO.md`: chaves, backup, segundo fator, monitor e rotina mensal

- **Rastreio:** SEG-01, INF-01, DOC-02, AUTN-01, LOG-01, OPS-03
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E192, E194, E195, E196, E197, E198
- **Objetivo de negócio:** Os dois documentos de operação contam a mesma história do que foi feito, com data e responsável.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria registra que nenhum documento cita backup ou restauração (DOC-02), que a troca de chaves não tem data (SEG-01) e que não há rotina mensal de dependências, segurança e restauração (OPS-03). Cada etapa que fecha esses itens deixa o seu registro; esta confere se os dois documentos batem no fim.
- **Escopo, fazer:**
  1. Ler nos dois documentos as seções de chaves, backup, segundo fator, monitor e incidentes e comparar com o que o CSV dá como concluído.
  2. Corrigir datas, responsáveis e passos divergentes; marcar como pendente o que depende de decisão sem resposta.
  3. Conferir que a rotina mensal traz a data do último registro.
- **Escopo, NÃO fazer:** Não registrar valor de segredo, senha nem URL de conexão; não dar como feito o que o CSV marca como bloqueado.
- **Arquivos/objetos esperados:** `docs/SEGURANCA.md`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] `rg -n -i "backup|restaura" docs/OPERACAO.md docs/SEGURANCA.md` → 1 linha ou mais, com a data do último ensaio ou a marca "pendente"
  - [ ] Data da última troca de chaves registrada em `docs/SEGURANCA.md`, ou a marca "pendente" com a decisão que a segura
  - [ ] `rg -n "sb_secret_|eyJ[A-Za-z0-9_-]{20,}" docs/SEGURANCA.md docs/OPERACAO.md` → 0 linha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E194 · Anotar na auditoria de 25/12 o estado final de cada achado, com a etapa que o fechou

- **Rastreio:** todos os IDs da matriz
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E191, E192, E193, E195, E196, E197
- **Objetivo de negócio:** Quem abrir a auditoria depois vê, achado por achado, o que foi resolvido e o que ficou aberto.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/AUDITORIA-2026-12.md` já recebeu uma nota em 26/12 sobre QUAL-01 a QUAL-07. Depois deste plano, cada achado precisa mostrar se foi resolvido, por qual etapa, ou por que ficou aberto.
- **Escopo, fazer:**
  1. Acrescentar ao fim da auditoria uma nota datada com a tabela: ID, estado final, etapa (Exxx) e PR.
  2. Copiar o estado da matriz de rastreabilidade, sem reescrever o texto original dos achados.
  3. Para falha de segurança ainda aberta, escrever só o ID e "aberto", sem detalhe novo.
- **Escopo, NÃO fazer:** Não apagar nem editar o texto original da auditoria; não detalhar falha aberta além do que ela já publica.
- **Arquivos/objetos esperados:** `docs/AUDITORIA-2026-12.md`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] A nota traz 1 linha para cada ID da matriz (mesma contagem)
  - [ ] Todo ID marcado "resolvido" na nota cita etapa e PR
  - [ ] `git diff --stat` da PR mostra só linhas acrescentadas em `docs/AUDITORIA-2026-12.md`
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E195 · Atualizar as pendências do dono no ROADMAP com as decisões respondidas e as que sobraram

- **Rastreio:** DOC-05, OPS-02, RM-0.2, RM-0.6, RM-0.8, RM-2.7, RM-5b, RM-0.3
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E192, E193, E194, E196, E197, E198
- **Objetivo de negócio:** O dono vê em uma tela o que ainda depende dele depois do plano.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A seção 0 do ROADMAP lista o que só o dono pode fazer (troca de chaves, plano da Vercel, token, provedor do Google, fotos). A auditoria registra que essas pendências se perdem no diário (DOC-05) e não têm prazo nem issue (OPS-02). As decisões deste plano respondem parte delas.
- **Escopo, fazer:**
  1. Para cada decisão do plano, registrar na seção de pendências a resposta do dono com data, ou "sem resposta".
  2. Para cada pendência da seção 0, registrar estado, etapa que a tratou e a issue aberta em E016.
  3. Mover para o histórico o que foi concluído.
- **Escopo, NÃO fazer:** Não inventar resposta do dono; não apagar histórico.
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Toda decisão D do plano aparece na seção de pendências com resposta e data, ou com "sem resposta"
  - [ ] Toda pendência aberta da seção 0 cita o número da issue
  - [ ] A seção de pendências do ROADMAP tem até 150 linhas
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E196 · Mini-auditoria das telas e rotas públicas tocadas pelo plano

- **Rastreio:** IDs fechados em etapas de tela e de servidor (ver matriz)
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E191, E192, E193, E194, E195
- **Objetivo de negócio:** Regressão em tela ou rota aparece para a equipe antes de aparecer para o cliente.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria de 25/12 conferiu as promessas de tela contra o que o sistema faz. Depois de 8 ondas, a mesma conferência precisa ser repetida nas telas e rotas que o plano tocou.
- **Escopo, fazer:**
  1. Listar no CSV as etapas concluídas de tipo código-front e servidor, com as telas e rotas de cada uma.
  2. Repetir em produção, só com leitura ou conta de teste, o item "Em produção" de cada etapa listada.
  3. Registrar cada falha como achado na seção 9 do plano e reabrir a etapa que a entregou; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código; não enviar pedido de teste a empresa real; não usar dado de cliente.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Cada etapa concluída de tipo código-front ou servidor tem o item "Em produção" reexecutado, com data e saída
  - [ ] GET https://brindes-web-v1.vercel.app/api/public/health → 200 com "db":"ok"
  - [ ] Cada falha encontrada tem linha na seção 9 e etapa reaberta no CSV, ou a contagem de falhas é 0
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada a desfazer: só leitura e registro.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E197 · Mini-auditoria do banco de produção: migrations, permissões, rotinas e expurgos

- **Rastreio:** IDs fechados em etapas de banco (ver matriz)
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E191, E192, E193, E194, E195
- **Objetivo de negócio:** O banco real fica provado igual ao repositório no fim do plano.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Nenhum workflow aplica migration: mergear a PR não muda o banco (`AGENTS.md`). A auditoria registra a falta de conferência entre banco e repositório (OPER-02). Esta etapa repete, no fim, as leituras de E003 e E004 e compara com o que o plano deveria ter mudado.
- **Escopo, fazer:**
  1. Repetir em produção, só leitura, as consultas de E003 e E004.
  2. Comparar: toda migration da pasta aparece aplicada, e cada objeto das etapas de banco concluídas existe com a definição da `main`.
  3. Listar as rotinas agendadas ativas e pausadas e comparar com a lista do repositório.
  4. Registrar cada divergência na seção 9 e reabrir a etapa correspondente.
- **Escopo, NÃO fazer:** Nenhum INSERT, UPDATE, DELETE ou DDL; não religar nem pausar rotina.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Versões aplicadas em produção = arquivos de `supabase/migrations/` (mesma contagem e mesmos nomes), ou a diferença está listada
  - [ ] Cada etapa concluída de tipo banco tem o objeto provado em produção, com data
  - [ ] Lista de `cron.job` de produção igual à do repositório, ou a diferença está listada
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada a desfazer: só leitura e registro.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E198 · Mini-auditoria da esteira e da operação: CI, publicação, proteção da `main`, backup e alarmes

- **Rastreio:** IDs fechados em etapas de CI, infraestrutura e processo (ver matriz)
- **Onda / ordem:** Fechamento · depois de E190 · paralelizável com E191, E192, E193, E194, E195
- **Objetivo de negócio:** O que as ondas 3 e 5 ligaram continua ligado no fim: esteira, backup e alarme.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria registra que a publicação não espera o CI e que a proteção da `main` é frouxa (CICD-04), que não há prova de backup (INF-01) e que nenhum alerta sai do sistema (LOG-01).
- **Escopo, fazer:**
  1. Ler a proteção da `main` pela API do GitHub e comparar com o que a etapa de proteção registrou.
  2. Abrir o último run de CI e de publicação na `main` e conferir a conclusão e o commit no ar pelo `/api/public/health`.
  3. Anotar a data do último backup e do último ensaio de restauração e, se houver monitor, disparar um alarme de teste.
  4. Registrar cada divergência na seção 9 e reabrir a etapa correspondente.
- **Escopo, NÃO fazer:** Não alterar workflow, proteção, plano nem configuração de painel.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Último run de `CI` na `main` → success, e o commit devolvido pelo `/api/public/health` é o HEAD da `main`
  - [ ] Proteção da `main` lida pela API é igual à registrada pela etapa que a alterou, ou a diferença está listada
  - [ ] Data do último backup e do último ensaio de restauração anotadas, ou "não existe" com a decisão que segura
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada a desfazer: só leitura e registro.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E199 · Reconciliar o inventário: todo ID resolvido, bloqueado, adiado ou descartado com motivo

- **Rastreio:** todos os IDs da matriz
- **Onda / ordem:** Fechamento · depois de E191, E192, E193, E194, E195, E196, E197, E198 · não corre em paralelo
- **Objetivo de negócio:** Nenhum achado da auditoria termina o plano sem destino conhecido.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A regra do plano é: todo ID da auditoria tem etapa ou motivo de exclusão. No fim, a matriz e o CSV precisam mostrar o estado real de cada um, e não o estado de 31/12.
- **Escopo, fazer:**
  1. Percorrer a matriz: cada ID com estado final `resolvido (Exxx)`, `bloqueado: motivo`, `adiado` ou `descartado: motivo`.
  2. Percorrer o CSV: nenhuma etapa fica `pendente` ou `em andamento`.
  3. Conferir que cada decisão sem resposta tem as etapas bloqueadas marcadas com o número da decisão.
- **Escopo, NÃO fazer:** Não marcar como resolvido o que não tem PR e prova; não apagar linha da matriz.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] `grep -c ",pendente," plano_200_etapas.csv` → 0
  - [ ] Matriz: 0 linha com estado `aberto`, `parcial` ou `nv` sem etapa bloqueada ou motivo
  - [ ] Resolvidos + bloqueados + adiados + descartados = total de IDs da matriz
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E200 · Entregar ao dono o relatório final de cobertura

- **Rastreio:** todos os IDs da matriz
- **Onda / ordem:** Fechamento · depois de E199 · não corre em paralelo
- **Objetivo de negócio:** O dono recebe, em uma página, o que foi resolvido, o que ficou parado e por decisão de quem.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O plano nasceu da auditoria de 25/12 (nota 4,9 de 10). O relatório final diz quanto dela foi fechado, o que ficou bloqueado por decisão e o que apareceu fora de escopo.
- **Escopo, fazer:**
  1. Escrever `RELATORIO_FINAL.md` na pasta do plano: IDs resolvidos, bloqueados (com a decisão), adiados e descartados, com contagem.
  2. Listar as decisões ainda sem resposta e o que cada uma segura.
  3. Listar os achados da seção 9 e recomendar a próxima leva.
- **Escopo, NÃO fazer:** Não arredondar contagem; não omitir etapa bloqueada ou revertida.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/RELATORIO_FINAL.md (novo)`
- **Checklist de conclusão:**
  - [ ] Arquivo `docs/plano-execucao-2026-12-25/RELATORIO_FINAL.md` existe na `main`
  - [ ] As contagens do relatório batem com a matriz e com o CSV (mesmos totais)
  - [ ] Toda etapa bloqueada ou revertida aparece com a decisão ou o motivo
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] CSV atualizado com o status desta etapa
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
