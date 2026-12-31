# Onda 6: Funcionalidades parciais de maior impacto (parte 2 de 3): E125 a E130

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E125 · Cortar o dia das séries diárias no horário de Brasília e aplicar em produção

- **Rastreio:** NEG-13
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E122, E123, E124, E126, E127, E128
- **Objetivo de negócio:** Pedido e visita das 21h à meia-noite passam a contar no dia em que aconteceram.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Quatro funções cortam o dia em UTC: `get_company_daily_series` (20261202130300:36-62), `get_admin_daily_series` (20261202140200:28-45), `get_admin_views_series` (20261212190000:78-89) e `get_company_view_series` (20261212200000:90,106). Lead de 24/12 às 22h de Brasília aparece em 25/12. As quatro funções são lidas pelos painéis já publicados (src/routes/_authenticated/painel.index.tsx:74 e painel.admin.index.tsx:163) com a mesma assinatura; trocar o corpo é compatível com o site no ar.
- **Escopo, fazer:**
  1. Recriar as quatro funções trocando 'UTC' por 'America/Sao_Paulo', inclusive em `v_from` e `v_today`, mantendo SECURITY DEFINER, `search_path` e grants de cada uma.
  2. Teste local: lead criado às 22h de Brasília cai no próprio dia, nas séries do vendedor e do admin.
  3. PR aberta para o dono, com o SQL de volta (definições atuais).
  4. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  5. Provar com `pg_get_functiondef` das quatro funções.
  6. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não mexer em `web_vitals_rollup` nem em rotina de cron; não mudar assinatura nem grants das funções; não recalcular nem regravar dados históricos.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_series_diarias_fuso_brasilia.sql (novo)`; `src/lib/rls-contract.test.ts`; `src/lib/schema-guards.test.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: lead com `created_at` '2026-12-25 01:00+00' aparece no dia 24/12 da série
  - [ ] `rg -c "AT TIME ZONE 'UTC'" supabase/migrations/<nova>_series_diarias_fuso_brasilia.sql` → 0
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → passa
  - [ ] `pg_get_functiondef('public.get_company_daily_series(uuid,integer)'::regprocedure)` em produção contém 'America/Sao_Paulo'
  - [ ] As quatro definições em produção não contêm `'UTC'`
  - [ ] `has_function_privilege('anon', ...)` das quatro funções em produção → false (grants preservados)
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, as quatro funções de série usam 'America/Sao_Paulo'.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E125)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar as quatro definições anteriores (SQL de volta da PR).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E126 · Parar de apagar fotos quando o vendedor exclui um produto e aplicar em produção

- **Rastreio:** DAD-05
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E122, E123, E124, E125, E128, E129
- **Objetivo de negócio:** Excluir produto por engano passa a ter volta: fotos e arquivos continuam guardados enquanto o produto estiver excluído.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 'Excluir' só grava `deleted_at` (`painel.produtos.index.tsx:118-121`), mas o gatilho `products_soft_delete_cascade_images` apaga as imagens (`supabase/migrations/20260716174527_*.sql:94-111`) e, desde a PR #146, o gatilho de foto apaga também o arquivo. Foto de produto excluído já não é pública: a leitura exige `deleted_at IS NULL`. A mudança só retira um gatilho: nenhuma tela depende de as fotos sumirem na exclusão, e as vitrines já filtram `deleted_at IS NULL`. O que foi apagado antes desta etapa não volta. Aplicação à mão, com prova pelo objeto (`AGENTS.md`, seção 'Mergear a PR não aplica a migration no banco').
- **Escopo, fazer:**
  1. Migration nova: remover o gatilho `trg_products_soft_delete_cascade_images` e sua função, sem tocar no gatilho que limpa foto apagada à mão.
  2. Conferir que `storage_purge_orphans` não trata foto de produto excluído como órfã (a linha de product_images continua existindo).
  3. Ensaio em `scripts/sql/ensaio-exclusao-recuperavel/`: excluir e restaurar (`deleted_at` nulo) devolve o produto com as mesmas fotos e objetos.
  4. SQL de volta recriando o gatilho com a definição de `20260716174527_*.sql:94-111`.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  6. Rodar a consulta da checklist e, em transação revertida, excluir e restaurar um produto conferindo a contagem de fotos.
- **Escopo, NÃO fazer:** Não criar expurgo por prazo (decisão D31); não aplicar sem o sim do dono; não tentar recuperar fotos de produtos excluídos antes desta etapa.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_exclusao_recuperavel_de_produto.sql (novo)`; `scripts/sql/ensaio-exclusao-recuperavel/ (novo)`; `supabase/migrations/20260716174527_e84afc14-4d09-4780-b97e-daa0131d7955.sql`; `supabase/migrations/20261218120000_limpeza_storage_volta_a_apagar.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No banco local, excluir e restaurar um produto: `select count(*) from product_images where product_id=<id>` → igual ao valor de antes
  - [ ] No banco local, `select count(*) from storage.objects where bucket_id='product-images'` → igual antes e depois da exclusão
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] `select count(*) from pg_trigger where tgname='trg_products_soft_delete_cascade_images'` → 0
  - [ ] Em transação revertida, excluir e restaurar um produto → mesma contagem em product_images antes e depois
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Excluir um produto de teste no painel não muda a contagem de objetos do bucket `product-images`.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E126)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar o gatilho antigo pelo SQL de volta da PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E127 · Mostrar no painel os produtos excluídos com botão de restaurar

- **Rastreio:** DAD-05
- **Onda / ordem:** Onda 6 · depois de E126 · paralelizável com E123, E125, E128, E129, E130, E131
- **Objetivo de negócio:** O vendedor desfaz sozinho uma exclusão por engano, com fotos e preços de volta.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A lista filtra `deleted_at IS NULL` (`src/routes/_authenticated/painel.produtos.index.tsx:73`) e não existe tela nem função de restaurar produto. Aceite da auditoria (`docs/AUDITORIA-2026-12.md:435`): restaurar devolve as fotos. A guarda `products_guard_owner_update` não impede o dono de alterar `deleted_at`.
- **Escopo, fazer:**
  1. Em `painel.produtos.index.tsx`, criar o filtro 'Excluídos': produtos da própria empresa com `deleted_at` preenchido (⚠ confirmar que a policy do dono lê essas linhas).
  2. Botão 'Restaurar' que grava `deleted_at: null` com `.select('id')`, para distinguir sucesso de linha filtrada, e erro por `pgErrorMessage`.
  3. Trocar o aviso de exclusão para dizer que o produto vai para 'Excluídos' e pode ser restaurado.
  4. Teste de contrato `src/lib/produtos-excluidos-contract.test.ts`: existe o filtro e a restauração é escopada por `company_id`.
- **Escopo, NÃO fazer:** Não prometer prazo de permanência (depende da decisão D31); não listar produto de outra empresa.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.produtos.index.tsx`; `src/lib/produtos-excluidos-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -c "deleted_at: null" src/routes/_authenticated/painel.produtos.index.tsx` → 1
  - [ ] `npx vitest run src/lib/produtos-excluidos-contract.test.ts` → 0 falhas
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Excluir e restaurar um produto de teste no painel devolve o produto com as mesmas fotos.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E127)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; o banco continua guardando as fotos.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E128 · Tirar a exclusão de empresa da API, registrar plano e exclusão no log e aplicar em produção

- **Rastreio:** DAD-11, OBS-DAD-02
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E125, E126, E127, E129, E130, E131
- **Objetivo de negócio:** Um clique não elimina pedidos e conversas de compradores sem rastro, e toda troca de plano fica registrada.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A policy 'Admins can delete companies' permite DELETE pela API (`supabase/migrations/20260715185832_*.sql:133-136`); as FKs de leads e conversations apagam em cascata. O gatilho de auditoria de companies só registra mudança de status (`20260716135024_*.sql:28-55`). Nenhuma tela apaga empresa; o status `suspended` já existe. Nenhuma tela chama DELETE em companies (`rg "\.delete\(\)" src` não lista essa tabela), então a revogação é compatível com o site no ar. A tela de admin muda status e motivo por UPDATE (`src/routes/_authenticated/painel.admin.empresas.tsx:110-121`), que continua permitido.
- **Escopo, fazer:**
  1. Migration nova: DROP da policy de DELETE e `REVOKE DELETE ON public.companies FROM authenticated`; suspender passa a ser o caminho do admin (auditoria :435).
  2. Gatilho BEFORE DELETE em companies que grava em `audit_log` quem apagou e quantos leads e conversas existiam (vale para o papel de serviço).
  3. Estender a auditoria de companies para registrar mudança de `plan` e `featured_until` (auditoria :404).
  4. Ensaio em `scripts/sql/ensaio-auditoria-de-empresa/`: DELETE como admin → 42501; troca de plano → 1 linha em `audit_log`; SQL de volta recriando a policy.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  6. Rodar as consultas da checklist e colar o resultado na PR.
- **Escopo, NÃO fazer:** Não trocar as FKs em cascata (exclusão de conta por LGPD é de outra área); não aplicar sem o sim do dono; não apagar empresa real para testar.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_auditoria_de_empresa.sql (novo)`; `scripts/sql/ensaio-auditoria-de-empresa/ (novo)`; `supabase/migrations/20260715185832_43874acf-3d0f-4bd6-8ac8-118708209ab2.sql`; `supabase/migrations/20260716135024_5e4ca858-5a3d-4857-8d55-b5f9c64b8b6c.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No banco local, `delete from companies` como admin logado → erro 42501 e 0 linhas apagadas
  - [ ] No banco local, troca de plano como admin → `select count(*) from audit_log where entity_type='company' and action like 'plan%'` → 1
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → 0 falhas
  - [ ] `select count(*) from pg_policies where tablename='companies' and cmd='DELETE'` → 0
  - [ ] `select has_table_privilege('authenticated','public.companies','DELETE')` → f
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: No painel de admin, suspender e reativar uma empresa de teste funciona e gera linha em `audit_log`.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E128)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar o SQL de volta da PR (recria a policy de DELETE).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E129 · Criar a chave de reenvio de produto e orçamento, com erro que cita o item, e aplicar em produção

- **Rastreio:** DAD-07, VAL-06
- **Onda / ordem:** Onda 6 · depois de E117 · paralelizável com E126, E127, E128, E131, E132, E133
- **Objetivo de negócio:** Reenviar o mesmo formulário depois de uma falha não duplica produto nem pedido, e o comprador sabe qual item tirar.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Não existe `client_request_id` (0 ocorrências em `src` e nas migrations). `submit_quote_cart` grava um lead por item sem deduplicar (`supabase/migrations/20261226234500_*.sql:139-141`) e recusa com 'Produto indisponível no orçamento.' sem dizer qual. O único por slug não atua: a tela não envia slug (`20260716171028_*.sql:46-47`). `submit_quote_cart` é executável por `anon` e é o caminho do carrinho (`src/routes/orcamento.index.tsx:116`); o site publicado chama com 2 argumentos. Trocar assinatura de função exige conferir que nenhum GRANT se perde e que não sobram duas versões (lição de `docs/ROADMAP.md:1082-1086` e :1092-1094).
- **Escopo, fazer:**
  1. Migration nova: coluna opcional `client_request_id uuid` em products (única por empresa) e em leads (única por pedido gravado); regenerar `types.ts`.
  2. `submit_quote_cart` ganha parâmetro opcional (DEFAULT NULL), ignora `product_id` repetido e devolve os mesmos leads no reenvio; regravar os dois GRANTs.
  3. A recusa de item indisponível passa a citar o nome do produto; `save_product_with_tiers` grava `client_request_id` quando vier em `_product`.
  4. Ensaio em `scripts/sql/ensaio-chave-de-reenvio/`: dois envios com a mesma chave → mesmos ids; a chamada de 2 argumentos do site publicado segue funcionando.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  6. Em transação revertida, chamar `submit_quote_cart` como `anon` com 2 argumentos (forma do site publicado) e conferir que grava.
  7. Rodar as consultas da checklist e colar o resultado na PR.
- **Escopo, NÃO fazer:** Não mudar quantos leads o carrinho gera (NEG-08, área N, recria a mesma RPC antes); não gerar slug; não aplicar sem o sim do dono; se a chamada de 2 argumentos falhar, aplicar o SQL de volta na hora.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_chave_de_reenvio.sql (novo)`; `scripts/sql/ensaio-chave-de-reenvio/ (novo)`; `supabase/migrations/20261226234500_orcamento_volta_a_gravar_lead.sql`; `supabase/migrations/20261226235000_salvar_produto_com_faixas.sql`; `supabase/migrations/20260716171028_54cebf2d-621b-4188-a8c9-1803c94f6559.sql`; `src/lib/rls-contract.test.ts`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No banco local, duas chamadas de `submit_quote_cart` com a mesma chave → `select count(*) from leads` cresce uma vez só
  - [ ] No CI, `rls-contract.test.ts` 'orçamento: a RPC submit_quote_cart alcança o INSERT de leads' → continua passando
  - [ ] No banco local, item inativo no carrinho → a mensagem de erro contém o nome do produto
  - [ ] `select count(*) from information_schema.columns where table_schema='public' and column_name='client_request_id'` → 2
  - [ ] `select count(*) from pg_proc where proname='submit_quote_cart'` → 1
  - [ ] `select has_function_privilege('anon', oid, 'EXECUTE') from pg_proc where proname='submit_quote_cart'` → t
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em transação revertida, `submit_quote_cart` com 2 argumentos como `anon` grava o lead (carrinho do site publicado segue funcionando).
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E129)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar o SQL de volta da PR (função antiga de 2 argumentos e DROP das colunas).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E130 · Enviar a chave de reenvio no orçamento e no produto novo

- **Rastreio:** DAD-07
- **Onda / ordem:** Onda 6 · depois de E129, E073 · paralelizável com E126, E127, E128, E131, E132, E133
- **Objetivo de negócio:** Clique duplo ou reenvio depois de queda de rede vira um pedido só e um produto só.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/routes/orcamento.index.tsx:116` chama `submit_quote_cart` sem chave e o formulário cria produto novo sem identificador próprio (`src/components/product-form.tsx:417`). Depois de E129 o banco aceita `client_request_id` e devolve o mesmo resultado no reenvio.
- **Escopo, fazer:**
  1. Em `orcamento.index.tsx`, gerar um UUID ao montar o formulário e enviá-lo em toda tentativa; gerar outro só depois de sucesso.
  2. Em `product-form.tsx`, gerar um UUID ao abrir 'novo produto' e enviá-lo em `_product.client_request_id`.
  3. Criar teste de contrato de que a chave não é regenerada a cada clique; `types.ts` já vem regenerado da PR da migration.
- **Escopo, NÃO fazer:** Não publicar antes de a migration estar aplicada em produção: a chamada com a chave falharia no banco antigo.
- **Arquivos/objetos esperados:** `src/routes/orcamento.index.tsx`; `src/components/product-form.tsx`; `src/lib/chave-de-reenvio-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -l "client_request_id|_request_id" src/routes/orcamento.index.tsx src/components/product-form.tsx` → 2 arquivos
  - [ ] `npx vitest run src/lib/chave-de-reenvio-contract.test.ts` → 0 falhas
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /orcamento, dois cliques rápidos em enviar criam os pedidos uma vez só (conferido no painel de uma loja de teste).
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E130)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; o banco segue aceitando chamada sem chave.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
