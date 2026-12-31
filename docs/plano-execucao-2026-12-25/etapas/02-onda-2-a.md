# Onda 2: Dado de um não pode ser lido, forjado ou apagado por outro (parte 1 de 6): E016 a E022

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E016 · Abrir uma issue com prazo para cada pendência do dono e apontar o ROADMAP para elas

- **Rastreio:** OPS-02, RM-0.8
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E017, E018, E019, E020, E021, E023
- **Objetivo de negócio:** A troca de chaves e as outras ações que só o dono faz passam a ter data e cobrança, em vez de envelhecer no ROADMAP.
- **Tipo:** processo · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D14 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `docs/ROADMAP.md:37` (0.2, troca de chaves) segue "PENDENTE, prioridade" desde 06/12, sem data; `:388-392` (5b) soma credencial do Google e token permanente da Vercel. Nenhum documento aponta para issue. A auditoria lista 7 decisões do dono (`docs/AUDITORIA-2026-12.md:1479-1487`). O repositório é público.
- **Escopo, fazer:**
  1. Criar 1 issue por ação: itens 0.2 e 2.7 e token da Vercel do ROADMAP, `AGENTS.md:184-186` e as 7 decisões da auditoria, com prazo e rótulo `dono`.
  2. Escrever cada issue em linguagem simples, citando só o ID do achado: nenhum detalhe explorável, valor ou caminho de credencial.
  3. Criar issue datada de 01/03/2027 para o item 0.8 (revisão das tags `arquivo/`).
  4. Trocar o texto das seções 0 e 5b do ROADMAP por link para cada issue.
- **Escopo, NÃO fazer:** Não trocar chave (SEG-01, outra área), não reorganizar o ROADMAP (DOC-05) e não copiar o relato da exposição para a issue.
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `gh issue list --label dono --state open` → 1 issue por pendência aberta das seções 0 e 5b, cada uma com data
  - [ ] `rg -n 'issues/[0-9]+' docs/ROADMAP.md` → 1 link por pendência aberta das seções 0 e 5b
  - [ ] A issue da troca de chaves tem data de vencimento e não cita nome de variável, valor nem caminho
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E016)`, ou o que falta
- **Evidência a anexar no fechamento:** registro datado no documento indicado; saída dos comandos do checklist.
- **Rollback:** Fechar as issues e reverter o commit do ROADMAP.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E017 · Exportar no CI a chave de serviço e a URL do banco local para os testes

- **Rastreio:** TST-01, TST-03
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E016, E019, E022, E023, E024, E025
- **Objetivo de negócio:** Destrava os testes que provam que a linha existe antes de afirmar que ela não vaza.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `.github/workflows/ci.yml:73` filtra só `API_URL` e `ANON_KEY` do `supabase status -o env`. `src/lib/rls-contract.test.ts:198` já lê `RLS_TEST_SUPABASE_SERVICE_KEY`, que nenhum passo exporta: a limpeza do lead de prova nunca roda. O banco é o descartável do runner (`ci.yml:58`); as chaves dele são as padrão do CLI local, não segredo.
- **Escopo, fazer:**
  1. Ampliar o filtro de `:73` para incluir `SERVICE_ROLE_KEY` e `DB_URL` (nomes de `supabase status -o env`, ⚠ confirmar na versão 2.115.0).
  2. Exportar em `$GITHUB_ENV` como `RLS_TEST_SUPABASE_SERVICE_KEY` e `RLS_TEST_DB_URL`.
  3. Não exportar nenhuma das duas com prefixo `VITE_` nem com o nome que o app lê: o app em teste segue sem chave de serviço.
- **Escopo, NÃO fazer:** Não usar segredo do GitHub nem chave de produção: só valores do banco local do runner.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'RLS_TEST_SUPABASE_SERVICE_KEY|RLS_TEST_DB_URL' .github/workflows/ci.yml` → 2 linhas
  - [ ] `rg -n 'VITE_.*SERVICE|SUPABASE_SERVICE_ROLE_KEY=' .github/workflows/ci.yml` → 0 linhas
  - [ ] Passo de prova `test -n "$RLS_TEST_DB_URL" && test -n "$RLS_TEST_SUPABASE_SERVICE_KEY"` no run da PR → sai 0
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E017)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o commit; os testes voltam a rodar sem as duas variáveis.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E018 · Criar teto global por minuto para a gravação de product_views e aplicar em produção

- **Rastreio:** OPER-05
- **Onda / ordem:** Onda 2 · depois de E017, E006 · paralelizável com E016, E019, E020, E021, E022, E023
- **Objetivo de negócio:** O contador de visualizações dos produtos deixa de poder ser inflado quando o limite em memória zera.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As rotas públicas limitam abuso em `Map` de memória (`src/routes/api/public/hooks/product-view.ts:42`), que zera a cada instância. No banco só há teto para `web_vitals` (2.000/min, `20261202160100:36`) e CSP (300/min, `20261202180000:53`); `product_views` não tem (OPER-05). Reconfirmar antes de mexer. Mergear a PR não aplica a migration (`AGENTS.md:255-279`): ela é aplicada à mão e provada pelo objeto. A rota `src/routes/api/public/hooks/product-view.ts` grava a visita pelo servidor; o teto novo não pode barrar o tráfego normal medido na etapa anterior.
- **Escopo, fazer:**
  1. Medir em produção, só com SELECT, o pico de linhas por minuto em `product_views` nos últimos 30 dias e propor o teto com folga, anotado na PR.
  2. Criar migration com trigger `BEFORE INSERT` no molde de `20261202160100`: conta o minuto, descarta acima do teto e registra 1 evento por minuto.
  3. Pôr no cabeçalho o bloco `-- VOLTA:` e criar teste no banco local do CI: inserções acima do teto não aumentam a contagem.
  4. Depois do sim do dono, mesclar a PR e aplicar o arquivo em produção com `psql -v ON_ERROR_STOP=1 -f`, fora dos minutos `:00`, `:15`, `:30` e `:45`.
  5. Provar com `select tgname, tgenabled from pg_trigger where tgrelid = 'public.product_views'::regclass`.
  6. Abrir uma página de produto em produção e conferir que `product_views` ganhou 1 linha.
- **Escopo, NÃO fazer:** Não mexer no dedupe por `ip_hash` (`20261212160000`) nem nos limites em memória das rotas; não aplicar antes do sim do dono; não registrar a versão sem ter rodado o SQL.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_teto_product_views.sql (novo)`; `src/lib/teto-product-views.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/teto-product-views.test.ts` no banco local → passa; sem a migration → falha
  - [ ] Cabeçalho da migration contém `-- VOLTA:` com `DROP TRIGGER` e `DROP FUNCTION`
  - [ ] `supabase db reset` local aplica as 181 migrations sem erro
  - [ ] Consulta em `pg_trigger` de produção → 1 linha com o trigger do teto e `tgenabled = 'O'`
  - [ ] `select count(*) from public.product_views where viewed_at > now() - interval '5 minutes'` sobe 1 após a visita de prova
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Visita a uma página de produto em produção grava 1 linha em `product_views` com o trigger do teto ligado
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E018)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Rodar o bloco `-- VOLTA:` do cabeçalho da migration.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E019 · Fazer os testes de RLS falharem no CI quando o backend não responde, em vez de se pularem

- **Rastreio:** TST-05, TST-08
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E016, E017, E018, E023, E024, E025
- **Objetivo de negócio:** A verificação de vazamento não pode sumir do CI em silêncio.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/rls-contract.test.ts:45-64` sonda o backend e 4 blocos usam `describe.skipIf` (`:103`, `:176`, `:257`, `:296`); nada vira falha no CI. `:35` lê `RLS_TEST_ANON_KEY`, mas `.github/workflows/ci.yml:79` exporta `RLS_TEST_SUPABASE_ANON_KEY` (funciona pelo alternativo). O caso de `:112` diz "leads" e faz POST em `user_roles` (`:113`).
- **Escopo, fazer:**
  1. Logo após a sonda, lançar erro "RLS não testada" quando `process.env.CI` estiver definido e `backendAlcancavel` ou `temBackendDeTeste` forem falsos.
  2. Em `:35`, ler `RLS_TEST_SUPABASE_ANON_KEY` primeiro, mantendo os valores alternativos.
  3. Renomear o caso de `:112` para dizer `user_roles` e corrigir a frase de `docs/OPERACAO.md:42-44` ("se pula sozinho").
- **Escopo, NÃO fazer:** Não mudar o comportamento fora do CI; não rodar o arquivo apontado para produção (INF-02): use o banco local.
- **Arquivos/objetos esperados:** `src/lib/rls-contract.test.ts`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `CI=1 RLS_TEST_SUPABASE_URL=http://127.0.0.1:9 npx vitest run src/lib/rls-contract.test.ts` → falha com "RLS não testada"
  - [ ] Mesmo comando sem `CI=1` → testes pulados e 0 falhas
  - [ ] CI da PR → resumo do vitest com 0 pulados em `rls-contract.test.ts`
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E019)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E020 · Semear 2 empresas, 2 compradores e 1 admin nas 12 tabelas sensíveis e provar a negativa

- **Rastreio:** TST-01, AUTZ-07, BD-09
- **Onda / ordem:** Onda 2 · depois de E017, E019 · paralelizável com E016, E018, E022, E023, E024, E025
- **Objetivo de negócio:** Uma PR que exponha mensagens, pedidos ou favoritos de clientes passa a deixar o CI vermelho.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/seed.sql:16-31` cria 1 usuário e aprova a empresa dele. `expectNoRowsLeaked` (`src/lib/rls-contract.test.ts:76-85`) aceita lista vazia e 9 das 12 `SENSITIVE_TABLES` (`:88-101`) não têm linha: o teste passa com ou sem policy. `handle_new_user` cria empresa `pending` para toda conta e `owner_id` é único (`seed.sql:7-10`).
- **Escopo, fazer:**
  1. Ampliar `supabase/seed.sql` com ids fixos: dono A, dono B, comprador 1, comprador 2 e admin (`user_roles`), e ao menos 1 linha em cada uma das 12 tabelas.
  2. No teste, antes de cada negativa, contar com `RLS_TEST_SUPABASE_SERVICE_KEY` e exigir ao menos 1 linha na tabela.
  3. Provar nos dois lados: em cópia local, criar policy `USING (true)` em cada tabela, uma por vez, e anotar na PR que o caso dela fica vermelho.
- **Escopo, NÃO fazer:** Não pôr usuário de teste em migration (só em `seed.sql`); e-mail de teste sempre em domínio `.invalid`.
- **Arquivos/objetos esperados:** `supabase/seed.sql`; `src/lib/rls-contract.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `supabase db reset` local → sem erro, e contagem com chave de serviço ≥ 1 em cada uma das 12 tabelas
  - [ ] Com policy `USING (true)` em `messages` na cópia local, `npx vitest run src/lib/rls-contract.test.ts` → falha no caso de `messages`
  - [ ] Sem a policy de prova → 0 falhas e 0 pulados
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E020)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Reverter o commit; o seed volta ao usuário único.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E021 · Testar login e leitura por papel: dono A, dono B, comprador e admin nas tabelas sensíveis

- **Rastreio:** TST-02, AUTN-06, AUTZ-07
- **Onda / ordem:** Onda 2 · depois de E020 · paralelizável com E016, E018, E022, E023, E024, E025
- **Objetivo de negócio:** A separação entre empresas passa a ter prova automática: uma loja não lê pedido nem conversa de outra.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Nenhum dos 49 arquivos de teste autentica (busca por `signInWithPassword|access_token` em testes = 0) e `.github/workflows/ci.yml:73` só passa URL e chave anônima. O banco local do CI sobe o serviço de autenticação junto (`supabase start`, `:67`). As contas por papel vêm do seed da etapa anterior.
- **Escopo, fazer:**
  1. Criar `src/lib/rls-papeis.test.ts` com um ajudante que faz login por senha no Auth local com as contas do seed e devolve o token.
  2. Montar a matriz de SELECT papel x tabela: dono A vê as linhas da empresa A e 0 da B; comprador vê só as próprias; admin vê o que a policy permite.
  3. Incluir login com senha errada (recusado) e chamada com token inválido (401), para cobrir AUTN-06.
  4. Antes de cada negativa, provar com a chave de serviço que a linha existe; no CI, falhar se o backend faltar.
- **Escopo, NÃO fazer:** Não apontar para produção (INF-02); não usar a chave de serviço nas leituras que estão sendo testadas.
- **Arquivos/objetos esperados:** `src/lib/rls-papeis.test.ts (novo)`; `supabase/seed.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/rls-papeis.test.ts` no banco local → passa, com 1 caso positivo e 1 negativo por tabela sensível
  - [ ] Com a policy de SELECT de `leads` trocada por `USING (true)` na cópia local → o caso "dono B não lê lead da empresa A" falha
  - [ ] `rg -c 'grant_type=password|signInWithPassword' src/lib/rls-papeis.test.ts` → ≥ 1
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E021)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Apagar o arquivo de teste.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E022 · Inventariar onde cada chave e variável está configurada e refazer a tabela em OPERACAO.md

- **Rastreio:** SEG-01, INF-03, RM-0.2, SEG-07, SEG-10, SEG-12, INF-VAR-SUPABASE_SERVICE_ROLE_KEY, INF-VAR-PRODUCT_VIEW_SALT, INF-VAR-INDEXNOW_HOOK_SECRET, INF-VAR-EMBEDDINGS_HOOK_SECRET, DOC-01
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E017, E018, E020, E021, E026, E029
- **Objetivo de negócio:** Antes de trocar qualquer chave, saber por nome onde ela vive, para a troca não derrubar o site nem deixar cópia antiga.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** docs/OPERACAO.md:66 lista 3 variáveis e não cita SUPABASE_SECRET_KEY nem EMBEDDINGS_HOOK_SECRET. A auditoria leu 7 credenciais sem uso na Vercel (SEG-07). AGENTS.md:178-179 diz que a anon legada vai no site, mas o .env versionado usa chave sb_publishable. Nada foi relido no painel depois de 27/12. `docs/ROADMAP.md:1002-1012` dá 7 variáveis como conferidas por status HTTP: o `/health` como prova da chave de serviço (`health.ts:30` usa a chave pública), o sitemap como prova de `CRAWL_BASE_URL` (só `src/lib/contract-test-server.ts:7` lê) e um 200 como prova do segredo do IndexNow. `docs/OPERACAO.md:63-68` repete.
- **Escopo, fazer:**
  1. Listar só os NOMES das variáveis do projeto na Vercel por ambiente (produção, prévia, desenvolvimento) e dos secrets do GitHub Actions.
  2. Cruzar com rg "process\.env\.|import\.meta\.env\." src, marcar cada nome como lido ou sem uso e ver no HTML servido qual chave pública vai ao navegador.
  3. Listar em Settings › API Keys da Supabase o nome e o último uso de cada chave, e os nomes dos segredos do Vault.
  4. Gravar em docs/OPERACAO.md:66 a tabela nome × onde está × quem lê × o que acontece sem ela (auditoria, linhas 531-538).
  5. Listar, só leitura e só os nomes, as variáveis de produção do projeto na Vercel (painel ou API), sem abrir nenhum valor
  6. Trocar a tabela de `docs/OPERACAO.md:63-68` por: variável, quem lê (arquivo:linha), o que acontece sem ela, conferida em (data e origem)
  7. Em `docs/ROADMAP.md:1002-1012`, marcar os 3 vereditos sem prova como não comprovados e apontar para a tabela nova
  8. Em `AGENTS.md:167-168`, citar origem e data da afirmação de que as chaves estão configuradas, ou retirá-la
- **Escopo, NÃO fazer:** Não abrir, copiar nem colar valor de segredo; não corrigir o texto do ROADMAP sobre variáveis (é DOC-01, de outra área). Não publicar valor, prefixo ou formato de segredo; não configurar o segredo do IndexNow (E029).
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`; `docs/ROADMAP.md`; `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] rg -c "EMBEDDINGS_HOOK_SECRET|SUPABASE_SECRET_KEY" docs/OPERACAO.md → 2 ou mais
  - [ ] Tabela tem 1 linha para cada nome lido na Vercel, com a coluna 'lido pelo código' preenchida com sim ou não
  - [ ] rg -n "sb_secret_[A-Za-z0-9]{8,}|eyJ[A-Za-z0-9_-]{20,}" docs/OPERACAO.md → 0 ocorrência
  - [ ] `rg -n "health.*configurada|sitemap.*configurada" docs/ROADMAP.md docs/OPERACAO.md` → 0 linhas
  - [ ] Toda linha da tabela nova de `docs/OPERACAO.md` tem a coluna `conferida em` com data e origem (painel ou API da Vercel)
  - [ ] `rg -n "CRAWL_BASE_URL" docs/OPERACAO.md` → 1 linha, descrita como variável só de teste
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E022)`, ou o que falta
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Reverter o commit do documento / Reverter a PR de documento.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
