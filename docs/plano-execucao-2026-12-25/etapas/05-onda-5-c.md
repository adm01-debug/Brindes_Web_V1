# Onda 5: Base: esteira, testes com papel real, ambiente de teste e volta de versão (parte 3 de 5): E097 a E103

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E097 · Escrever o roteiro de volta de versão (com BLOCKED e pausa) e ensaiar a volta cronometrada

- **Rastreio:** OPER-01, OBS-OPS-02
- **Onda / ordem:** Onda 5 · depois de E055, E006 · paralelizável com E092, E093, E094, E095, E096, E099
- **Objetivo de negócio:** Quem estiver de plantão sabe voltar o site para a versão anterior em minutos, sem descobrir o caminho no meio do incidente.
- **Tipo:** processo · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A busca por `rollback|promote` em `docs/OPERACAO.md` não acha nada; o documento só cobre deploy pelo CLI em rate limit (`:70-110`). A regra para 503 com `X-Vercel-Error: DEPLOYMENT_PAUSED` está só em `docs/ROADMAP.md:1478-1497`. A volta de versão não desfaz migration (OPER-02). A volta de versão nunca foi ensaiada (OPER-01). O aceite da auditoria é um ensaio registrado em menos de 5 min, feito depois que a publicação voltar a funcionar. Em 31/12 a produção responde 503 por pausa da conta e a última publicação `READY` é de 27/12. O `commit` do `/health` distingue as versões.
- **Escopo, fazer:**
  1. Criar a seção "Voltar versão": pelo painel (promover a última publicação `READY`) e pelo CLI (`vercel rollback` e `vercel promote`, ⚠ confirmar a sintaxe na 59.5.0).
  2. Listar o que a volta NÃO desfaz: migrations aplicadas, dados gravados e variáveis de ambiente; apontar para o bloco de volta de cada migration.
  3. Trazer do ROADMAP a regra de `DEPLOYMENT_PAUSED` e acrescentar o caso de publicação `BLOCKED`: é conta ou painel, não código.
  4. Deixar "tempo medido" e "data do último ensaio" marcados como pendentes do ensaio.
  5. Com o sim do dono e em horário combinado, promover a publicação `READY` anterior pelo painel e medir o tempo até o `/health` devolver o commit antigo.
  6. Voltar para a publicação mais recente pelo CLI e medir de novo.
  7. Registrar em `docs/OPERACAO.md` a data, os 2 tempos e todo passo que o roteiro não previa.
- **Escopo, NÃO fazer:** Não executar rollback em produção nesta etapa; não reescrever as outras seções (o runbook único é de outra área). Não ensaiar com migration pendente de aplicar nem em dia de campanha; não apagar publicação.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -niE 'rollback|promote' docs/OPERACAO.md` → ≥ 2 linhas
  - [ ] `rg -n 'DEPLOYMENT_PAUSED|BLOCKED' docs/OPERACAO.md` → ≥ 2 linhas
  - [ ] A seção traz a lista "o que a volta não desfaz" com migrations e dados
  - [ ] Registro em `docs/OPERACAO.md` com a data e os 2 tempos, ambos abaixo de 5 min
  - [ ] Ao fim, `GET /api/public/health` em produção → 200 com o `commit` da publicação mais recente
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Depois do ensaio, a produção serve a publicação mais recente (`/api/public/health` 200 com `db: ok`)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E097)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Reverter o commit do documento / Promover de novo a publicação mais recente pelo painel da Vercel.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E098 · Exigir em toda migration nova um cabeçalho com o SQL de volta ou a frase "sem volta"

- **Rastreio:** BD-03, OPER-02
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E092, E093, E094, E095, E096, E102
- **Objetivo de negócio:** Quando uma mudança de banco der errado, o caminho de volta já está escrito, em vez de improvisado no incidente.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Das 180 migrations, só as mais recentes citam volta, em texto livre (ex.: `20261226210000_pausa_rotinas_de_expurgo.sql:4-10`; `scripts/sql/ensaio-salvar-produto/volta.sql`). Nenhuma regra em `AGENTS.md`, `CONTRIBUTING.md` ou `src/lib/schema-guards.test.ts` cobra o cabeçalho. `docs/OPERACAO.md:49-59` lista 5 passos, nenhum sobre volta.
- **Escopo, fazer:**
  1. Definir o formato: bloco de comentário iniciado por `-- VOLTA:` com o SQL, ou a linha `-- VOLTA: sem volta` com o motivo.
  2. Em `schema-guards.test.ts`, reprovar toda migration com timestamp posterior a `20261227240000` (a última de hoje) que não tenha o bloco.
  3. Escrever a regra em `CONTRIBUTING.md` e em `docs/OPERACAO.md:49-59`, junto com: migration destrutiva só em PR posterior à publicação do código compatível.
- **Escopo, NÃO fazer:** Não editar as 180 migrations antigas; não aceitar o bloco vazio.
- **Arquivos/objetos esperados:** `src/lib/schema-guards.test.ts`; `CONTRIBUTING.md`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa com a pasta atual
  - [ ] Com um arquivo de prova `20270101000000_x.sql` sem `-- VOLTA:` → o teste falha citando o arquivo
  - [ ] Com `-- VOLTA: sem volta (motivo)` no arquivo de prova → passa
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E098)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Reverter o commit; a regra deixa de ser cobrada.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E099 · Exigir aprovação de outra conta em banco, CI e integrações, com roteiro fixo de revisão

- **Rastreio:** OPS-01
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E095, E096, E097, E100, E101, E102
- **Objetivo de negócio:** Um engano de agente em banco ou publicação passa por um segundo par de olhos antes de chegar ao cliente.
- **Tipo:** processo · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D13 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `.github/CODEOWNERS:3-9` (PR #153) aponta tudo para a conta que também assina os commits: nenhuma revisão é de conta diferente. A proteção da `main` não exige revisão. `docs/SEGURANCA.md:145-153` autoriza o agente a mesclar a própria PR. Depois do CODEOWNERS entraram PRs de migration mescladas pela mesma conta.
- **Escopo, fazer:**
  1. No CODEOWNERS, tirar a linha `*` e pôr a conta revisora em `/supabase/migrations/`, `/.github/`, `/src/integrations/` e `/src/server.ts`.
  2. Criar `docs/REVISAO.md` com o roteiro fixo do revisor: RLS, dado pessoal, volta e teste nos dois lados.
  3. Ajustar `docs/SEGURANCA.md:145-153`: nessas 4 áreas o autor não mescla a própria PR.
  4. Depois do sim do dono, ligar na proteção da `main` 1 aprovação com revisão de code owner.
- **Escopo, NÃO fazer:** Não exigir revisão para toda PR (linha `*`): travaria correção de tela; não usar a conta autora como revisora.
- **Arquivos/objetos esperados:** `.github/CODEOWNERS`; `docs/REVISAO.md (novo)`; `docs/SEGURANCA.md`; `CONTRIBUTING.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `gh api .../branches/main/protection --jq '.required_pull_request_reviews.require_code_owner_reviews'` → `true`
  - [ ] PR de ensaio que altera arquivo em `supabase/migrations/` → merge bloqueado até a aprovação da conta revisora
  - [ ] PR de ensaio que altera só `src/components/` → merge liberado com o check verde
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E099)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Desligar a exigência na proteção da `main` e reverter o CODEOWNERS.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E100 · Agendar cópia diária cifrada do banco e dos 4 buckets em armazenamento privado fora da Supabase

- **Rastreio:** INF-01
- **Onda / ordem:** Onda 5 · depois de E002 · paralelizável com E094, E095, E096, E099, E102, E106
- **Objetivo de negócio:** Um erro de migration ou de limpeza deixa de poder apagar pedidos e fotos sem volta.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D08 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Ação P0 da auditoria (linhas 562-564): sem backup diário, agendar pg_dump cifrado para armazenamento privado e copiar também os 4 buckets. Nunca como artefato do Actions: o repositório é público. Onde roda (plano pago, servidor da empresa ou os dois) é a decisão D08.
- **Escopo, fazer:**
  1. Escrever o script de cópia: pg_dump do banco cifrado com chave do dono, mais a cópia dos 4 buckets, com nome datado.
  2. Agendar a execução diária no local escolhido na decisão, com credencial lida de cofre e nunca do repositório.
  3. Definir a retenção das cópias e um aviso para quando a cópia do dia não existir.
  4. Documentar em docs/OPERACAO.md onde roda, onde guarda e como conferir.
- **Escopo, NÃO fazer:** Não subir dump como artefato do GitHub Actions nem para bucket público; não gravar senha do banco em workflow.
- **Arquivos/objetos esperados:** `scripts/backup-banco-e-buckets.sh (novo)`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Armazenamento privado lista 1 arquivo cifrado com a data do dia e tamanho maior que zero
  - [ ] Sem a chave o arquivo não abre; com a chave, pg_restore --list mostra companies, products, leads e messages
  - [ ] Cópia dos buckets: número de objetos igual a SELECT count(*) FROM storage.objects
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: No dia seguinte existe nova cópia datada, criada pelo agendamento sem ação manual
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E100)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Desligar o agendamento; apagar as cópias só com o sim do dono.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E101 · Ensaiar a restauração do backup em projeto vazio e registrar a data em OPERACAO.md

- **Rastreio:** INF-01
- **Onda / ordem:** Onda 5 · depois de E002 · paralelizável com E095, E096, E099, E102, E106, E107
- **Objetivo de negócio:** Provar que pedidos e catálogo voltam de verdade, antes de precisar.
- **Tipo:** processo · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Aceite da auditoria (linha 564): restauração em projeto vazio com contagem igual em companies, products, leads e messages, e data registrada em docs/OPERACAO.md. BD-02 e DOC-02, de outras áreas, fecham com esta etapa. A cópia contém dado pessoal de clientes: tratar como produção. Se não houver backup, fazer antes a cópia externa.
- **Escopo, fazer:**
  1. Restaurar a cópia mais recente (backup do plano ou cópia externa) em projeto ou Postgres vazio e privado.
  2. Comparar count(*) de companies, products, leads e messages entre produção e a cópia restaurada.
  3. Registrar em docs/OPERACAO.md: data, origem da cópia, tempo gasto, contagens e o passo a passo usado.
  4. Apagar o ambiente restaurado ao final, com o sim do dono.
- **Escopo, NÃO fazer:** Não restaurar por cima de produção; não deixar a cópia restaurada acessível nem usá-la como ambiente de teste.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Contagem igual nas 4 tabelas (companies, products, leads, messages) entre produção e restauração, no mesmo horário de corte
  - [ ] rg -n "Restauração ensaiada em" docs/OPERACAO.md → 1 linha com data e tempo gasto
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Na data do ensaio, o backup ou a cópia externa mais recente tem menos de 24 h
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E101)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Apagar o projeto ou banco usado no ensaio.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E102 · Travar a suíte de testes para não rodar contra o banco de produção fora do CI

- **Rastreio:** INF-02
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E099, E100, E101, E103, E104, E105
- **Objetivo de negócio:** Quem roda os testes na própria máquina deixa de consultar e de tentar gravar no banco real.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** INF-02: o .env versionado aponta para produção e src/lib/rls-contract.test.ts:29-38 cai nele fora do CI; as linhas 112-125 tentam INSERT em user_roles. O isolamento só existe no CI (.github/workflows/ci.yml:43-47). rg "apontando para produ|process.env.CI" src → 0. A auditoria dá a trava pronta (linhas 571-575).
- **Escopo, fazer:**
  1. Em rls-contract.test.ts, antes de qualquer fetch: fora do CI e com a URL contendo o ref de produção (supabase/config.toml:1), abortar com 'suíte apontando para produção'.
  2. Permitir o uso local só com RLS_TEST_SUPABASE_URL apontando para outro banco.
  3. Registrar a regra em AGENTS.md, na seção 'Rodar os testes localmente exige o dev server'.
- **Escopo, NÃO fazer:** Não remover o .env versionado (o Lovable o gerencia) nem mudar o passo do CI que sobe o banco local.
- **Arquivos/objetos esperados:** `src/lib/rls-contract.test.ts`; `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Sem CI e com o .env do repositório: npx vitest run src/lib/rls-contract.test.ts → falha com 'suíte apontando para produção'
  - [ ] No CI, com o banco local: npx vitest run src/lib/rls-contract.test.ts → passa como hoje
  - [ ] rg -n "apontando para produção" src/lib/rls-contract.test.ts → 1 ocorrência
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E102)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Reverter o PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E103 · Criar o projeto Supabase de teste e montar o banco só com as migrations do repositório

- **Rastreio:** INF-02
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E099, E102, E106, E107, E108, E109
- **Objetivo de negócio:** Prévia de PR e desenvolvimento ganham um banco próprio, sem risco para pedidos e cadastros reais.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D09 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** INF-02: só existe o ambiente de produção; vite dev e a prévia de PR herdam o .env versionado, que aponta para o banco real. O schema sobe do zero no CI a cada PR (180 arquivos em supabase/migrations), então o projeto de teste pode nascer igual. Custo e limite de projetos do plano: decisão D09.
- **Escopo, fazer:**
  1. Dono: criar o projeto de teste na organização da Supabase e informar só o ref e a chave pública.
  2. Aplicar as migrations em ordem com ON_ERROR_STOP=1, com pg_cron, pg_net e Vault como em produção. ⚠ confirmar as extensões
  3. Conferir os 4 buckets e criar uma conta de teste por papel (comprador, vendedor, admin), sem copiar dado de produção.
  4. Registrar o ref de teste e o uso em docs/OPERACAO.md, tabela 'Ambientes e credenciais'.
- **Escopo, NÃO fazer:** Não copiar dados reais para o projeto de teste; não gravar a chave secreta dele no repositório.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] RLS_TEST_SUPABASE_URL=<projeto de teste> npx vitest run src/lib/rls-contract.test.ts → passa
  - [ ] GET <url de teste>/rest/v1/categories com a chave pública de teste → 200
  - [ ] rg -n -i "projeto de teste" docs/OPERACAO.md → linha com o ref de teste e a data
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Produção intacta: count(*) de companies e de products igual antes e depois da etapa
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E103)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Pausar ou apagar o projeto de teste no painel.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
