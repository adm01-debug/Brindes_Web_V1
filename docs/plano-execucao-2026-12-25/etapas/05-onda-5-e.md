# Onda 5: Base: esteira, testes com papel real, ambiente de teste e volta de versão (parte 5 de 5): E111 a E116

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E111 · Criar scripts/docs-numeros.mjs e trocar os números escritos à mão por blocos gerados

- **Rastreio:** DOC-03, DOC-03.01, DOC-03.02, DOC-03.04, DOC-03.05
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E105, E107, E108, E110, E114, E115
- **Objetivo de negócio:** Os números que os documentos citam passam a ser contados por máquina, e não escritos à mão e esquecidos.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Os documentos citam 147 migrations (`docs/README.md:10,40`, `docs/BANCO-DE-DADOS.md:5`), 592 testes em 41 arquivos (`README.md:43,49`), 45 módulos (`:42`) e 91 policies (`BANCO-DE-DADOS.md:50`). Medido hoje: 180 migrations, 49 arquivos de teste, 49 módulos; 697 testes segundo `AGENTS.md:206`. O script não existe.
- **Escopo, fazer:**
  1. Criar `scripts/docs-numeros.mjs`: conta migrations, arquivos de teste, módulos de `src/lib` e buckets pelos arquivos; policies e jobs no banco, se houver conexão
  2. Gravar os números em blocos marcados (início e fim) em `docs/README.md` e `docs/BANCO-DE-DADOS.md`; o modo `--check` sai com erro se divergir
  3. Rodar o script, trocar os números escritos à mão pelos blocos e alinhar `AGENTS.md:206-207,250` (42 + 8 arquivos não soma 49; 169 migrations)
  4. Acrescentar o script `docs:numeros` em `package.json`
- **Escopo, NÃO fazer:** Não ligar o `--check` na CI nesta etapa (PR com `.github/` fica aberta para o dono); não ler o banco de produção.
- **Arquivos/objetos esperados:** `scripts/docs-numeros.mjs (novo)`; `docs/README.md`; `docs/BANCO-DE-DADOS.md`; `AGENTS.md`; `package.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `node scripts/docs-numeros.mjs --check` → sai com código 0 logo após gerar
  - [ ] Criar um arquivo vazio em `supabase/migrations/` e rodar `--check` → sai com código diferente de 0
  - [ ] `rg -n "147 migrations|592" docs/README.md docs/BANCO-DE-DADOS.md` → 0 linhas
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E111)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E112 · Ligar o --check dos números dos documentos na CI

- **Rastreio:** DOC-03
- **Onda / ordem:** Onda 5 · depois de E111 · paralelizável com E106, E108, E109, E110, E113, E114
- **Objetivo de negócio:** Documento com número velho passa a reprovar a PR, em vez de ficar errado por semanas.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A CI (`.github/workflows/ci.yml`) monta o banco pelas migrations e roda typecheck, lint e testes, mas nada compara os números dos documentos com o repositório. O `--check` de `scripts/docs-numeros.mjs` só roda à mão. PR que toca `.github/` fica aberta para o dono (`.github/CODEOWNERS`).
- **Escopo, fazer:**
  1. Acrescentar em `ci.yml`, depois do passo `Banco descartável a partir das migrations`, o passo `node scripts/docs-numeros.mjs --check`
  2. Passar ao script a conexão do banco local da CI para contar policies e jobs (hoje só `API_URL` e `ANON_KEY` são exportados, `ci.yml:73`)
  3. Abrir a PR e deixá-la aberta para o dono
- **Escopo, NÃO fazer:** Não mudar os outros passos nem o nome do check obrigatório `Typecheck, lint e testes`.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `scripts/docs-numeros.mjs`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Em PR de prova, migration nova sem rodar o script → o passo novo falha no job `Typecheck, lint e testes`
  - [ ] Com os blocos regenerados → o passo novo passa
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E112)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter a PR; a CI volta a não conferir os números.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E113 · Criar a página única de incidentes: quem atende, 10 primeiros minutos, site fora, chave e rotina

- **Rastreio:** OBS-D07-03, OPER-04, OBS-OPS-01
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E108, E109, E110, E112, E114, E115
- **Objetivo de negócio:** Quando o site cai ou uma chave precisa ser trocada, quem atende segue um passo a passo único, sem procurar em vários documentos.
- **Tipo:** docs · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D17 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** `docs/OPERACAO.md` só tem roteiro para rate limit da Vercel (`:70`) e migrations (`:49`). O diagnóstico de 503 por pausa da Vercel está no fim de `docs/ROADMAP.md:1478-1501` e a regra das chaves em `AGENTS.md:165-186`. Os roteiros de volta de versão (OPER-01) e de backup (INF-01) são de outras áreas. Nenhum documento define responsável, contato ou prazo. O mais perto é `docs/ROADMAP.md:1493-1497` ("pare e chame o dono da conta"), sem dizer quem nem como. Não há caminho de correção urgente descrito (`docs/AUDITORIA-2026-12.md:1346`). O repositório é público: contato não pode ficar nele.
- **Escopo, fazer:**
  1. Criar `docs/RUNBOOK.md` com 3 cenários completos: site fora do ar (ler `X-Vercel-Error` primeiro), trocar chave e desligar rotina agendada (`cron.alter_job`)
  2. Em cada cenário: passos numerados, `Tempo esperado:` e `Último ensaio:` (data ou `nunca ensaiado`)
  3. Incluir `voltar versão` e `restaurar banco` só como seção com link para os roteiros de OPER-01 e INF-01, sem duplicar
  4. Apontar para o runbook em `docs/README.md` e em `docs/OPERACAO.md`
  5. Criar `docs/INCIDENTE.md` de uma página: quem recebe o aviso (papel, não nome), o que conferir nos 10 primeiros minutos e quando acionar ajuda.
  6. Incluir o caminho de correção urgente: branch, PR, check obrigatório, quem mescla, e quando voltar versão em vez de corrigir.
  7. Guardar nomes e contatos em local fora do repositório indicado pelo dono e citar só onde ficam.
- **Escopo, NÃO fazer:** Não escrever valor, formato ou local de credencial; não redigir os roteiros de volta de versão e de backup. Não publicar telefone, e-mail ou nome de pessoa; não duplicar o roteiro de volta de versão (apontar para `OPERACAO.md`).
- **Arquivos/objetos esperados:** `docs/RUNBOOK.md (novo)`; `docs/README.md`; `docs/OPERACAO.md`; `docs/INCIDENTE.md (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -c "^## " docs/RUNBOOK.md` → 5
  - [ ] `rg -c "Último ensaio:" docs/RUNBOOK.md` → 3 ou mais
  - [ ] `rg -l "RUNBOOK.md" docs/README.md docs/OPERACAO.md` → os 2 arquivos
  - [ ] `wc -l docs/INCIDENTE.md` → até 80 linhas, com as seções "Quem recebe", "10 primeiros minutos", "Quando pedir ajuda" e "Correção urgente"
  - [ ] `rg -n '[A-Za-z0-9._-]+@[A-Za-z0-9-]+\.' docs/INCIDENTE.md` → 0 linhas (sem e-mail)
  - [ ] `rg -n 'INCIDENTE.md' docs/README.md` → 1 linha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E113)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist.
- **Rollback:** Reverter a PR de documento / Apagar o arquivo e o link.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E114 · Testar no CI, com dono e admin logados, o envio de foto, o kit e o reenvio para análise

- **Rastreio:** NEG-03, NEG-04
- **Onda / ordem:** Onda 5 · depois da preparação (E001 a E005) · paralelizável com E109, E110, E111, E112, E113, E115
- **Objetivo de negócio:** Foto de produto, kit e reenvio de rejeitado ficam protegidos contra nova quebra silenciosa.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As correções de NEG-03 (20261225160000) e NEG-04 (20261225180000) só têm guarda textual: src/lib/schema-guards.test.ts lê o SQL das migrations (linhas 140-176 e 1653-1690, segundo a revalidação). Nenhum teste insere foto como dono, cria kit como admin ou chama o reenvio com sessão real.
- **Escopo, fazer:**
  1. No seed local, garantir dono com empresa aprovada, um produto rejeitado e um usuário admin.
  2. Testes com sessão real: dono insere e reordena `product_images`; admin cria e edita kit.
  3. Dono chama `request_product_remoderation` e `request_company_remoderation`: rejeitado volta a `pending`; UPDATE direto de status pelo dono continua barrado.
- **Escopo, NÃO fazer:** Não apontar o teste para produção; não mexer em .github/; reutilizar a semente da área de testes se já existir.
- **Arquivos/objetos esperados:** `src/lib/rls-contract.test.ts`; `supabase/seed.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/rls-contract.test.ts` → casos 'foto do dono', 'kit do admin' e 'reenvio' passam
  - [ ] Teste: UPDATE direto de `moderation_status` pelo dono → erro com 'não permitida'
  - [ ] `rg -n "request_product_remoderation" src/lib/rls-contract.test.ts` → ao menos 1 chamada
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E114)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Reverter o commit; só teste e semente local mudam.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E115 · Conferir types.ts contra o banco local em um passo do CI

- **Rastreio:** TIP-01
- **Onda / ordem:** Onda 5 · depois de E072 · paralelizável com E108, E109, E110, E111, E113, E114
- **Objetivo de negócio:** Migration nova sem atualizar os tipos passa a reprovar a PR, em vez de quebrar na tela do cliente.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** .github/workflows/ci.yml sobe um Supabase local pelas migrations (linhas 48-84) e depois roda os testes (:102-103); nada compara src/integrations/supabase/types.ts com o schema. O teste schema-guards.test.ts:554 cobre só RPCs apagadas. PR que mexe em .github/ fica aberta para o dono (.github/CODEOWNERS).
- **Escopo, fazer:**
  1. Depois do passo "Banco descartável" (ci.yml:54-84), acrescentar passo que roda `supabase gen types typescript --local --schema public > /tmp/types.ts`.
  2. No mesmo passo: `npx prettier --write /tmp/types.ts` e `diff -u src/integrations/supabase/types.ts /tmp/types.ts`.
  3. Se o primeiro diff não sair limpo, regenerar types.ts na mesma PR e explicar cada diferença na descrição.
  4. Documentar em CONTRIBUTING.md o comando de regenerar os tipos depois de cada migration.
- **Escopo, NÃO fazer:** Não renomear o job "Typecheck, lint e testes" (check obrigatório) nem trocar a versão do CLI.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `src/integrations/supabase/types.ts`; `CONTRIBUTING.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Run do CI na PR mostra o passo novo com diff vazio (exit 0)
  - [ ] Commit de prova com migration que cria coluna sem regenerar tipos → o passo falha (anexar o run e remover o commit)
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E115)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o commit do ci.yml; o passo deixa de existir.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E116 · Verificar a onda 5 em produção: base: esteira, testes com papel real, ambiente de teste e volta de versão

- **Rastreio:** IDs tratados na onda 5 (47, ver matriz)
- **Onda / ordem:** Onda 5 · depois de E082 a E115 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que a esteira barra erro antes de publicar, que os testes usam papel real e que a volta de versão funciona.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 5 vai da E082 à E115. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E082 a E115 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E083) Commit com CI vermelho na `main` não gera deployment de produção na Vercel
  - [ ] (E085) `commit` de `/api/public/health` em produção = SHA apontado pela tag `v*` mais recente
  - [ ] (E087) A issue seguinte da vigia não marca como "toca código" uma branch que só altera `docs/`
  - [ ] (E097) Depois do ensaio, a produção serve a publicação mais recente (`/api/public/health` 200 com `db: ok`)
  - [ ] (E100) No dia seguinte existe nova cópia datada, criada pelo agendamento sem ação manual
  - [ ] (E101) Na data do ensaio, o backup ou a cópia externa mais recente tem menos de 24 h
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
