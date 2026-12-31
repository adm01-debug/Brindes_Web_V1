# Onda 5: Base: esteira, testes com papel real, ambiente de teste e volta de versão (parte 4 de 5): E104 a E110

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E104 · Apontar as prévias de PR e o desenvolvimento da Vercel para o projeto Supabase de teste

- **Rastreio:** INF-02
- **Onda / ordem:** Onda 5 · depois de E103, E006 · paralelizável com E099, E102, E106, E107, E108, E109
- **Objetivo de negócio:** Testar um formulário numa prévia deixa de gravar pedido no banco real.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D09 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** INF-02: a prévia de PR vem da integração Git e usa o banco de produção porque herda o .env versionado. A ação da auditoria (linhas 570-575) pede variáveis próprias para prévia e trabalho local, e tirar o .env de produção do versionamento se o Lovable permitir (o projeto é ligado ao Lovable: AGENTS.md:13-22).
- **Escopo, fazer:**
  1. Dono: nos ambientes Preview e Development da Vercel, gravar SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, os dois VITE_ e SUPABASE_SECRET_KEY do projeto de teste.
  2. Abrir uma PR de teste e ver no HTML da prévia qual host da Supabase aparece. ⚠ confirmar que a variável da Vercel vence o .env no build
  3. Documentar em docs/OPERACAO.md como rodar local contra o projeto de teste (.env.local, já ignorado pelo git).
- **Escopo, NÃO fazer:** Não alterar as variáveis do ambiente Production; não apagar o .env versionado sem confirmar o efeito no Lovable.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`; `.env (só leitura)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] HTML da prévia de uma PR contém o host do projeto de teste e não contém o ref de produção
  - [ ] Formulário de contato enviado na prévia: 1 lead novo no projeto de teste e 0 em produção (count antes e depois)
  - [ ] HTML de https://brindes-web-v1.vercel.app/ continua com o host de produção
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: GET /api/public/health em produção → 200 com "db":"ok" depois da mudança das variáveis de prévia
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E104)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Apagar as variáveis de Preview e Development: a prévia volta a herdar o .env.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E105 · Aplicar o plano ou time de hospedagem escolhido e provar 7 dias sem publicação bloqueada

- **Rastreio:** INF-04, CICD-01, RM-0.6, RM-10-PAUSA-2812
- **Onda / ordem:** Onda 5 · depois de E006 · paralelizável com E102, E106, E107, E108, E109, E110
- **Objetivo de negócio:** O site deixa de depender de um plano que já o parou quatro vezes em dezembro.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D01 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** INF-04: limite de publicação em 09/12 (docs/OPERACAO.md:70-75), pausa em 14/12, 12 bloqueios em 24-25/12 e nova pausa em 28/12 (docs/ROADMAP.md:1478-1502). O item 0.6 mantém o aviso do limite do plano Hobby (ROADMAP.md:42). A API só devolve BLOCKED; o motivo fica no painel. Aceite da auditoria: 7 dias sem BLOCKED.
- **Escopo, fazer:**
  1. Com o motivo registrado em E006, executar a opção escolhida na decisão D01 (plano, time ou limite de gasto).
  2. Conferir que a integração Git segue ligada ao projeto e que a regra do Ignored Build Step continua a mesma (AGENTS.md:70-99).
  3. Por 7 dias, listar pela API as publicações de produção e anotar estado e SHA de cada uma.
  4. Atualizar docs/ROADMAP.md (item 0.6) e docs/OPERACAO.md:70-75 com o plano vigente e a data.
- **Escopo, NÃO fazer:** Não trocar de provedor nem mexer em deploy-producao.yml (CICD-02 e CICD-04 são de outra área).
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] API da Vercel, 7 dias seguidos: 0 publicação de produção com state BLOCKED
  - [ ] curl -s -i https://brindes-web-v1.vercel.app/ em cada um dos 7 dias → 200 e sem X-Vercel-Error
  - [ ] rg -n "Plano vigente" docs/ROADMAP.md → 1 linha no item 0.6 com o plano e a data da mudança
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: No 7º dia: última publicação de produção READY com o SHA do HEAD da main
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E105)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Voltar ao plano anterior no painel de faturamento da Vercel.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E106 · Subir vite e vitest para a versão corrigida e rodar npm audit fix sem --force

- **Rastreio:** SEG-04
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E102, E103, E104, E105, E107, E108
- **Objetivo de negócio:** Quem desenvolve e a esteira de publicação deixam de rodar com 4 pacotes de falha crítica conhecida.
- **Tipo:** ci · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-04: npm audit sobre o package-lock.json deu 22 pacotes vulneráveis (4 críticos, 7 altos, 11 moderados); críticos: vite 8.1.4 e vitest, diretos, mais tinypool e shell-quote. package.json:94-95 pede vite ^8.0.16 e vitest ^3; o lockfile não mudou desde a auditoria. O CI instala com npm ci --no-audit (ci.yml:35).
- **Escopo, fazer:**
  1. Rodar npm audit e anotar a contagem inicial; subir vite e vitest para a versão corrigida da mesma linha (8.x e 3.x).
  2. Rodar npm audit fix sem --force e conferir com node scripts/check-lockfile.mjs.
  3. Rodar npm run build, npx tsc --noEmit e a suíte com o dev server no ar; registrar na PR o que sobrou e por quê.
- **Escopo, NÃO fazer:** Não usar --force nem trocar de versão maior; não mexer em bun.lock (CICD-06) nem pôr npm audit no CI (CICD-08).
- **Arquivos/objetos esperados:** `package.json`; `package-lock.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] npm audit --audit-level=high → exit 0 (0 crítico e 0 alto)
  - [ ] npm run build → exit 0
  - [ ] node scripts/check-lockfile.mjs → exit 0
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Publicação seguinte ao merge fica READY e /api/public/health responde 200
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E106)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o PR restaura package.json e package-lock.json.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E107 · Versionar a consulta de privilégios por papel e comparar no CI com o resultado esperado

- **Rastreio:** AUTZ-06
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E104, E105, E106, E108, E109, E110
- **Objetivo de negócio:** Qualquer permissão nova dada a visitante ou conta comum aparece como diferença no CI antes de chegar ao banco real.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Não há `ALTER DEFAULT PRIVILEGES` nas migrations: a escrita de `authenticated` vem do padrão da plataforma (`supabase/migrations/20261227150000_*.sql:51-53`). A única revogação em massa é `20261210150000_revoga_write_anon.sql`, só para `anon`. O aceite de AUTZ-06 pede a consulta de privilégios versionada como teste (auditoria :222).
- **Escopo, fazer:**
  1. Criar `scripts/sql/privilegios/consulta.sql`: tabela × papel (`anon`, `authenticated`) × privilégio, mais funções com EXECUTE para esses papéis, em ordem estável.
  2. Gerar `scripts/sql/privilegios/esperado.txt` no banco local montado pelas migrations (fotografia de hoje, sem mudar nada).
  3. Em `.github/workflows/ci.yml`, depois do passo 'Banco descartável a partir das migrations', rodar a consulta com `psql` na porta 54522 e `diff` contra o esperado.
  4. Anotar em `scripts/sql/privilegios/em-uso.md` quais tabelas e operações cada papel usa de fato em `src/` (base de E178).
- **Escopo, NÃO fazer:** Não revogar nada nesta etapa; a PR mexe em `.github/` e fica aberta para o dono (`.github/CODEOWNERS`).
- **Arquivos/objetos esperados:** `scripts/sql/privilegios/consulta.sql (novo)`; `scripts/sql/privilegios/esperado.txt (novo)`; `scripts/sql/privilegios/em-uso.md (novo)`; `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, o passo novo termina com `diff` vazio
  - [ ] Com um `GRANT DELETE ON public.leads TO anon` acrescentado só localmente, o `diff` acusa a linha (saída colada na PR, sem commitar o GRANT)
  - [ ] `wc -l < scripts/sql/privilegios/esperado.txt` → maior que 0
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E107)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter a PR; o CI volta a não comparar privilégios.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E108 · Trocar os console.* por log em JSON com rota, request_id e commit, travado por lint

- **Rastreio:** LOG-04
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E104, E105, E106, E107, E110, E111
- **Objetivo de negócio:** Cada erro registrado passa a dizer rota, requisição e versão, o que permite ligar a reclamação de um cliente ao que falhou.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** São 20 `console.*` em texto livre fora de testes (4 em `src/lib/fetch-retry.ts`, 2 em `src/server.ts`). O `cid` do retry sai só nas tentativas intermediárias (`fetch-retry.ts:108,177,190`); a falha final é lançada sem ele (`:117`, `:200`). Não existem `src/lib/log.ts`, regra `no-console` nem `x-request-id`.
- **Escopo, fazer:**
  1. Criar `src/lib/log.ts` com `log(level, event, {route, request_id, commit})` em JSON de uma linha, e teste
  2. Trocar os 20 `console.*` por `log(...)` e incluir o `cid` na falha final das duas funções de `fetch-retry.ts`
  3. Gerar `request_id` por requisição em `src/server.ts` e devolvê-lo no cabeçalho `x-request-id`
  4. Ligar `no-console` como erro em `eslint.config.js`, liberando só `src/lib/log.ts` e arquivos de teste
- **Escopo, NÃO fazer:** Não registrar e-mail, telefone, IP em claro nem corpo de formulário; não mudar texto mostrado ao visitante.
- **Arquivos/objetos esperados:** `src/lib/log.ts (novo)`; `src/lib/log.test.ts (novo)`; `src/lib/fetch-retry.ts`; `src/server.ts`; `src/start.ts`; `eslint.config.js`; `demais 11 arquivos de `rg -l "console\." src -g '!*.test.*'``
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "console\.(log|warn|error|info|debug)" src -g '!*.test.*' -g '!log.ts'` → 0 linhas
  - [ ] `npx eslint .` → 0 erros com a regra `no-console` ativa
  - [ ] `npx vitest run src/lib/log.test.ts` → a saída é JSON válido com `event`, `route` e `request_id`
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `curl -sI https://brindes-web-v1.vercel.app/` traz o cabeçalho `x-request-id`
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E108)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E109 · Registrar o erro de SSR e encaminhar os erros do servidor ao coletor, com rota e commit

- **Rastreio:** LOG-05, LOG-03
- **Onda / ordem:** Onda 5 · depois de E108, E057 · paralelizável com E104, E105, E107, E110, E112, E113
- **Objetivo de negócio:** Erro do servidor passa a chegar à equipe no mesmo lugar dos erros do navegador, em vez de sumir com o log da hospedagem.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D10 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `QueryCache.onError` só guarda o erro para decidir o status (`src/router.tsx:23-25`) e o ramo `text/html` de `src/server.ts:34-42` devolve o HTML sem log. Sete rotas com `errorComponent` próprio (ex.: `src/routes/categorias.tsx:68`, `ofertas.tsx:70`) não passam pelo boundary que registra. Depois das etapas anteriores o servidor registra erro em JSON por `src/lib/log.ts`, mas o registro fica só no log da Vercel, onde a auditoria mediu 0 registros em 24 h (LOG-06). A ação da auditoria pede coletor para servidor e navegador, com rota e versão, sem corpo de formulário nem e-mail.
- **Escopo, fazer:**
  1. Em `QueryCache.onError`, além de `captureSsrError`, chamar `log("error", ...)` com a rota
  2. No ramo `text/html` de `normalizeCatastrophicSsrResponse`, registrar o erro capturado antes de devolver 500 ou 503
  3. Estender `src/lib/ssr-status.test.ts` com um caso que falha se o ramo `text/html` não registrar
  4. Em `src/lib/log.ts`, encaminhar ao coletor todo registro de nível `error` feito no servidor, com rota, `request_id` e commit
  5. Ler o DSN de variável de ambiente do servidor; sem DSN o módulo segue só com o log
  6. Teste: com DSN falso, `log("error", ...)` chama o cliente do coletor uma vez; sem DSN, nenhuma
- **Escopo, NÃO fazer:** Não mudar a regra 500 x 503 nem remover os `errorComponent` próprios (SEG-11 é de outra área). Não enviar corpo de requisição, cabeçalho de autenticação nem dado pessoal; não ligar tracing.
- **Arquivos/objetos esperados:** `src/router.tsx`; `src/server.ts`; `src/lib/ssr-status.test.ts`; `src/lib/log.ts`; `src/lib/log.test.ts`; `package.json`; `package-lock.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/ssr-status.test.ts` → passa com o caso novo
  - [ ] `rg -n "onError" -A3 src/router.tsx` → a função chama `captureSsrError` e `log(`
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] `npx vitest run src/lib/log.test.ts` → casos com e sem DSN passam
  - [ ] `npm run build` → conclui sem erro
  - [ ] Erro provocado em `/categorias`, em prévia, aparece no coletor com rota e commit (link do evento na PR)
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Erro de carga em `/categorias` gera uma linha JSON de nível `error` com a rota no log de runtime da Vercel
  - [ ] Em produção: Erro de servidor provocado em produção aparece no coletor com rota e commit
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E109)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter a PR / Reverter a PR; o servidor volta a registrar só no log.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E110 · Auditar por trigger a escrita de admin em categorias, kits, facetas e avaliações, em produção

- **Rastreio:** LOG-07
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E107, E108, E109, E111, E112, E113
- **Objetivo de negócio:** Quando um administrador muda categoria, kit, filtro ou avaliação, fica registrado quem mudou e o quê.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `audit_log` (`supabase/migrations/20260716135024_5e4ca858-5a3d-4857-8d55-b5f9c64b8b6c.sql:2-12`) recebe linhas de 5 migrations: status de empresa, moderação de produto, papel de usuário e arquivo não apagado. Nenhuma trigger cobre `categories`, `kits`, `facet_terms` e `company_reviews`; as 4 têm chave `uuid`. A PR desta etapa traz a migration, a guarda e o SQL de volta. Nenhum workflow aplica migration: depois do merge ela é aplicada à mão no banco `styrwgbaiexckidrmnha` e provada pelo objeto (`AGENTS.md:255-279`).
- **Escopo, fazer:**
  1. Migration com uma função de trigger genérica que grava em `audit_log` o autor (`auth.uid()`), a tabela, o id, a ação e o valor antigo e novo
  2. Ligar a trigger em INSERT, UPDATE e DELETE das 4 tabelas, com `SECURITY DEFINER` e `search_path` fixo, sem mudar o resultado da escrita
  3. Guarda em `src/lib/schema-guards.test.ts` e SQL de volta (`DROP TRIGGER`, `DROP FUNCTION`) no cabeçalho
  4. Abrir a PR e deixá-la aberta para o dono; não aplicar
  5. Com o sim do dono, mergear e aplicar a migration à mão no banco de produção
  6. Registrar a versão em `supabase_migrations.schema_migrations`
  7. Editar e desfazer a edição de uma categoria pelo painel admin e conferir a linha nova em `audit_log`
- **Escopo, NÃO fazer:** Não auditar tabelas além das 4 que a auditoria cita; não aplicar sem o sim do dono; não deixar a categoria de teste alterada.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_auditoria_escrita_admin.sql (novo)`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Banco do CI: `UPDATE public.categories` feito por admin gera 1 linha em `audit_log` com `actor_id` preenchido
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa com a guarda das 4 triggers
  - [ ] `rg -n "DROP TRIGGER" <arquivo novo da migration>` → 4 linhas no SQL de volta do cabeçalho
  - [ ] `SELECT count(*) FROM pg_trigger WHERE tgname LIKE '<prefixo da trigger>%' AND NOT tgisinternal` → 4
  - [ ] Após editar uma categoria: `SELECT actor_id, action FROM audit_log ORDER BY created_at DESC LIMIT 1` → mostra o admin
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Edição de categoria feita por admin gera linha nova em `audit_log` com o autor
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E110)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar o SQL de volta do cabeçalho (DROP das 4 triggers e da função).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
