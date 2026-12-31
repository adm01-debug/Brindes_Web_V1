# Onda 1: Portal no ar e promessa verdadeira na tela (parte 1 de 2): E006 a E013

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E006 · Tirar a pausa do projeto na Vercel e provar que a main voltou a publicar

- **Rastreio:** INF-04, CICD-01, RM-10-PAUSA-2812
- **Onda / ordem:** Onda 1 · depois da preparação (E001 a E005) · paralelizável com E008, E013, E014
- **Objetivo de negócio:** O portal volta a abrir para comprador e anunciante, e o que já foi mesclado chega ao ar.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Medido em 31/12: /api/public/health responde 503 DEPLOYMENT_PAUSED; as 8 últimas publicações de produção estão BLOCKED (28/12 16h41 a 29/12 13h07) e a última READY é e7b3afa (27/12 18h32). Não há correção por código (docs/ROADMAP.md:1478-1502). A fila parada só tem documentos e 1 migration.
- **Escopo, fazer:**
  1. Agente: rodar curl -s -i no domínio, confirmar o cabeçalho X-Vercel-Error: DEPLOYMENT_PAUSED e anotar a hora.
  2. Dono: no painel da Vercel, ler o aviso do projeto e Billing › Spend Management do time, anotar o motivo e clicar em Resume Project.
  3. Dono ou agente autorizado: pedir nova publicação do HEAD da main (Redeploy) e acompanhar até READY.
  4. Registrar motivo, hora e commit no ar em docs/ROADMAP.md, na seção de 28/12, em PR só de documento.
- **Escopo, NÃO fazer:** Não procurar bug em código nem mexer em workflow ou variável enquanto a resposta trouxer X-Vercel-Error.
- **Arquivos/objetos esperados:** `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] curl -s https://brindes-web-v1.vercel.app/api/public/health → HTTP 200 e corpo com "db":"ok"
  - [ ] curl -s -i https://brindes-web-v1.vercel.app/ → resposta sem o cabeçalho X-Vercel-Error
  - [ ] API da Vercel: última publicação de produção com state READY e SHA igual ao HEAD da main
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: GET /api/public/health → 200 com "db":"ok" em 3 leituras com 10 min de intervalo
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E006)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Não se aplica: retomar o projeto não altera código nem banco.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E007 · Aplicar em produção a migration 20261226234500 do carrinho, se a leitura mostrar que falta

- **Rastreio:** NEG-02
- **Onda / ordem:** Onda 1 · depois de E005 · paralelizável com E008, E010, E011, E012, E013, E014
- **Objetivo de negócio:** Visitante sem conta volta a conseguir enviar o carrinho de orçamento ao vendedor.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Só executar se E005 achar `prosecdef` = false. A migration supabase/migrations/20261226234500_orcamento_volta_a_gravar_lead.sql já está na main (PR #165) e tem um bloco DO (linhas 163-185) que falha se a função não ficar SECURITY DEFINER com `search_path` fixo.
- **Escopo, fazer:**
  1. Com o sim do dono, aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f`, como manda AGENTS.md (seção 'Mergear a PR não aplica a migration no banco').
  2. Provar pelo objeto: `prosecdef`, `proconfig` e EXECUTE só para `anon` e `authenticated`.
  3. Registrar a prova e a data em docs/ROADMAP.md, na mesma nota da etapa de leitura.
- **Escopo, NÃO fazer:** Não editar a migration já mergeada; não mexer no trigger `leads_rate_limit` aqui; não dar SELECT em `leads` a `anon`.
- **Arquivos/objetos esperados:** `supabase/migrations/20261226234500_orcamento_volta_a_gravar_lead.sql`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `SELECT prosecdef FROM pg_proc WHERE proname='submit_quote_cart'` em produção → true
  - [ ] `SELECT has_function_privilege('anon','public.submit_quote_cart(jsonb,jsonb)','EXECUTE')` → true
  - [ ] `SELECT has_table_privilege('anon','public.leads','SELECT')` → false
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `pg_get_functiondef` de `submit_quote_cart` em produção mostra SECURITY DEFINER e `search_path=public`.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E007)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a definição de 20261225150000; o carrinho volta a falhar para visitante.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E008 · Preparar migration: limite de pedidos passa a contar envios do carrinho, não itens

- **Rastreio:** NEG-08
- **Onda / ordem:** Onda 1 · depois da preparação (E001 a E005) · paralelizável com E006, E007, E010, E011, E012, E013
- **Objetivo de negócio:** O pedido maior, com 6 ou mais itens da mesma loja, deixa de ser recusado inteiro.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `leads_rate_limit` (supabase/migrations/20260716194104_74d8e5cc-846d-424d-b27c-56716d7dca00.sql:103-119, trigger `leads_rate_limit_trg`) barra o 6º lead por hora do mesmo e-mail e empresa. `submit_quote_cart` grava 1 lead por item (20261226234500:139-141, até 50). Com o carrinho de volta, 6 itens da mesma loja derrubam o pedido.
- **Escopo, fazer:**
  1. Criar migration em que as linhas da mesma transação do carrinho contam como 1 envio (ex.: marca posta pela RPC, ou `created_at` distinto, que usa `now()`).
  2. Manter o limite por hora e por dia para envios separados e o registro em `security_events`.
  3. Acrescentar produto aprovado ao seed local e testar: carrinho com 6 e com 50 itens da mesma loja grava todos; o 6º envio separado na hora é recusado.
  4. Deixar a PR aberta para o dono, com o SQL de volta (definição atual da função) no corpo.
- **Escopo, NÃO fazer:** Não aplicar em produção nesta etapa; não aumentar o limite de 5 por hora; não criar `lead_items` aqui.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_limite_de_lead_conta_envio.sql (novo)`; `src/lib/rls-contract.test.ts`; `supabase/seed.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/rls-contract.test.ts` → caso 'carrinho com 6 itens da mesma loja' devolve `leads_created` = 6
  - [ ] Teste do 6º envio separado na mesma hora → erro 22023 com 'Limite de envios atingido'
  - [ ] `rg -l "FUNCTION public.leads_rate_limit" supabase/migrations | sort | tail -1` → a migration nova
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E008)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E009 · Aplicar em produção o limite de pedidos por envio e provar pela função

- **Rastreio:** NEG-08
- **Onda / ordem:** Onda 1 · depois de E008 · paralelizável com E010, E011, E012, E013, E014
- **Objetivo de negócio:** Comprador com carrinho grande passa a ter o pedido aceito em produção.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A migration preparada em E008 troca só a função `leads_rate_limit`; o trigger `leads_rate_limit_trg` em `public.leads` não muda. O site publicado chama `submit_quote_cart` com o mesmo formato (src/routes/orcamento.index.tsx:115-128), então é compatível com o que está no ar.
- **Escopo, fazer:**
  1. Com o sim do dono, mergear a PR e aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f`.
  2. Provar com `pg_get_functiondef('public.leads_rate_limit()'::regprocedure)` e conferir que o trigger segue habilitado.
  3. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não desabilitar o trigger nem limpar `security_events`; não testar com pedido real de cliente.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_limite_de_lead_conta_envio.sql`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `pg_get_functiondef` de `leads_rate_limit` em produção contém a regra por envio da migration nova
  - [ ] `SELECT tgenabled FROM pg_trigger WHERE tgname='leads_rate_limit_trg'` → 'O'
  - [ ] `SELECT prosecdef FROM pg_proc WHERE proname='leads_rate_limit'` em produção → true
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, a função `leads_rate_limit` é a nova e o trigger está ativo em `public.leads`.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E009)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a função de 20260716194104 (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E010 · Trocar 'Você já está no ar' por mensagem que fala da aprovação e do e-mail de confirmação

- **Rastreio:** AUTN-05, NEG-10, OBS-AUTN-01
- **Onda / ordem:** Onda 1 · depois de E006 · paralelizável com E007, E008, E009, E011, E012, E013
- **Objetivo de negócio:** O vendedor novo entende que precisa completar o perfil e esperar a aprovação para aparecer.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/auth.tsx:100 mostra 'Cadastro criado! Você já está no ar.', mas `handle_new_user` cria a empresa como `pending` (supabase/migrations/20261218040000_fecha_validacoes_server_side.sql:195-196). A linha 101 chama `goNext()` mesmo se o cadastro voltar sem sessão, caso da confirmação de e-mail ligada no painel (⚠ confirmar).
- **Escopo, fazer:**
  1. Trocar o texto da linha 100 por: 'Cadastro criado. Complete o perfil: sua empresa aparece no portal depois da aprovação.'
  2. Se `signUp` voltar sem sessão, mostrar 'Enviamos um e-mail de confirmação' e não navegar para o painel.
  3. Cobrir os dois casos em teste de contrato do arquivo.
- **Escopo, NÃO fazer:** Não mudar `handle_new_user` nem o login; aviso de moderação e conta de comprador são outras etapas.
- **Arquivos/objetos esperados:** `src/routes/auth.tsx`; `src/lib/auth-cadastro-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "já está no ar" src/routes/auth.tsx` → 0 linhas
  - [ ] `npx vitest run src/lib/auth-cadastro-contract.test.ts` → casos com sessão e sem sessão passam
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: O JavaScript publicado de /auth em produção não contém 'já está no ar'.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E010)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E011 · Tirar de /planos e /vender os números sem fonte e os benefícios que o sistema não entrega

- **Rastreio:** NEG-06, NEG-09, NEG-05
- **Onda / ordem:** Onda 1 · depois de E006 · paralelizável com E008, E009, E010, E012, E013, E014
- **Objetivo de negócio:** As páginas que captam anunciante passam a prometer só o que o portal faz hoje.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/vender.tsx:193-195 mostra '+500', '+10.000' e '+3.000' (a produção tinha 12 produtos); :94 cita 'clientes verificados'; :128 e planos.tsx:65 prometem lead por e-mail. planos.tsx:64,83,85,101,103 e vender.tsx:136,144 listam limite, CSV, kit patrocinado, relatório e cancelamento pelo painel que não existem.
- **Escopo, fazer:**
  1. Em vender.tsx, retirar os três números, o '40+' se não bater com o banco (⚠ confirmar), 'clientes verificados' (:94) e 'por e-mail' (:128).
  2. Em planos.tsx, retirar e-mail de lead, limites 20/100, CSV e analytics como exclusivos, kit patrocinado e relatório mensal; manter selo, vitrine e ordem de empresas.
  3. Ajustar as FAQs (planos.tsx:119; vender.tsx:136 e :144) para não prometer topo da busca, prioridade em leads nem cancelamento pelo painel.
  4. Criar teste de contrato que falha se algum desses textos voltar.
- **Escopo, NÃO fazer:** Não mudar preço dos planos nem construir benefício; não tocar em selo, vitrine e ordem de empresas, que funcionam.
- **Arquivos/objetos esperados:** `src/routes/vender.tsx`; `src/routes/planos.tsx`; `src/lib/promessas-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n "\+500|\+10\.000|\+3\.000|verificados que compraram" src/routes/vender.tsx` → 0 linhas
  - [ ] `rg -n "por e-mail|Até 20|Até 100|patrocinados|Relatórios mensais" src/routes/planos.tsx src/routes/vender.tsx` → 0 linhas
  - [ ] `npx vitest run src/lib/promessas-contract.test.ts` → passa
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: O HTML de /planos e /vender em produção não contém '+500', 'por e-mail' nem 'Relatórios mensais'.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E011)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E012 · Reescrever a seção 6 de /privacidade com os prazos que o banco cumpre de fato

- **Rastreio:** NEG-14
- **Onda / ordem:** Onda 1 · depois de E003, E006 · paralelizável com E008, E009, E010, E011, E013, E014
- **Objetivo de negócio:** A política de privacidade publicada passa a dizer a verdade sobre por quanto tempo cada dado fica.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D06 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** src/routes/privacidade.tsx:102-103 promete leads por até 24 meses e logs por até 180 dias. A migration 20261226210000 (linhas 23-38) pausou os expurgos de lead, segurança e auditoria, e o ROADMAP (1310-1337) registra a regra 'guardar tudo'. Conversas, perguntas e carrinhos nunca tiveram prazo.
- **Escopo, fazer:**
  1. Usar a tabela 'Retenção' gravada por E003 e a opção escolhida na decisão.
  2. Reescrever a seção 6 dado por dado (cadastro, pedidos, avisos, conversas, perguntas, carrinho, registros técnicos) com o prazo real de cada um.
  3. Criar teste de contrato que amarra cada prazo citado na página à linha correspondente da tabela.
- **Escopo, NÃO fazer:** Não criar autoatendimento de exclusão ou exportação (SEG-08, outra área); não mexer em rotina de expurgo aqui.
- **Arquivos/objetos esperados:** `src/routes/privacidade.tsx`; `src/lib/privacidade-contract.test.ts (novo)`; `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Cada prazo escrito na seção 6 tem linha igual na tabela 'Retenção' de docs/OPERACAO.md (teste de contrato passa)
  - [ ] `npx vitest run src/lib/privacidade-contract.test.ts` → passa
  - [ ] `rg -n "conversas|perguntas|carrinho" src/routes/privacidade.tsx` → os três dados aparecem na seção 6
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: O HTML de /privacidade em produção mostra a seção 6 nova, com um prazo por tipo de dado.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E012)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E013 · Mostrar no orçamento a mensagem real do banco e o erro no campo de telefone

- **Rastreio:** VAL-06, VAL-10
- **Onda / ordem:** Onda 1 · depois da preparação (E001 a E005) · paralelizável com E008, E009, E010, E011, E012, E014
- **Objetivo de negócio:** Comprador vê por que o pedido foi recusado e em qual campo, em vez de um aviso genérico que faz abandonar o orçamento.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/pg-errors.ts:15-18` só repassa o texto do erro 22023 se contiver 'limite'; o resto vira 'Requisição inválida'. Em `src/routes/orcamento.index.tsx:292-300` o telefone não mostra `errors.phone`, embora o aviso (:104) diga 'Verifique os campos destacados'. O CNPJ só confere 14 dígitos (`src/lib/schemas.ts:251-255`).
- **Escopo, fazer:**
  1. Em `pg-errors.ts`, devolver `msg` para todo código 22023 (as RPCs já escrevem em português) e cobrir com teste novo `src/lib/pg-errors.test.ts`.
  2. Em `orcamento.index.tsx`, pôr `aria-invalid` e o parágrafo de `errors.phone` no campo `q-phone`, como já existe em nome (:275-277) e e-mail (:288-290).
  3. Em `schemas.ts`, validar os dígitos verificadores do CNPJ no `companySchema` e cobrir em `src/lib/schemas.test.ts`.
- **Escopo, NÃO fazer:** Não mexer na RPC `submit_quote_cart`: citar o nome do item indisponível é banco (E129).
- **Arquivos/objetos esperados:** `src/lib/pg-errors.ts`; `src/lib/pg-errors.test.ts (novo)`; `src/routes/orcamento.index.tsx`; `src/lib/schemas.ts`; `src/lib/schemas.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/pg-errors.test.ts` → erro 22023 com texto 'Telefone inválido' devolve o próprio texto, não 'Requisição inválida'
  - [ ] `rg -c "errors.phone" src/routes/orcamento.index.tsx` → 2 ou mais
  - [ ] `npx vitest run src/lib/schemas.test.ts` → CNPJ 11111111111111 recusado e um CNPJ com dígitos verificadores corretos aceito
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /orcamento, telefone 'abc' destaca o campo com a mensagem de erro logo abaixo dele.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E013)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; não há mudança de banco.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
