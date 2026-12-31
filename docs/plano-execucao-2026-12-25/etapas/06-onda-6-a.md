# Onda 6: Funcionalidades parciais de maior impacto (parte 1 de 3): E117 a E124

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E117 · Gerar um pedido por empresa no carrinho, com itens em tabela própria, e aplicar em produção

- **Rastreio:** NEG-08
- **Onda / ordem:** Onda 6 · depois de E009 · paralelizável com E119, E122, E123, E124, E126, E127
- **Objetivo de negócio:** O vendedor recebe um pedido só, com todos os itens, em vez de dezenas de avisos soltos.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `submit_quote_cart` (supabase/migrations/20261226234500_orcamento_volta_a_gravar_lead.sql:89-147) grava 1 lead por item e devolve `leads_created`, `companies_notified` e `lead_ids`; cada lead dispara 1 aviso (`trg_notify_new_lead`). A auditoria pede `lead_items` e agrupamento: 50 itens da mesma loja = 1 lead e 1 aviso. A migration desta etapa cria `lead_items` e recria `submit_quote_cart` mantendo o retorno. O painel publicado lê `leads.message` (src/routes/_authenticated/painel.leads.tsx:120), que continua preenchido; a lista de itens só aparece depois de E118.
- **Escopo, fazer:**
  1. Criar `lead_items` (lead, produto, quantidade, observações) com RLS igual à de `leads`: dono da empresa e admin leem.
  2. Recriar `submit_quote_cart` com SECURITY DEFINER no próprio CREATE: 1 lead por empresa, itens na tabela nova, mesmo formato de retorno.
  3. Manter em `leads.message` a mensagem do comprador e um resumo curto, para o painel já publicado seguir legível.
  4. Teste local: 50 itens da mesma loja → 1 lead, 50 itens, 1 aviso. PR aberta com SQL de volta.
  5. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`.
  6. Provar: `to_regclass`, policies de `lead_items` e `pg_get_functiondef` de `submit_quote_cart` com SECURITY DEFINER.
  7. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não mudar o retorno que /orcamento/enviado lê; não remover o limite por envio; não migrar leads antigos para `lead_items`; não enviar pedido real de cliente como teste.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_lead_items_um_pedido_por_empresa.sql (novo)`; `src/lib/rls-contract.test.ts`; `src/integrations/supabase/types.ts`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: carrinho com 50 itens de 1 loja → `leads_created` = 1 e 50 linhas em `lead_items`
  - [ ] Teste: 1 linha nova em `notifications` para o dono da empresa
  - [ ] Teste: visitante faz SELECT em `lead_items` → 0 linhas ou 42501
  - [ ] `SELECT to_regclass('public.lead_items')` em produção → não nulo
  - [ ] `SELECT prosecdef FROM pg_proc WHERE proname='submit_quote_cart'` → true
  - [ ] `SELECT count(*) FROM pg_policies WHERE tablename='lead_items'` → 1 ou mais
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: `pg_get_functiondef` de `submit_quote_cart` em produção cita `lead_items`.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E117)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar a função de 20261226234500 (SQL de volta); `lead_items` pode ficar vazia.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E118 · Mostrar no painel do vendedor os itens de cada pedido do carrinho

- **Rastreio:** NEG-08
- **Onda / ordem:** Onda 6 · depois de E117 · paralelizável com E119, E120, E121, E122, E123, E124
- **Objetivo de negócio:** O vendedor vê, no mesmo cartão, todos os produtos e quantidades que o comprador pediu.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.leads.tsx lista os leads com `message`, um produto (`product_id`) e quantidade (select na linha 120); `exportCsv` (linha 211) gera uma linha por lead. Com `lead_items`, um pedido passa a ter vários produtos.
- **Escopo, fazer:**
  1. Ler `lead_items` junto com o lead e listar produto, quantidade e observação de cada item no cartão.
  2. Incluir os itens no CSV exportado.
  3. Lead antigo, sem itens, continua aparecendo como hoje; cobrir os dois casos em teste.
- **Escopo, NÃO fazer:** Não mudar filtros, status nem a marcação de lido nesta etapa.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.leads.tsx`; `src/lib/painel-leads-itens-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/painel-leads-itens-contract.test.ts` → lead com 3 itens mostra 3 linhas; lead sem itens mostra a mensagem
  - [ ] `rg -n "lead_items" src/routes/_authenticated/painel.leads.tsx` → ao menos 1
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Pedido com 2 itens da mesma loja aparece com os 2 produtos em /painel/leads de produção.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E118)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E119 · Mostrar o pedido mínimo no carrinho e em /orcamento e avisar quando a quantidade for menor

- **Rastreio:** NEG-15
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E117, E118, E120, E121, E122, E123
- **Objetivo de negócio:** O comprador sabe o mínimo antes de enviar e o vendedor para de receber pedido que não atende.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A página do produto mostra o mínimo (src/routes/produto.$id.tsx:517-519), mas o carrinho não: `QuoteCartItem` (src/hooks/use-quote-cart.ts:18-24) não guarda `min_order_quantity`, e a busca por esse campo em orcamento.index.tsx e quote-cart-drawer.tsx devolve 0. A RPC só valida de 1 a 1.000.000.
- **Escopo, fazer:**
  1. Incluir `min_order_quantity` no item do carrinho (leitura em use-quote-cart.ts:125 e na adição do item).
  2. Mostrar 'Pedido mínimo: N un.' em cada item do carrinho e de /orcamento.
  3. Quando a quantidade for menor, avisar no item antes do envio (aviso, não bloqueio, como pede a auditoria).
- **Escopo, NÃO fazer:** Não recusar o envio; não mexer na RPC nem em mensagem de erro do orçamento (área de validação).
- **Arquivos/objetos esperados:** `src/hooks/use-quote-cart.ts`; `src/routes/orcamento.index.tsx`; `src/components/quote-cart-drawer.tsx`; `src/lib/carrinho-minimo-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -l "min_order_quantity" src/hooks/use-quote-cart.ts src/routes/orcamento.index.tsx src/components/quote-cart-drawer.tsx` → 3 arquivos
  - [ ] `npx vitest run src/lib/carrinho-minimo-contract.test.ts` → item com mínimo 100 e quantidade 1 mostra o aviso
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /orcamento de produção, item com quantidade abaixo do mínimo mostra o aviso com o número mínimo.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E119)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E120 · Preparar migration: edição de produto ou empresa aprovados volta para análise sem sair do ar

- **Rastreio:** NEG-07
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E118, E119, E124, E126, E127, E128
- **Objetivo de negócio:** A moderação deixa de valer só no primeiro dia: conteúdo novo só aparece depois de aprovado.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As guardas `products_guard_owner_update` e `companies_guard_owner_update` (supabase/migrations/20261225180000_reenvio_para_analise_funciona.sql:114-198) só impedem o dono de mexer no status; nome, descrição e fotos mudam e o item segue `approved`. A RPC de salvar (20261226235000) também não trata moderação.
- **Escopo, fazer:**
  1. Descrever na PR como guardar a alteração pendente sem trocar o que está publicado (ex.: revisão pendente por produto e por empresa).
  2. Regra da auditoria: nome, descrição, categoria, vídeo ou foto vão para análise; preço só registra.
  3. Admin aprova (publica a revisão) ou rejeita (descarta, com motivo).
  4. Teste local: conteúdo novo não aparece para visitante antes da aprovação. PR aberta com SQL de volta.
- **Escopo, NÃO fazer:** Não tirar do ar produto aprovado por causa de edição; não aplicar em produção aqui; não mexer no reenvio de rejeitado.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_reanalise_apos_edicao.sql (novo)`; `src/lib/rls-contract.test.ts`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: dono edita o nome de produto aprovado → visitante continua lendo o nome antigo
  - [ ] Teste: admin aprova a revisão → visitante lê o nome novo
  - [ ] Teste: dono muda só o preço → preço novo visível e nenhuma revisão criada
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E120)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E121 · Aplicar em produção a reanálise após edição e provar pelos objetos

- **Rastreio:** NEG-07
- **Onda / ordem:** Onda 6 · depois de E120 · paralelizável com E118, E119, E124, E126, E127, E128
- **Objetivo de negócio:** Em produção, alteração de conteúdo aprovado passa a esperar o admin.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Depois desta migration, o formulário publicado (src/components/product-form.tsx e painel.perfil.tsx) salva e o conteúdo antigo continua no ar até a aprovação, sem explicar isso ao vendedor. Por isso a aplicação deve ser seguida, no mesmo dia, de E122 e E123.
- **Escopo, fazer:**
  1. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`, com as duas PRs de tela prontas para mergear em seguida.
  2. Provar pelos objetos criados (tabela ou coluna de revisão, triggers, funções) com `to_regclass`, `pg_trigger` e `pg_get_functiondef`.
  3. Registrar prova e data em docs/ROADMAP.md.
- **Escopo, NÃO fazer:** Não aplicar com o site fora do ar ou sem as telas prontas; não reprocessar produtos já aprovados.
- **Arquivos/objetos esperados:** `supabase/migrations/<nova>_reanalise_apos_edicao.sql`; `docs/ROADMAP.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Objetos da migration existem em produção (consulta ao catálogo listada na PR devolve todas as linhas esperadas)
  - [ ] `pg_get_functiondef` de `products_guard_owner_update` em produção é a versão nova
  - [ ] `SELECT tgname FROM pg_trigger WHERE tgrelid='public.products'::regclass AND NOT tgisinternal` lista a trigger da revisão
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, edição de nome de produto aprovado não altera a página pública antes da aprovação.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E121)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Reaplicar as guardas de 20261225180000 e remover os objetos novos (SQL de volta).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E122 · Avisar o vendedor, no formulário de produto e no perfil, que a alteração está em análise

- **Rastreio:** NEG-07
- **Onda / ordem:** Onda 6 · depois de E121 · paralelizável com E118, E119, E123, E124, E125, E126
- **Objetivo de negócio:** O vendedor entende por que a mudança que salvou ainda não aparece no portal.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/components/product-form.tsx salva o produto e, quando rejeitado, chama `request_product_remoderation` (linha 557); src/routes/_authenticated/painel.perfil.tsx:86 faz o mesmo para a empresa. Nenhum dos dois conhece 'alteração pendente de produto aprovado'.
- **Escopo, fazer:**
  1. Depois de salvar conteúdo que vai para análise, mostrar 'Alteração enviada para análise; a versão atual continua no ar'.
  2. Ao abrir o formulário com revisão pendente, mostrar os valores pendentes e o selo 'em análise'.
  3. Cobrir produto e empresa em teste de contrato.
- **Escopo, NÃO fazer:** Não mudar o fluxo de reenvio de rejeitado; não fatiar o formulário de produto (MAN-02, outra área).
- **Arquivos/objetos esperados:** `src/components/product-form.tsx`; `src/routes/_authenticated/painel.perfil.tsx`; `src/lib/reanalise-vendedor-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/reanalise-vendedor-contract.test.ts` → casos de produto e de empresa passam
  - [ ] `rg -n "em análise" src/components/product-form.tsx src/routes/_authenticated/painel.perfil.tsx` → 2 arquivos
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, salvar novo nome em produto aprovado mostra o aviso de análise no painel do vendedor.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E122)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E123 · Mostrar ao admin as alterações pendentes de produto e empresa, com antes e depois

- **Rastreio:** NEG-07
- **Onda / ordem:** Onda 6 · depois de E121 · paralelizável com E118, E119, E122, E125, E126, E127
- **Objetivo de negócio:** O admin aprova ou rejeita a alteração vendo exatamente o que mudou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.admin.produtos.tsx (aprovar na linha 369, rejeitar na 425) e painel.admin.empresas.tsx (linha 449) moderam só o status do item inteiro. Não há lista de 'editados depois de aprovados'.
- **Escopo, fazer:**
  1. Acrescentar filtro 'alterações pendentes' nas duas telas, lendo as revisões criadas pela migration.
  2. Mostrar antes e depois dos campos alterados e as fotos novas.
  3. Botões aprovar e rejeitar (com motivo) chamam as funções da migration; cobrir em teste.
- **Escopo, NÃO fazer:** Não mudar a moderação inicial de produto e empresa novos.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.admin.produtos.tsx`; `src/routes/_authenticated/painel.admin.empresas.tsx`; `src/lib/reanalise-admin-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/reanalise-admin-contract.test.ts` → casos aprovar e rejeitar passam
  - [ ] `rg -n "alterações pendentes" src/routes/_authenticated` → 2 arquivos
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em produção, o admin vê a alteração pendente em /painel/admin/produtos e, ao aprovar, ela vai ao ar.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E123)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E124 · Avisar nas telas de audiência desde quando há dado, em vez de prometer 12 meses

- **Rastreio:** NEG-12
- **Onda / ordem:** Onda 6 · depois de E003 · paralelizável com E120, E121, E122, E125, E126, E128
- **Objetivo de negócio:** O vendedor deixa de ler como 'ano inteiro' um número que cobre só alguns meses.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Quatro telas oferecem '12 meses' (painel.produtos.index.tsx:152, painel.produtos.$id.editar.tsx:120, painel.admin.produtos.tsx:307, painel.admin.empresas.$id.tsx:38). `product_views` era apagada aos 90 dias até a pausa de 26/12 (20261226210000:28); o histórico começa na data medida em E003.
- **Escopo, fazer:**
  1. Nas quatro telas, mostrar ao lado do seletor 'dados a partir de <data>' quando o período pedido for maior que o histórico existente.
  2. Obter a data do dado mais antigo por consulta leve já permitida ao papel, ou por constante documentada a partir da medição.
  3. Cobrir as quatro telas em teste de contrato.
- **Escopo, NÃO fazer:** Não religar nem criar expurgo; não remover a opção de 12 meses, porque o histórico volta a crescer com a pausa.
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.produtos.index.tsx`; `src/routes/_authenticated/painel.produtos.$id.editar.tsx`; `src/routes/_authenticated/painel.admin.produtos.tsx`; `src/routes/_authenticated/painel.admin.empresas.$id.tsx`; `src/lib/audiencia-alcance-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -l "dados a partir de" src/routes/_authenticated` → 4 arquivos
  - [ ] `npx vitest run src/lib/audiencia-alcance-contract.test.ts` → passa
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /painel/produtos de produção, escolher '12 meses' mostra a data real de início dos dados.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E124)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
