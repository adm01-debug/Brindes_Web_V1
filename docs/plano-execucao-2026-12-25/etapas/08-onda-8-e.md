# Onda 8: Desempenho, limpeza e documentação (parte 5 de 6): E183 a E189

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E183 · Separar o ROADMAP em pendências e histórico e corrigir a visibilidade informada aos agentes

- **Rastreio:** DOC-05, DOC-04
- **Onda / ordem:** Onda 8 · depois de E022 · paralelizável com E178, E179, E182, E184, E185, E187
- **Objetivo de negócio:** O dono abre o ROADMAP e vê em uma tela o que depende dele, sem procurar em 1.500 linhas de diário.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/ROADMAP.md` tem 1.531 linhas e 136 KB, seções na ordem 0, 1, 2, 3, 5, 5b, 4, 6 e linha de até 4.421 caracteres (`:38`). Da seção 5 (`:317`) em diante é diário de sessões. `docs/historico/` não existe e cada PR de documento acrescenta seção nova. `.hermes.md:12` informa aos agentes `Visibilidade: privado`; o repositório é público. `docs/SEGURANCA.md:5-45`, `docs/ROADMAP.md:37` e trechos novos do `AGENTS.md` publicam estado de credencial. O que sai ou fica depende da decisão do dono sobre repositório público ou privado, que é da área de segurança.
- **Escopo, fazer:**
  1. Mover, sem reescrever, as seções 5 a `Décima rodada` (`:317` em diante, menos a 5b) para arquivos em `docs/historico/`, um por rodada
  2. Deixar o ROADMAP com até 150 linhas: `Depende do dono` no topo (0.2, 2.7 e 5b ainda abertos), depois o que falta, com link para o histórico
  3. Atualizar os links para seções movidas (`rg -n "ROADMAP.md" docs AGENTS.md`) e a regra no `AGENTS.md`: registro de sessão vai para `docs/historico/`
  4. Trocar `.hermes.md:12` para `público`, com a data da conferência
  5. Acrescentar no topo do `AGENTS.md` um aviso curto: repositório público, não registrar estado, nome novo ou formato de credencial
- **Escopo, NÃO fazer:** Não resumir nem apagar conteúdo do histórico; não mudar o estado de nenhuma pendência. Não apagar nem reescrever os trechos sobre credenciais: isso é de decisão D04.
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`; `docs/historico/ (novo)`; `docs/README.md`; `AGENTS.md`; `.hermes.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `wc -l docs/ROADMAP.md` → 150 ou menos
  - [ ] `rg -n "^## " docs/ROADMAP.md | head -1` → a primeira seção é a que depende do dono
  - [ ] `cat docs/ROADMAP.md docs/historico/*.md | wc -c` → 136156 ou mais (nada perdido na mudança)
  - [ ] `rg -n "Visibilidade" .hermes.md` → a linha diz `público`
  - [ ] `sed -n 1,20p AGENTS.md | rg -i "repositório público"` → 1 linha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E183)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E184 · Corrigir BANCO-DE-DADOS.md, ARQUITETURA.md e dois comentários de código que contradizem o código

- **Rastreio:** DOC-03.06, DOC-03.07, DOC-03.08, DOC-03.09, DOC-03.10, DOC-03.13, DOC-03.14, DOC-03.15
- **Onda / ordem:** Onda 8 · depois de E003, E079 · paralelizável com E181, E182, E183, E185, E186, E187
- **Objetivo de negócio:** Quem lê os documentos do banco e da arquitetura encontra o que existe hoje e não refaz nem quebra trabalho por instrução errada.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/BANCO-DE-DADOS.md` cita 3 buckets (`:139-145`, são 4 com `kit-assets`), 15 jobs ativos (`:171-181`; as migrations agendam 22, 4 pausados), expurgo fixo de 30 dias (`:190`) e `get_slow_queries` lendo `v_slow_queries` (`:32-33,125`). `docs/ARQUITETURA.md:62` lista 2 buckets no proxy e `:70-72` diz que o boundary vale para toda rota. `src/integrations/supabase/env.server.ts:10-12` diz que `process.env` tem preferência; o código dá preferência a `import.meta.env.VITE_*` (`:16,20`). `src/routes/api/public/hooks/product-view.ts:23` diz deduplicação em 1 hora; o banco usa 1 dia (`supabase/migrations/20261212160000_dedupe_visualizacao_janela_diaria.sql:32`).
- **Escopo, fazer:**
  1. `BANCO-DE-DADOS.md`: incluir `kit-assets`; reescrever a lista de jobs com a saída de `cron.job` da etapa de leitura (ativos e pausados) e a retenção por frequência
  2. Corrigir: `get_slow_queries` lê `pg_stat_statements`; marcar `v_slow_queries` como view sem leitor (remoção recomendada, em migration própria com sim do dono)
  3. Ajustar a frase de `:4-6` ao estado depois da migration de OBS-02
  4. `ARQUITETURA.md`: incluir `kit-assets` na allow-list (`:62`) e dizer que 7 rotas têm `errorComponent` próprio (`:70-72`)
  5. Reescrever o comentário de `env.server.ts:10-12` para a ordem real: `VITE_*` vence e `process.env` é a reserva
  6. Trocar `1 hora` por `1 dia` em `product-view.ts:23`
- **Escopo, NÃO fazer:** Não remover a view nem os `errorComponent` aqui (a mensagem exibida em `categorias.tsx:71` é SEG-11, outra área). Não inverter a ordem de leitura das variáveis: muda o comportamento em produção e a auditoria não pede.
- **Arquivos/objetos esperados:** `docs/BANCO-DE-DADOS.md`; `docs/ARQUITETURA.md`; `src/integrations/supabase/env.server.ts`; `src/routes/api/public/hooks/product-view.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "Três buckets|Quinze jobs" docs/BANCO-DE-DADOS.md` → 0 linhas
  - [ ] `rg -c "kit-assets" docs/BANCO-DE-DADOS.md docs/ARQUITETURA.md` → 1 ou mais em cada arquivo
  - [ ] `rg -n "lendo a view|TODA rota" docs/BANCO-DE-DADOS.md docs/ARQUITETURA.md` → 0 linhas
  - [ ] `rg -n "fica como preferência" src/integrations/supabase/env.server.ts` → 0 linhas
  - [ ] `rg -n "dentro de 1 hora" src/routes/api/public/hooks/product-view.ts` → 0 linhas
  - [ ] `git diff --stat` da PR → só os 2 arquivos, só linhas de comentário
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E184)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento / Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E185 · Deixar uma só instrução de instalação, a lista de testes atual e o nome certo do pacote

- **Rastreio:** DOC-03.03, DOC-03.11, DOC-03.12, MAN-05
- **Onda / ordem:** Onda 8 · depois de E111 · paralelizável com E182, E183, E184, E186, E187, E188
- **Objetivo de negócio:** Quem chega ao projeto instala e testa do mesmo jeito que a esteira, sem seguir instrução que já não vale.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/OPERACAO.md:5-16,147-148` manda usar bun ou `npm install --legacy-peer-deps` por causa de um pacote que não está em nenhum dos 2 locks; a CI instala com `npm ci` (`.github/workflows/ci.yml:35`). `CONTRIBUTING.md:20` cita `npm install`. `OPERACAO.md:28-44` diz 587 testes em 41 arquivos; hoje são 49 arquivos. package.json:2 ainda se chama "tanstack_start_ts" (também em package-lock.json:2 e :7 e bun.lock:6). A outra metade do MAN-05, a instrução `--legacy-peer-deps` de docs/OPERACAO.md:5-8, :15 e :148, é reescrita por esta etapa da área de documentação (DOC-03.11): aqui só se confere.
- **Escopo, fazer:**
  1. Deixar `npm ci` como instrução única em `OPERACAO.md:5-16` e retirar `--legacy-peer-deps` e o motivo (`:6-8,15,148`)
  2. Alinhar `CONTRIBUTING.md:20` à mesma instrução
  3. Trocar o total de `:28` por referência ao bloco gerado e refazer a lista de arquivos de `:30-44` a partir de `git ls-files 'src/**/*.test.ts'`
  4. Trocar o nome em package.json:2 para brindes-web-v1 e refletir em package-lock.json (linhas 2 e 7).
  5. Conferir que docs/OPERACAO.md não cita mais `--legacy-peer-deps`; se a nota da linha 148 tiver sobrado, corrigir nesta PR.
- **Escopo, NÃO fazer:** Não apagar `bun.lock` (CICD-06, outra área); não mexer no README da raiz (etapa própria). Não editar bun.lock à mão nem .lovable/project.json; não reescrever a seção de instalação (é da etapa da área O).
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`; `CONTRIBUTING.md`; `package.json`; `package-lock.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "legacy-peer-deps|zod-adapter" docs/OPERACAO.md` → 0 linhas
  - [ ] `rg -n "587|41 arquivos" docs/OPERACAO.md` → 0 linhas
  - [ ] `rg -n "npm install" CONTRIBUTING.md docs/OPERACAO.md` → 0 linhas
  - [ ] `rg -n "legacy-peer-deps" docs/OPERACAO.md` → nenhuma linha
  - [ ] `rg -n '"name": "tanstack_start_ts"' package.json package-lock.json` → nenhuma linha
  - [ ] `node scripts/check-lockfile.mjs` → exit 0
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E185)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento / Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E186 · Reescrever o README da raiz como porta de entrada e mover a especificação original

- **Rastreio:** DOC-06, DOC-03.12
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E181, E182, E184, E185, E187, E189
- **Objetivo de negócio:** Quem abre o repositório começa pelo documento certo: o que é o portal, como rodar e onde está a documentação.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `README.md` da raiz é a especificação original do produto mais o texto padrão do Lovable (`:102-123`); `:84` ainda pede `Definição da stack tecnológica` como próximo passo e `:121` manda `npm i`. A documentação real está em `docs/README.md`.
- **Escopo, fazer:**
  1. Mover a especificação original para `docs/ESPECIFICACAO-ORIGINAL.md`, sem editar o texto
  2. Reescrever `README.md` em até 60 linhas: o que é o portal, endereço de produção, como rodar (`npm ci`, `npx vite dev --port 8080`) e links para `docs/`
  3. Retirar o bloco do Lovable e a lista `Próximos Passos`
- **Escopo, NÃO fazer:** Não repetir à mão os números do sistema (ficam no bloco gerado de `docs/README.md`).
- **Arquivos/objetos esperados:** `README.md`; `docs/ESPECIFICACAO-ORIGINAL.md (novo)`; `docs/README.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "Definição da stack|Build with Lovable|npm i$" README.md` → 0 linhas
  - [ ] `wc -l README.md` → 60 ou menos
  - [ ] `test -f docs/ESPECIFICACAO-ORIGINAL.md && echo ok` → `ok`
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E186)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E187 · Criar o roteiro da rotina mensal e registrar a primeira execução (janeiro/2027)

- **Rastreio:** OPS-03
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E183, E184, E185, E186, E188, E189
- **Objetivo de negócio:** Dependências, administradores e alertas passam a ser olhados todo mês, com registro de que foi feito.
- **Tipo:** processo · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Não há rotina de dependências, revisão de segurança nem teste de restauração (busca por `rotina mensal|npm audit|dependabot` em `docs`, `AGENTS.md`, `CONTRIBUTING.md` e `.github` = 0). A única rotina agendada é a vigia de branches (`.github/workflows/vigia-branches.yml:16`). O aceite da auditoria são 2 meses seguidos registrados.
- **Escopo, fazer:**
  1. Criar `docs/rotina-mensal/README.md` com os 4 itens: dependências (`npm outdated`, `npm audit`), restauração de teste, administradores e alertas do mês.
  2. Executar a rotina de janeiro só com leitura e gravar `docs/rotina-mensal/2027-01.md` com o resultado de cada item.
  3. Marcar "restauração de teste" como pendente da prova de backup (INF-01, outra área) enquanto ela não existir.
  4. Abrir a issue "Rotina mensal 2027-02" com data, para o segundo registro.
- **Escopo, NÃO fazer:** Não atualizar dependência nem remover administrador aqui; não gravar nome nem e-mail de administrador (repositório público).
- **Arquivos/objetos esperados:** `docs/rotina-mensal/README.md (novo)`; `docs/rotina-mensal/2027-01.md (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `ls docs/rotina-mensal/` → `README.md` e `2027-01.md`
  - [ ] `2027-01.md` tem os 4 itens com data, comando ou consulta usada e resultado
  - [ ] `gh issue list --search 'Rotina mensal 2027-02'` → 1 issue aberta com data
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E187)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Apagar a pasta e fechar a issue.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E188 · Gerar dicionário de dados e diagrama do banco a partir do banco local montado pelas migrations

- **Rastreio:** BD-08, OBS-D07-02
- **Onda / ordem:** Onda 8 · depois de E111 · paralelizável com E180, E181, E182, E185, E187, E189
- **Objetivo de negócio:** Quem chega entende as tabelas sem ler 180 arquivos de migration.
- **Tipo:** docs · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Só 4 tabelas e 12 funções têm `COMMENT ON` nas migrations e não há diagrama (busca por `mermaid|erDiagram` em `docs` = 0). `docs/BANCO-DE-DADOS.md` não muda desde a auditoria e tem números antigos (DOC-03, outra área). O banco local sobe pelas migrations com `supabase start`.
- **Escopo, fazer:**
  1. Criar `scripts/gera-dicionario.mjs`, que lê `information_schema` e `pg_description` do banco local e grava `DICIONARIO.md` e `DIAGRAMA.md` (Mermaid) em `docs/banco/`.
  2. Incluir o modo `--check`, que sai 1 quando o arquivo gerado difere do versionado.
  3. Listar no fim do dicionário as tabelas sem comentário, como pendência para uma migration futura de `COMMENT ON`.
- **Escopo, NÃO fazer:** Não criar migration de comentário aqui (DDL em produção é outra PR); não corrigir os números de `BANCO-DE-DADOS.md` (DOC-03).
- **Arquivos/objetos esperados:** `scripts/gera-dicionario.mjs (novo)`; `docs/banco/DICIONARIO.md (novo)`; `docs/banco/DIAGRAMA.md (novo)`; `docs/README.md`; `scripts/docs-dicionario.mjs (novo)`; `docs/DICIONARIO-DE-DADOS.md (novo)`; `docs/BANCO-DE-DADOS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `node scripts/gera-dicionario.mjs --check` com o banco local no ar → sai 0
  - [ ] Número de seções de tabela em `DICIONARIO.md` = `select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`
  - [ ] `rg -n 'erDiagram' docs/banco/DIAGRAMA.md` → 1 linha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E188)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Apagar o script e a pasta `docs/banco/`.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E189 · Trocar o error.message mostrado ao visitante por mensagem genérica em 4 rotas públicas

- **Rastreio:** SEG-11
- **Onda / ordem:** Onda 8 · depois da preparação (E001 a E005) · paralelizável com E183, E184, E185, E186, E187, E188
- **Objetivo de negócio:** Visitante deixa de ver detalhe técnico interno quando uma página pública falha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-11: src/routes/categorias.tsx:71 mostra error.message; o mesmo padrão está em categoria.$slug.tsx:124, ideias.$slug.tsx:113 e blog.$slug.tsx:87. src/components/route-error.tsx:20-59 já tem RouteErrorBoundary, com texto genérico, console.error e captureSsrError, usado como padrão em src/router.tsx:49.
- **Escopo, fazer:**
  1. Nas 4 rotas, trocar o errorComponent próprio por RouteErrorBoundary de @/components/route-error.
  2. Conferir que o status HTTP da página com erro continua o de hoje (captureSsrError decide entre 500 e 503).
- **Escopo, NÃO fazer:** Não alterar os notFoundComponent nem o texto do boundary compartilhado.
- **Arquivos/objetos esperados:** `src/routes/categorias.tsx`; `src/routes/categoria.$slug.tsx`; `src/routes/ideias.$slug.tsx`; `src/routes/blog.$slug.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] rg -n "error.message" src/routes/categorias.tsx 'src/routes/categoria.$slug.tsx' 'src/routes/ideias.$slug.tsx' 'src/routes/blog.$slug.tsx' → 0
  - [ ] npx tsc --noEmit → 0 erro
  - [ ] npx vitest run src/lib/ssr-status.test.ts → passa
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: GET /categorias e /categoria/canecas-e-copos em produção → 200 com a lista, como antes
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E189)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
