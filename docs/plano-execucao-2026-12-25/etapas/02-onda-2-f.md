# Onda 2: Dado de um não pode ser lido, forjado ou apagado por outro (parte 6 de 6): E048 a E054

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E048 · Separar 'esqueci a senha' de 'trocar senha': a troca passa a pedir a senha atual

- **Rastreio:** AUTN-02
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E043, E045, E046, E050, E051, E052
- **Objetivo de negócio:** Quem achar um computador com a sessão aberta não consegue mais tomar a conta trocando a senha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/redefinir-senha.tsx:55-60 libera o formulário para qualquer sessão ativa e :82 chama `updateUser({ password })` sem pedir a atual. `PASSWORD_RECOVERY` só aparece em comentário (:46). O único caminho até a página é o e-mail de recuperação (src/routes/auth.tsx:112); o painel não tem 'trocar senha'.
- **Escopo, fazer:**
  1. Em /redefinir-senha, aceitar só sessão vinda do link de recuperação (conferir na documentação da Supabase como reconhecer isso depois do carregamento).
  2. Sessão comum na página vê aviso e link para o perfil, sem formulário.
  3. Em /painel/perfil, criar 'Trocar senha' que pede a senha atual e a confere antes de `updateUser`.
  4. Testar três casos: recuperação troca; sessão comum não troca; senha atual errada no perfil não troca.
- **Escopo, NÃO fazer:** Não mudar o envio do e-mail de recuperação nem a resposta neutra de auth.tsx:121.
- **Arquivos/objetos esperados:** `src/routes/redefinir-senha.tsx`; `src/routes/_authenticated/painel.perfil.tsx`; `src/lib/troca-de-senha-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/troca-de-senha-contract.test.ts` → 3 casos passam
  - [ ] `rg -n "PASSWORD_RECOVERY|recovery" src/routes/redefinir-senha.tsx` → aparece em código, não só em comentário
  - [ ] `npx eslint src/routes/redefinir-senha.tsx src/routes/_authenticated/painel.perfil.tsx` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Sessão comum aberta em /redefinir-senha em produção não mostra o campo de senha nova.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E048)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E049 · Criar em /painel/perfil o cadastro de segundo fator por aplicativo autenticador

- **Rastreio:** AUTN-01
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E043, E045, E046, E047, E052, E053
- **Objetivo de negócio:** Administrador e vendedor passam a poder proteger a conta com um código do celular.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D11 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Não há segundo fator: busca por `mfa`, `aal` e `totp` em src/ e supabase/migrations devolve 0. src/routes/_authenticated/painel.perfil.tsx (331 linhas) tem os cartões Imagens, Informações principais e Contato. Existe src/components/ui/input-otp.tsx para o campo de código.
- **Escopo, fazer:**
  1. Acrescentar cartão 'Segurança' com ativar, confirmar código e desativar o autenticador (API de MFA do Supabase Auth; conferir a documentação antes).
  2. Mostrar o estado atual (ligado ou desligado) e o erro de código inválido.
  3. Cobrir os três estados com teste do componente.
- **Escopo, NÃO fazer:** Não exigir segundo fator de ninguém nesta etapa; não mexer no banco.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.perfil.tsx`; `src/components/seguranca-mfa.tsx (novo)`; `src/components/seguranca-mfa.test.tsx (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/components/seguranca-mfa.test.tsx` → estados desligado, aguardando código e ligado passam
  - [ ] `rg -n "auth\.mfa\." src/components/seguranca-mfa.tsx` → cadastro, verificação e remoção
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, conta de teste ativa o autenticador em /painel/perfil e a tela passa a mostrar 'ligado'.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E049)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; fatores já cadastrados ficam sem efeito.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E050 · Fazer as telas de admin pedirem o código do autenticador antes de abrir

- **Rastreio:** AUTN-01
- **Onda / ordem:** Onda 2 · depois de E049 · paralelizável com E045, E046, E047, E048, E052, E053
- **Objetivo de negócio:** Senha de administrador descoberta deixa de bastar para abrir o painel de administração.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D11 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** As telas de admin usam `useIsAdmin` (src/hooks/use-is-admin.ts:6-22), que só consulta o papel `admin` via `has_role`; o estado de carregamento vem de src/lib/admin-gate.ts. Nada olha o nível da sessão (senha só, ou senha mais código).
- **Escopo, fazer:**
  1. No portão de admin, ler o nível da sessão: admin com autenticador e sessão só de senha vê a tela de código; admin sem autenticador é levado a /painel/perfil.
  2. Manter `adminGateLoading` como fonte do 'carregando' e acrescentar os casos novos em src/lib/admin-gate.test.ts.
  3. Vendedor comum não é afetado.
- **Escopo, NÃO fazer:** Não mudar regra no banco aqui; não bloquear vendedor sem segundo fator.
- **Arquivos/objetos esperados:** `src/hooks/use-is-admin.ts`; `src/lib/admin-gate.ts`; `src/lib/admin-gate.test.ts`; `src/routes/_authenticated/painel.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/admin-gate.test.ts` → casos 'só senha com fator', 'com código' e 'sem fator' passam
  - [ ] `rg -n "aal2" src/hooks src/lib` → ao menos 1 uso no portão de admin
  - [ ] `npx eslint src/hooks/use-is-admin.ts src/lib/admin-gate.ts` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Admin com sessão só de senha abre /painel/admin em produção e vê o pedido de código.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E050)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E051 · Exigir segundo fator no banco para ações de admin e aplicar em produção com prova

- **Rastreio:** AUTN-01
- **Onda / ordem:** Onda 2 · depois de E050 · paralelizável com E041, E044, E045, E046, E047, E048
- **Objetivo de negócio:** Em produção, ninguém muda plano ou papel sem o código do celular.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D11 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** As regras de admin no banco usam `has_role(auth.uid(), 'admin')` (31 migrations citam) e RPCs como `admin_set_user_role`. A auditoria pede uma função `is_admin_aal2()` nas RPCs `admin_*` e nas policies de escrita, conferindo antes na documentação da Supabase como ler o nível no token. A migration desta etapa tranca as ações de admin para sessão sem código. Se for aplicada antes de os administradores cadastrarem o autenticador pela tela de E049, todos ficam sem conseguir administrar o portal.
- **Escopo, fazer:**
  1. Criar `public.is_admin_aal2()` (papel admin e nível aal2 no token) em migration nova.
  2. Trocar a checagem nas RPCs `admin_*` de escrita e nas guardas de plano, papel e moderação; leitura segue com `has_role`.
  3. Teste no banco local: admin só com senha não muda plano nem papel; admin com código muda.
  4. PR aberta para o dono, com o SQL de volta no corpo.
  5. Confirmar por leitura que cada conta admin tem fator verificado (tabela de fatores do schema `auth`; ⚠ confirmar o nome na documentação).
  6. Com o sim do dono, mergear, aplicar com `psql -v ON_ERROR_STOP=1 -f` e provar pelo objeto.
  7. Registrar em docs/SEGURANCA.md a data e o roteiro para admin que perder o celular.
- **Escopo, NÃO fazer:** Não trocar checagens de leitura; não aplicar com menos de dois admins com fator verificado; não desligar fator de ninguém pelo banco.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_is_admin_aal2.sql (novo)`; `src/lib/rls-contract.test.ts`; `docs/SEGURANCA.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: `admin_set_user_role` com token aal1 → erro 42501
  - [ ] Teste: a mesma chamada com token aal2 → sucesso
  - [ ] `rg -c "is_admin_aal2" supabase/migrations/<nova>_is_admin_aal2.sql` → 2 ou mais
  - [ ] `SELECT count(*) FROM pg_proc WHERE proname='is_admin_aal2'` em produção → 1
  - [ ] `pg_get_functiondef` de `admin_set_user_role` em produção cita `is_admin_aal2`
  - [ ] `rg -n "perder o celular|recuperação do segundo fator" docs/SEGURANCA.md` → roteiro presente
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Admin com sessão só de senha recebe 42501 ao tentar mudar papel pela API de produção.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E051)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar as definições anteriores (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E052 · Impedir no banco que o dono avalie a própria empresa e aplicar em produção

- **Rastreio:** NEG-09
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E045, E046, E047, E048, E049, E050
- **Objetivo de negócio:** Em produção, a nota de uma empresa só vem de terceiros.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A policy 'Authors insert own reviews' (supabase/migrations/20260723121555_9e68b14f-3219-4db0-8489-205249c3678d.sql:35-38) exige só autor igual ao usuário e `status = 'pending'`. A auditoria (NEG-09) reproduziu o dono avaliando a própria empresa; a avaliação entra pendente. Reconfirmar antes de mexer. A migration preparada nesta etapa só restringe o INSERT em `company_reviews`. A tela de avaliação (src/components/company-reviews.tsx:186) continua igual; o dono que tentar passa a ver erro, o que é compatível com o site publicado.
- **Escopo, fazer:**
  1. Migration nova que recusa INSERT em `company_reviews` quando o autor é o `owner_id` da empresa avaliada.
  2. Teste no banco local: dono recebe erro; outro usuário logado grava com `status` pendente.
  3. PR aberta para o dono, com o SQL de volta no corpo.
  4. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  5. Provar por `pg_policies` e contar, só leitura, as autoavaliações já gravadas para o dono decidir o que fazer com elas.
  6. Registrar prova, contagem e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não exigir compra ou lead para avaliar (fica na decisão dos planos); não apagar avaliações existentes; não apagar nem reprovar avaliação existente sem ordem do dono.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_dono_nao_avalia_a_propria_empresa.sql (novo)`; `src/lib/rls-contract.test.ts`; `supabase/seed.sql`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: dono da empresa insere avaliação da própria empresa → erro 42501
  - [ ] Teste: outro usuário logado insere avaliação → 201 e `status` = 'pending'
  - [ ] `npx vitest run src/lib/rls-contract.test.ts` → passa
  - [ ] `SELECT with_check FROM pg_policies WHERE tablename='company_reviews' AND cmd='INSERT'` em produção cita `owner_id`
  - [ ] Contagem de avaliações com autor igual ao dono da empresa anotada na PR (número)
  - [ ] `SELECT count(*) FROM pg_policies WHERE tablename='company_reviews' AND cmd='INSERT'` → 1 (sem policy antiga sobrando)
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: A policy de INSERT de `company_reviews` em produção recusa autor igual ao dono da empresa.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E052)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Recriar a policy anterior (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E053 · Deixar só o servidor gravar evento de violação de CSP e aplicar em produção

- **Rastreio:** OBS-06
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E045, E046, E047, E048, E049, E050
- **Objetivo de negócio:** Só o servidor grava alerta de violação de segurança; conta logada deixa de poder encher a tela de alertas falsos.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria publica em OBS-06 que a policy de INSERT de `csp_violation:%` em `security_events` vale também para `authenticated` (`supabase/migrations/20261202180000_csp_report_pode_gravar.sql:20-25`). O caminho normal é o servidor com chave administrativa (`csp-report.ts:147-155`). Reconfirmar antes de mexer. A PR desta etapa traz a migration, o teste e o SQL de volta. Nenhum workflow aplica migration: depois do merge ela é aplicada à mão no banco `styrwgbaiexckidrmnha` e provada pelo objeto (`AGENTS.md:255-279`).
- **Escopo, fazer:**
  1. Migration nova que tira `authenticated` e `anon` da policy de INSERT de `csp_violation` e revoga o INSERT desses papéis em `security_events`
  2. Confirmar com `rg "security_events" src` que nenhum código de navegador grava na tabela; o site que já está no ar grava pelo servidor
  3. Teste no banco do CI: sessão de usuário comum recebe recusa ao inserir `csp_violation:teste`
  4. SQL de volta no cabeçalho (policy e GRANT anteriores); abrir a PR e deixá-la aberta para o dono
  5. Com o sim do dono, mergear a PR e aplicar a migration à mão no banco de produção
  6. Registrar a versão em `supabase_migrations.schema_migrations`
  7. Provar pelo objeto com as consultas do checklist e colar as saídas na PR
- **Escopo, NÃO fazer:** Não mexer no teto de 300 relatórios por minuto nem nas policies de leitura; não aplicar sem o sim do dono; não apagar eventos antigos de `security_events`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_csp_evento_so_pelo_servidor.sql (novo)`; `src/lib/rls-contract.test.ts`; `src/lib/schema-guards.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Banco do CI: INSERT de `csp_violation:teste` com sessão de usuário comum → erro de permissão
  - [ ] Banco do CI: o mesmo INSERT com a chave administrativa → 1 linha gravada
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa com a guarda nova da policy
  - [ ] `SELECT roles FROM pg_policies WHERE tablename = 'security_events' AND cmd = 'INSERT'` → nenhuma linha com `authenticated` ou `anon`
  - [ ] `SELECT has_table_privilege('authenticated', 'public.security_events', 'INSERT')` → `false`
  - [ ] Relatório de CSP enviado ao endpoint público gera linha nova `csp_violation:%` em `security_events`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Relatório de CSP enviado ao endpoint público continua gerando linha em `security_events`
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E053)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Recriar a policy e o GRANT anteriores com o SQL de volta do cabeçalho.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E054 · Verificar a onda 2 em produção: dado de um não pode ser lido, forjado ou apagado por outro

- **Rastreio:** IDs tratados na onda 2 (46, ver matriz)
- **Onda / ordem:** Onda 2 · depois de E016 a E053 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que uma conta não lê, não forja e não apaga dado de outra, e que as chaves trocadas valem.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 2 vai da E016 à E053. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E016 a E053 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E018) Visita a uma página de produto em produção grava 1 linha em `product_views` com o trigger do teto ligado
  - [ ] (E023) Home, /buscar e /categorias respondem 200 com produto no HTML 10 min depois da desativação
  - [ ] (E024) Variáveis de produção na Vercel: todas aparecem em rg "process\.env\.|import\.meta\.env\." src
  - [ ] (E025) cron.job_run_details tem execução nova nos 15 min seguintes à troca (rotinas seguem rodando)
  - [ ] (E026) Aba Security do repositório lista Dependabot, secret scanning e code scanning como ativos
  - [ ] (E029) Na manhã seguinte ao job das 04:20 UTC: net._http_response do indexnow com status 200
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
