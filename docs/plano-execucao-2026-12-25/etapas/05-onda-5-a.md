# Onda 5: Base: esteira, testes com papel real, ambiente de teste e volta de versão (parte 1 de 5): E082 a E088

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E082 · Rodar o build de produção no CI, alinhar o Node e servir os testes HTTP a partir do build

- **Rastreio:** CICD-03
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E084, E086, E089, E090, E091, E095
- **Objetivo de negócio:** Erro que só existe no pacote de produção deixa o CI vermelho na PR, em vez de aparecer na publicação.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Nenhum workflow roda build: a busca por `build` em `.github/workflows` só acha comentários. `ci.yml:26` e `deploy-producao.yml:68` usam Node 22; a auditoria registra produção em 24.x (⚠ confirmar no painel). Não há `engines` nem `.nvmrc`. Já houve erro só de produção (`src/lib/env-single-source.test.ts:6-16`). `.github/workflows/ci.yml:88-100` sobe `npx vite dev --port 8080` e 8 suítes fazem `fetch` nele (`AGENTS.md:188-194`). O endereço já vem de `SERVER_BASE` (`src/lib/contract-test-server.ts:7`, PRs #182 e #186). O build usa `@lovable.dev/vite-tanstack-config` (`vite.config.ts:7`); o comando que serve o build localmente é ⚠ confirmar.
- **Escopo, fazer:**
  1. Conferir no painel ou na API da Vercel a versão de Node do projeto e anotar na PR.
  2. Em `ci.yml`, acrescentar o passo `npm run build` depois do passo do banco descartável (usa as `VITE_*` exportadas em `:82-83`).
  3. Trocar `node-version` para a versão conferida em `.github/workflows/ci.yml:26` e `.github/workflows/deploy-producao.yml:68` e declarar `engines.node` no `package.json`.
  4. Descobrir e documentar na PR como servir o resultado de `npm run build` localmente (`npm run preview` ou o servidor gerado pelo preset).
  5. Em `ci.yml`, trocar o passo "Subir o dev server" por subir o servidor buildado e exportar `TEST_BASE_URL`.
  6. Rodar a suíte; ajustar só os tetos calibrados em dev (`src/lib/performance-budget.test.ts:20-36`), com o número medido no comentário.
  7. Atualizar `AGENTS.md:188-208` com o novo jeito de rodar as 8 suítes.
- **Escopo, NÃO fazer:** Não trocar o servidor dos testes HTTP nesta PR (etapa seguinte); não mexer em `vite.config.ts`. Não afrouxar asserção para passar: diferença entre dev e build vira achado anotado na PR.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `.github/workflows/deploy-producao.yml`; `package.json`; `src/lib/performance-budget.test.ts`; `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'npm run build' .github/workflows/ci.yml` → 1 linha
  - [ ] Commit de prova com erro que passa em `tsc` e `eslint` e quebra o `vite build` → CI vermelho no passo de build (reverter depois)
  - [ ] `node -p "require('./package.json').engines.node"` → faixa que inclui a versão do painel da Vercel
  - [ ] `rg -n 'vite dev' .github/workflows/ci.yml` → 0 linhas
  - [ ] Log do passo "Testes" na PR → mesmo total de testes da `main`, com `TEST_BASE_URL` no servidor buildado
  - [ ] `curl -s -o /dev/null -w '%{http_code}' $TEST_BASE_URL/sitemap.xml` no runner → 200
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E082)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o commit; o CI volta ao que era / Reverter o commit: o CI volta a usar `vite dev`.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E083 · Fazer a publicação de produção depender do CI verde no mesmo commit

- **Rastreio:** CICD-04
- **Onda / ordem:** Onda 5 · depois de E014 · paralelizável com E084, E089, E090, E091, E092, E093
- **Objetivo de negócio:** Com teste quebrado na `main`, nada vai ao ar: o cliente não recebe versão que o CI reprovou.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D12 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `ci.yml:3-7` e `deploy-producao.yml:8-11` disparam juntos no push, sem `needs` nem `workflow_run`. A integração Git da Vercel publica sozinha a cada merge (`docs/ROADMAP.md:1401`); o workflow só entra pelo CLI quando ela falha (`deploy-producao.yml:40-60`). O token permanente da Vercel segue pendente (`docs/ROADMAP.md:390-392`).
- **Escopo, fazer:**
  1. Trocar o gatilho de `.github/workflows/deploy-producao.yml` para `workflow_run` do `CI` com `conclusion == 'success'` na `main`, mantendo `workflow_dispatch`.
  2. Usar `github.event.workflow_run.head_sha` onde hoje se usa `GITHUB_SHA` e atualizar `docs/OPERACAO.md:93-98`.
  3. Depois do sim do dono e com o token permanente no segredo: desligar a publicação automática de produção da integração Git, mantendo as prévias de PR.
- **Escopo, NÃO fazer:** Não desligar a integração Git antes de existir token permanente: o site ficaria sem nenhum caminho de publicação.
- **Arquivos/objetos esperados:** `.github/workflows/deploy-producao.yml`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'workflow_run' .github/workflows/deploy-producao.yml` → gatilho presente; `rg -n '^  push:' .github/workflows/deploy-producao.yml` → 0 linhas
  - [ ] Run do `CI` com `conclusion=failure` na `main` → nenhum run de `Deploy de produção` para o mesmo SHA
  - [ ] API da Vercel → 0 deployment de produção criado para o SHA do run vermelho
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Commit com CI vermelho na `main` não gera deployment de produção na Vercel
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E083)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o workflow e religar a publicação automática no painel da Vercel.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E084 · Ligar `strict` e incluir administradores na proteção da `main`

- **Rastreio:** CICD-04
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E082, E083, E085, E086, E087, E088
- **Objetivo de negócio:** Duas PRs verdes em separado deixam de poder quebrar juntas, e a regra passa a valer para todas as contas.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A proteção da `main` tem 1 check obrigatório ("Typecheck, lint e testes", `.github/workflows/ci.yml:18`), `strict=false`, sem revisão exigida e administradores isentos (auditoria, CICD-04 e checklist da dimensão 5; conferido de novo pela API em 31/12).
- **Escopo, fazer:**
  1. Ler a proteção atual com `gh api repos/<dono>/<repo>/branches/main/protection` e guardar o JSON na issue da etapa.
  2. Depois do sim do dono, ligar `required_status_checks.strict=true` e `enforce_admins=true`, mantendo o check atual.
  3. Registrar em `CONTRIBUTING.md` que a PR precisa estar atualizada com a `main` antes do merge.
- **Escopo, NÃO fazer:** Não exigir revisão de code owner aqui (etapa de OPS-01); não remover o check obrigatório existente.
- **Arquivos/objetos esperados:** `CONTRIBUTING.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `gh api .../branches/main/protection --jq '.required_status_checks.strict'` → `true`
  - [ ] `gh api .../branches/main/protection --jq '.enforce_admins.enabled'` → `true`
  - [ ] PR de ensaio desatualizada em relação à `main` → merge bloqueado até atualizar a branch
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E084)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Regravar pela API o JSON guardado no passo 1.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E085 · Fazer o smoke exigir o commit certo no ar e marcar a publicação com tag de versão

- **Rastreio:** CICD-05, OPS-05, OBS-CICD-02
- **Onda / ordem:** Onda 5 · depois de E055, E014, E006 · paralelizável com E084, E086, E089, E090, E091, E092
- **Objetivo de negócio:** O job só fica verde com o código novo no ar, e cada publicação confirmada ganha um nome para onde voltar.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O smoke de `.github/workflows/deploy-producao.yml:166` só exige `200` e `"db":"ok"`: a versão antiga responde igual. Não há tag de versão, `CHANGELOG` nem `version` no `package.json` (`:2`); as tags do remoto são só `arquivo/` e `backup/` (`AGENTS.md:24-53`). O workflow tem `contents: read` (`:17-19`).
- **Escopo, fazer:**
  1. No passo de `:157-183`, extrair `commit` do JSON e falhar se for diferente do SHA publicado, com as mesmas 6 tentativas de hoje.
  2. Depois do smoke verde, criar a tag `vAAAA.MM.DD` (sufixo `.N` se já houver no dia) e a release com `gh release create --generate-notes`.
  3. Subir a permissão desse workflow para `contents: write` e documentar em `AGENTS.md` que `v*` é tag de versão, distinta de `arquivo/`.
- **Escopo, NÃO fazer:** Não criar tag quando o smoke falhar; não tocar nas tags `arquivo/` e `backup/` existentes.
- **Arquivos/objetos esperados:** `.github/workflows/deploy-producao.yml`; `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Script do passo rodado local com JSON fixo de commit antigo → sai 1 com a mensagem de commit divergente
  - [ ] Após publicação real: `git ls-remote --tags origin 'v*'` → 1 tag nova no SHA devolvido pelo `/health`
  - [ ] `gh release view <tag>` → notas listando as PRs desde a tag anterior
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `commit` de `/api/public/health` em produção = SHA apontado pela tag `v*` mais recente
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E085)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o workflow; apagar a tag e a release criadas no ensaio.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E086 · Ficar com um lockfile só (npm) e corrigir a instrução de instalação

- **Rastreio:** CICD-06, MAN-01
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E082, E084, E085, E087, E088, E089
- **Objetivo de negócio:** Quem instala o projeto passa a rodar as mesmas versões que o CI e a produção testaram.
- **Tipo:** limpeza · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D16 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `package-lock.json` e `bun.lock` travam versões diferentes em 46 das 74 dependências diretas. CI (`.github/workflows/ci.yml:35`) e Vercel instalam com npm; `docs/OPERACAO.md:5` diz que o `bun.lock` é o verdadeiro. O último commit do editor Lovable é de 28/08/2026 (`0dd6058`); depois disso só PRs de agente tocaram o `bun.lock` (até 06/12).
- **Escopo, fazer:**
  1. Remover `bun.lock` e `bunfig.toml` do repositório.
  2. Corrigir `docs/OPERACAO.md:5` e `:10-12`: o lock é o `package-lock.json` e a instalação é `npm ci`.
  3. Em `scripts/check-lockfile.mjs`, falhar se existir `bun.lock` na raiz, com mensagem que explica o motivo.
- **Escopo, NÃO fazer:** Não regerar o `package-lock.json`; a frase do `--legacy-peer-deps` (`OPERACAO.md:6-8`) é MAN-05, de outra área.
- **Arquivos/objetos esperados:** `bun.lock`; `bunfig.toml`; `docs/OPERACAO.md`; `scripts/check-lockfile.mjs`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `ls bun.lock bunfig.toml` → os dois não existem
  - [ ] `node scripts/check-lockfile.mjs` → sai 0; com um `bun.lock` vazio criado na raiz → sai 1
  - [ ] `rg -n 'lockfile de verdade' docs/OPERACAO.md` → 0 linhas
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E086)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída de `npx tsc --noEmit`, `npx eslint .` e `npm run build`.
- **Rollback:** Reverter o commit: os dois arquivos voltam do histórico.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E087 · Versionar a regra do Ignored Build Step e corrigir o pathspec do vigia de branches

- **Rastreio:** CICD-07, CICD-10
- **Onda / ordem:** Onda 5 · depois de E014 · paralelizável com E084, E086, E089, E090, E091, E092
- **Objetivo de negócio:** A regra que evita gastar publicação com commit só de documentação não se perde quando o job é morto no meio.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O passo "Publicar" lê `commandForIgnoringBuildStep` da API (`.github/workflows/deploy-producao.yml:125-126`), grava vazio (`:127-129`) e restaura o valor LIDO no `trap EXIT` (`:130-136`). Falha na restauração vira `::warning::` (`:134`) e a execução seguinte lê vazio e restaura vazio. A regra vigente só está em prosa (`AGENTS.md:86-99`). `scripts/vigia-branches.mjs:69` passa `"!:docs"` ao `git diff --name-only`; as linhas `:70-71` usam a grafia certa (`":!*.md"`, `":!graphify-out"`). Com a grafia atual, `docs/x.txt` conta como código (reproduzido na auditoria e na revalidação). O script roda todo dia por `.github/workflows/vigia-branches.yml:47`.
- **Escopo, fazer:**
  1. Ler pela API o valor atual do campo e gravá-lo em `scripts/vercel-ignored-build-step.sh`, testado com pares reais de commits (`AGENTS.md:96-99`).
  2. No workflow, restaurar sempre o conteúdo desse arquivo, nunca o valor lido.
  3. Trocar o `::warning::` de `:134` por `::error::` com `exit 1` quando a restauração falhar.
  4. Trocar `"!:docs"` por `":!docs"` em `scripts/vigia-branches.mjs:69`.
  5. Reproduzir em repositório temporário: branch que só altera `docs/x.txt` → `arquivosDeCodigo` devolve lista vazia.
- **Escopo, NÃO fazer:** Não remover o par apaga/restaura (`AGENTS.md:91-94`); não inverter a saída: `exit 0` pula o build. Não alterar os outros critérios do vigia (PR aberta, comparação por blob).
- **Arquivos/objetos esperados:** `.github/workflows/deploy-producao.yml`; `scripts/vercel-ignored-build-step.sh (novo)`; `AGENTS.md`; `scripts/vigia-branches.mjs`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'vercel-ignored-build-step.sh' .github/workflows/deploy-producao.yml` → ≥ 1 linha, dentro da função `restaura`
  - [ ] Com commit só de `docs/`, o comando do arquivo sai 0; com commit em `src/`, sai 1
  - [ ] Ensaio: cancelar o job no meio do passo e rodar de novo → a API da Vercel devolve o campo igual ao arquivo
  - [ ] `rg -n '"!:docs"' scripts/vigia-branches.mjs` → 0 linhas
  - [ ] Em repositório temporário, `git diff --name-only main...b -- . ':!docs' ':!*.md'` com só `docs/x.txt` alterado → saída vazia
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `commandForIgnoringBuildStep` do projeto na Vercel = conteúdo do arquivo versionado depois de um deploy pelo CLI
  - [ ] Em produção: A issue seguinte da vigia não marca como "toca código" uma branch que só altera `docs/`
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E087)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o workflow; regravar o campo no painel da Vercel com o conteúdo do arquivo / Reverter a linha.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E088 · Fixar as actions por SHA em major com Node 24 e rodar `npm audit` no CI

- **Rastreio:** CICD-08, CICD-09
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E084, E086, E089, E090, E091, E092
- **Objetivo de negócio:** Uma action trocada na origem ou uma dependência com falha grave conhecida deixam de entrar sem aviso.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 6 referências por tag móvel em `.github/workflows`: `checkout@v4` (`ci.yml:22`, `deploy-producao.yml:62`, `vigia-branches.yml:38`), `setup-node@v4` (`ci.yml:24`, `deploy-producao.yml:65`) e `supabase/setup-cli@v1` (`ci.yml:48`). As duas primeiras miram Node 20 e rodam no job do `VERCEL_TOKEN`. `ci.yml:35` usa `--no-audit`.
- **Escopo, fazer:**
  1. Trocar as 6 referências pelo SHA completo da major atual que roda em Node 24, com a versão em comentário ao lado (⚠ confirmar a major no repositório de cada action).
  2. Acrescentar ao `ci.yml`, depois da instalação, o passo `npm audit --omit=dev --audit-level=high`.
  3. Se o audit já sair vermelho, listar os pacotes na PR e apontar para a atualização de dependências (SEG-04, outra área) antes do merge.
- **Escopo, NÃO fazer:** Não ligar Dependabot, secret scanning nem CodeQL aqui (SEG-03, outra área); não usar `npm audit fix --force`.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `.github/workflows/deploy-producao.yml`; `.github/workflows/vigia-branches.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'uses: .*@v[0-9]' .github/workflows` → 0 linhas
  - [ ] `rg -n 'uses: .*@[0-9a-f]{40}' .github/workflows` → 6 linhas
  - [ ] `npm audit --omit=dev --audit-level=high` → sai 0
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E088)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o commit dos 3 workflows.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
