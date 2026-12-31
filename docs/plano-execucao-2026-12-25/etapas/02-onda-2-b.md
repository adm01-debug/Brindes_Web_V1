# Onda 2: Dado de um não pode ser lido, forjado ou apagado por outro (parte 2 de 6): E023 a E028

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E023 · Trocar a chave secreta da Supabase e desativar as chaves legadas anon e service_role

- **Rastreio:** SEG-01, INF-03, RM-0.2
- **Onda / ordem:** Onda 2 · depois de E006, E022 · paralelizável com E018, E019, E020, E021, E024, E026
- **Objetivo de negócio:** A chave mestra que ficou exposta até dezembro para de funcionar para quem a copiou.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D03 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** SEG-01: troca pendente desde 06/12 (docs/SEGURANCA.md:124-137). O servidor lê SUPABASE_SECRET_KEY e só usa a legada se a moderna faltar (src/integrations/supabase/client.server.ts:40-41, PR #169). A moderna troca sozinha no painel e só exige atualizar a variável na Vercel (AGENTS.md:178-181). Reconfirmar antes de mexer. A service_role legada é a chave exposta (SEG-01) e segue ativa. A Supabase desativa anon e service_role legadas juntas em Settings › API Keys, mostra o último uso e permite reativar. O .env versionado usa chave sb_publishable, mas AGENTS.md:178-179 diz que desativar derruba o site: resolver pelo inventário antes.
- **Escopo, fazer:**
  1. Dono: em Settings › API Keys criar nova chave secreta e gravar o valor em SUPABASE_SECRET_KEY na Vercel (produção), sem passar por chat nem repositório.
  2. Publicar a main de novo, esperar READY e conferir /api/public/health e um POST inválido em /api/public/hooks/product-view (espera 400).
  3. Dono: apagar a chave secreta antiga no mesmo painel e anotar data e hora.
  4. Ler o último uso das duas legadas no painel; se houver uso recente, achar o consumidor (Lovable, conector, script) e migrar antes.
  5. Dono: remover SUPABASE_SERVICE_ROLE_KEY da Vercel e publicar; o código segue na moderna (client.server.ts:40-41).
  6. Dono: desativar as legadas no painel (ou PUT /v1/projects/<ref>/api-keys/legacy?enabled=false) na janela escolhida.
  7. Conferir em seguida o site, o login por e-mail e senha e uma gravação pelo servidor.
- **Escopo, NÃO fazer:** Não tocar nas chaves legadas nem na senha do banco nesta etapa; não registrar valor de chave em PR, log ou documento. Não trocar o segredo JWT do projeto como atalho: isso encerra a sessão de todos os usuários.
- **Arquivos/objetos esperados:** `src/integrations/supabase/client.server.ts (só leitura)`; `AGENTS.md (só leitura: linhas 165-182)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Settings › API Keys lista 1 chave secreta, criada na data da troca
  - [ ] Requisição REST ao projeto com a chave secreta antiga → 401
  - [ ] GET https://brindes-web-v1.vercel.app/api/public/health → 200 com "db":"ok" depois de apagar a antiga
  - [ ] GET <url do projeto>/rest/v1/categories com a service_role legada → 401
  - [ ] GET https://brindes-web-v1.vercel.app/api/public/health → 200 com "db":"ok"
  - [ ] Login com e-mail e senha em /auth com a conta de teste → abre /painel
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Visita real a /produto/<id>, de rede ainda não contada, soma 1 em SELECT count(*) FROM product_views
  - [ ] Em produção: Home, /buscar e /categorias respondem 200 com produto no HTML 10 min depois da desativação
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E023)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Criar outra chave secreta e gravar na Vercel; a legada segue de reserva por enquanto / Reativar as legadas no mesmo painel (reversível) e recolocar a variável na Vercel.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E024 · Remover da Vercel as credenciais que o código não lê (POSTGRES_* e SUPABASE_JWT_SECRET)

- **Rastreio:** SEG-07
- **Onda / ordem:** Onda 2 · depois de E006, E022 · paralelizável com E019, E020, E021, E023, E026, E028
- **Objetivo de negócio:** Uma falha no servidor do site deixa de poder entregar junto a senha do banco.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-07: a integração da Vercel mantém em produção POSTGRES_URL, POSTGRES_PRISMA_URL, POSTGRES_URL_NON_POOLING, POSTGRES_PASSWORD, POSTGRES_USER e SUPABASE_JWT_SECRET sem leitura no código (AGENTS.md:184-186; rg "process\.env\.(POSTGRES|SUPABASE_JWT)" src → 0). SUPABASE_SECRET_KEY saiu da lista: é lida desde a PR #169.
- **Escopo, fazer:**
  1. Publicar uma prévia sem as 6 variáveis e conferir nela /api/public/health e uma página de produto.
  2. Dono: desligar os prefixos POSTGRES_* e o JWT na integração Supabase da Vercel, ou apagar as 6 variáveis de produção.
  3. Publicar a main, repetir a conferência em produção e atualizar AGENTS.md:184-186 com a data da remoção.
- **Escopo, NÃO fazer:** Não apagar SUPABASE_URL, SUPABASE_SECRET_KEY, PRODUCT_VIEW_SALT nem os segredos dos hooks.
- **Arquivos/objetos esperados:** `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Lista de variáveis de produção na Vercel: 0 nome começando por POSTGRES_ e 0 SUPABASE_JWT_SECRET
  - [ ] GET https://brindes-web-v1.vercel.app/api/public/health → 200 com "db":"ok" na publicação sem as variáveis
  - [ ] rg -n "SUPABASE_JWT_SECRET" AGENTS.md → o trecho traz a data da remoção
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Variáveis de produção na Vercel: todas aparecem em rg "process\.env\.|import\.meta\.env\." src
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E024)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Religar os prefixos na integração da Vercel recria as variáveis.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E025 · Trocar a senha do banco e atualizar todo lugar que guarda a URL de conexão

- **Rastreio:** SEG-01, INF-03, RM-0.2
- **Onda / ordem:** Onda 2 · depois de E024, E023 · paralelizável com E020, E021, E026, E028, E029, E030
- **Objetivo de negócio:** Quem copiou a URL de conexão do banco durante a exposição perde o acesso direto aos dados.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D03 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** SEG-01 e INF-03: a função removida em 06/12 entregava também a URL de conexão do banco (docs/SEGURANCA.md:15-22). O site não usa a senha (rg "process\.env\.POSTGRES" src → 0); quem usa são os agentes que aplicam migration por psql (AGENTS.md:266-275) e os conectores de banco. Reconfirmar antes de mexer.
- **Escopo, fazer:**
  1. Com o inventário, listar cada lugar que guarda a senha: arquivo local de credenciais, conectores de banco e scripts.
  2. Dono: redefinir a senha do banco nas configurações de Database da Supabase, na janela escolhida. ⚠ confirmar o nome do menu
  3. Atualizar cada lugar da lista e provar com SELECT 1 pelo pooler usando a senha nova.
- **Escopo, NÃO fazer:** Não gravar a senha em repositório, PR, issue ou chat; não recriar as variáveis POSTGRES_* na Vercel.
- **Arquivos/objetos esperados:** `AGENTS.md (só leitura: linhas 266-279)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] psql pelo pooler com a senha antiga → erro de autenticação
  - [ ] psql pelo pooler com a senha nova: SELECT 1 → 1
  - [ ] GET https://brindes-web-v1.vercel.app/api/public/health → 200 com "db":"ok" depois da troca
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: cron.job_run_details tem execução nova nos 15 min seguintes à troca (rotinas seguem rodando)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E025)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Não há volta para a senha antiga; se algo parar, atualizar o consumidor que ficou de fora.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E026 · Ligar Dependabot, varredura de segredos, bloqueio de push e CodeQL no repositório

- **Rastreio:** SEG-03
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E022, E023, E024, E025, E028, E029
- **Objetivo de negócio:** O próximo segredo publicado ou pacote vulnerável gera aviso em vez de passar em silêncio.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-03: alertas e correções do Dependabot, varredura de segredos e bloqueio de push desligados, sem análise de código (auditoria de 25/12; a API respondeu 403 na revalidação de 31/12). Em .github só há CODEOWNERS, modelo de PR e 3 workflows. São gratuitos em repositório público; se virar privado, conferir o custo antes.
- **Escopo, fazer:**
  1. Agente: preparar os comandos gh api: PUT vulnerability-alerts, PUT automated-security-fixes e PATCH security_and_analysis (secret_scanning e push_protection).
  2. Dono: executar os comandos ou ligar as mesmas 4 opções nas configurações de segurança do repositório, e ligar o CodeQL pelo modo padrão. ⚠ confirmar o menu
  3. Listar os alertas que abrirem (segredo, dependência e código) e anotar as quantidades no registro da etapa.
- **Escopo, NÃO fazer:** Não criar dependabot.yml, npm audit no CI nem fixar actions por SHA aqui: é CICD-08, de outra área.
- **Arquivos/objetos esperados:** `.github/ (sem arquivo novo: configuração do repositório no GitHub)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] gh api repos/adm01-debug/Brindes_Web_V1 --jq .security_and_analysis.secret_scanning.status → enabled
  - [ ] gh api repos/adm01-debug/Brindes_Web_V1 --jq .security_and_analysis.secret_scanning_push_protection.status → enabled
  - [ ] gh api repos/adm01-debug/Brindes_Web_V1/code-scanning/default-setup --jq .state → configured
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Aba Security do repositório lista Dependabot, secret scanning e code scanning como ativos
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E026)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Desligar as mesmas opções nas configurações do repositório.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E027 · Registrar a troca das chaves com data, fechar os alertas de segredo e criar a rotina anual

- **Rastreio:** SEG-01, INF-03, RM-0.2, SEG-03
- **Onda / ordem:** Onda 2 · depois de E023, E025, E026 · paralelizável com E020, E021, E029, E030, E031, E033
- **Objetivo de negócio:** O próximo agente lê que a troca foi feita e quando, e ela vira rotina anual em vez de pendência sem fim.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** docs/SEGURANCA.md:5 ('URGENTE') e :124-137, docs/ROADMAP.md:37 (0.2) e :388 (5b) dizem que a troca está pendente. SEGURANCA.md:134-135 afirma que não existe rotação por API; hoje a Supabase desativa as legadas por API. Aceite da auditoria: chave antiga recusada, site saudável e data em SEGURANCA.md.
- **Escopo, fazer:**
  1. Trocar esses trechos por: o que foi trocado, data, quem fez e a prova (401 da chave antiga, health 200), sem valor de chave.
  2. Acrescentar em docs/OPERACAO.md o roteiro anual na ordem usada: secreta moderna, legadas, senha do banco.
  3. Corrigir AGENTS.md:178-179 conforme o inventário e fechar como revogado cada alerta de segredo que aponta para chave já trocada.
- **Escopo, NÃO fazer:** Não marcar como feito sem a prova das 3 etapas de troca; não reescrever histórico do git (AGENTS.md:13-22).
- **Arquivos/objetos esperados:** `docs/SEGURANCA.md`; `docs/ROADMAP.md`; `docs/OPERACAO.md`; `AGENTS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] rg -n "URGENTE|nunca foram trocadas|PENDENTE . prioridade" docs/SEGURANCA.md docs/ROADMAP.md → 0 linha sobre as chaves
  - [ ] rg -n -i "troca anual das chaves" docs/OPERACAO.md → 1 ou mais
  - [ ] gh api "repos/adm01-debug/Brindes_Web_V1/secret-scanning/alerts?state=open" --jq length → 0
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E027)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter o commit de documentação.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E028 · Identificar o visitante pelo cabeçalho da Vercel e avisar quando PRODUCT_VIEW_SALT faltar

- **Rastreio:** SEG-05, SEG-12, INF-VAR-PRODUCT_VIEW_SALT
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E024, E025, E026, E029, E030, E031
- **Objetivo de negócio:** Visita e limite de envio deixam de ser contornados por cabeçalho, e a falta da variável passa a gerar aviso.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** SEG-05: src/lib/client-ip.ts:39 lê primeiro cf-connecting-ip, escrito pela Cloudflare; o site está na Vercel, então o cliente pode enviá-lo (deduzido do código, não testado). Usam getClientIp os hooks product-view, web-vitals, csp-report e indexnow em src/routes/api/public/hooks. client-ip.test.ts:9 cobra a ordem antiga. SEG-12: src/lib/ip-hash.ts:14-17 cai num valor fixo do repositório público quando PRODUCT_VIEW_SALT falta, sem log nem erro. O único uso é hooks/product-view.ts:87. docs/ROADMAP.md:1011 marca a variável como 'indeterminada' na Vercel; a auditoria de 25/12 a viu na lista de nomes. Reconfirmar antes de mexer.
- **Escopo, fazer:**
  1. Em getClientIp, ler x-vercel-forwarded-for e depois x-real-ip; aceitar cf-connecting-ip só com variável de ambiente explícita. ⚠ confirmar o cabeçalho na doc da Vercel
  2. Atualizar o comentário do arquivo (linhas 13-19) e os casos de src/lib/client-ip.test.ts.
  3. Acrescentar o caso do aceite: a mesma requisição com cf-connecting-ip forjado devolve o mesmo identificador.
  4. Em hashIp, quando a variável faltar com NODE_ENV=production, emitir console.error uma vez por instância citando o nome da variável.
  5. Cobrir em src/lib/ip-hash.test.ts: sem a variável em produção o aviso sai 1 vez; com a variável, nenhuma.
  6. Citar o aviso na linha de PRODUCT_VIEW_SALT da tabela de docs/OPERACAO.md.
- **Escopo, NÃO fazer:** Não mover o contador para banco ou borda nesta etapa (decisão própria); não mudar a regra do último elemento do XFF. Não lançar erro nem gravar hash nulo: a rota de visita precisa seguir respondendo 204 (product-view.ts:98-103).
- **Arquivos/objetos esperados:** `src/lib/client-ip.ts`; `src/lib/client-ip.test.ts`; `src/lib/ip-hash.ts`; `src/lib/ip-hash.test.ts`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] npx vitest run src/lib/client-ip.test.ts → todos passam, incluindo o caso de cf-connecting-ip forjado
  - [ ] rg -n "x-vercel-forwarded-for" src/lib/client-ip.ts → 1 ou mais
  - [ ] npx tsc --noEmit → 0 erro
  - [ ] npx vitest run src/lib/ip-hash.test.ts → todos passam, com o caso novo do aviso
  - [ ] rg -n "console.error" src/lib/ip-hash.ts → 1 ocorrência
  - [ ] npx eslint src/lib/ip-hash.ts → 0 erro
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: 30 POST inválidos seguidos em /api/public/hooks/product-view com cf-connecting-ip variado → aparece 429
  - [ ] Em produção: Logs de runtime da Vercel em 24 h: 0 linha com o aviso de PRODUCT_VIEW_SALT ausente
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E028)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter o PR / Reverter o PR; o comportamento volta ao de hoje.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
