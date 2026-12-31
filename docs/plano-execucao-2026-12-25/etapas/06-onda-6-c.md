# Onda 6: Funcionalidades parciais de maior impacto (parte 3 de 3): E131 a E137

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E131 · Avisar o comprador quando o item do orçamento não sincroniza com a conta

- **Rastreio:** QUAL-06
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E127, E128, E129, E130, E132, E134
- **Objetivo de negócio:** O comprador é avisado quando o item do orçamento ficou só no aparelho, em vez de descobrir depois em outro.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Os 6 `catch` de sincronização em `src/hooks/use-quote-cart.ts:181, 235, 253, 281, 326, 342` só chamam `reportLovableError`; a tela não mostra nada. A ação da auditoria para QUAL-06 pede rastro e aviso ao usuário. O `Toaster` já está montado em `src/routes/__root.tsx:15`.
- **Escopo, fazer:**
  1. Nos 6 `catch`, mostrar um aviso curto (toast do `sonner`) dizendo que a alteração ficou só neste aparelho
  2. Limitar a um aviso por sequência de falhas seguidas, para não empilhar toasts
  3. Criar teste de contrato que falha se um dos 6 pontos perder o aviso
- **Escopo, NÃO fazer:** Não alterar a lógica de mesclagem do carrinho nem o destino de `reportLovableError`.
- **Arquivos/objetos esperados:** `src/hooks/use-quote-cart.ts`; `src/lib/quote-cart-sync-aviso-contract.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -c "reportLovableError\(err" src/hooks/use-quote-cart.ts` → 6, cada um com a chamada de aviso no mesmo `catch`
  - [ ] `npx vitest run src/lib/quote-cart-sync-aviso-contract.test.ts` → passa; falha ao remover o aviso de um ponto
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Logado e com a rede cortada, adicionar item ao orçamento mostra o aviso de que não sincronizou
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E131)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E132 · Trocar useFavorites por um estado único de favoritos em cache compartilhado

- **Rastreio:** PERF-01
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E128, E129, E130, E131, E134, E135
- **Objetivo de negócio:** Quem está logado deixa de disparar centenas de leituras por página de vitrine; o site para de travar e de gastar cota.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/hooks/use-favorites.ts:55-147 guarda os favoritos em estado próprio de cada instância e cada cartão monta uma (favorite-button.tsx:24). Logada, cada instância lê `favorites` e dispara um evento global (:121) que faz todas lerem de novo (:131-139). A auditoria mediu N + N²: 24 cartões = 600 leituras.
- **Escopo, fazer:**
  1. Reescrever useFavorites sobre useQuery com chave ["favorites", user.id], staleTime de 5 min e fetchRemote lançando erro em vez de devolver null.
  2. Mover a migração do localStorage (:91-113) para um componente montado uma vez em src/routes/__root.tsx, apagando o local só após confirmar o servidor.
  3. toggle passa a usar setQueryData (otimista, com volta em erro); sem evento global para usuário logado. Anônimo segue no localStorage.
  4. Renomear a chave ["favorites", ids] de src/routes/favoritos.tsx:47 para não colidir com a nova.
- **Escopo, NÃO fazer:** Não mexer em use-quote-cart.ts (etapa E133) nem na tabela favorites.
- **Arquivos/objetos esperados:** `src/hooks/use-favorites.ts`; `src/components/favorite-button.tsx`; `src/routes/__root.tsx`; `src/routes/favoritos.tsx`; `src/hooks/use-favorites.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste em node com QueryClient: 24 pedidos simultâneos da chave de favoritos executam a leitura remota 1 vez
  - [ ] Teste: falha da leitura remota lança erro e não apaga os favoritos guardados no navegador
  - [ ] `rg -n "dispatchEvent" src/hooks/use-favorites.ts` → só no caminho de visitante anônimo
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /buscar com usuário logado, a aba Rede mostra 1 requisição a /rest/v1/favorites por carregamento
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E132)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; o hook antigo volta inteiro.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E133 · Trocar useQuoteCart por um estado único do carrinho, com uma leitura por página

- **Rastreio:** PERF-01
- **Onda / ordem:** Onda 6 · depois de E132, E131 · paralelizável com E127, E128, E129, E130, E134, E135
- **Objetivo de negócio:** O carrinho de orçamento deixa de chamar o servidor uma vez por cartão de produto em cada página.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/hooks/use-quote-cart.ts:72-200: cada instância tem estado próprio e, logada, chama a server function getQuoteCart (:96) ao montar. O hook é montado por cartão (add-to-quote-cart-button.tsx:36), no cabeçalho (site-header.tsx:51) e na gaveta (quote-cart-drawer.tsx:24): N+2 chamadas por página.
- **Escopo, fazer:**
  1. Levar a inicialização (ler local, getQuoteCart, subir o que só existe local, trazer o que só existe no servidor) para um único ponto montado em __root.tsx.
  2. Expor os itens por um cache compartilhado (chave ["quote-cart", user.id]) lido por todas as instâncias do hook.
  3. add, remove, updateQuantity, updateNotes e clear atualizam cache e localStorage uma vez; manter os 6 pontos de reportLovableError e o aviso de falha, se já existir.
- **Escopo, NÃO fazer:** Não mudar src/lib/quote-cart.functions.ts nem o formato do localStorage; espera na digitação é a etapa E136.
- **Arquivos/objetos esperados:** `src/hooks/use-quote-cart.ts`; `src/routes/__root.tsx`; `src/components/add-to-quote-cart-button.tsx`; `src/components/site-header.tsx`; `src/components/quote-cart-drawer.tsx`; `src/lib/quote-cart-notes-contract.test.ts`; `src/hooks/use-quote-cart.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste em node: 26 leitores do carrinho com usuário logado geram 1 chamada a getQuoteCart
  - [ ] Teste: item que só existe no servidor aparece na lista local depois da inicialização
  - [ ] `npx vitest run src/lib/quote-cart-notes-contract.test.ts` → passa
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /buscar com usuário logado, a aba Rede mostra 1 chamada da server function getQuoteCart por carregamento
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E133)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; o hook antigo volta inteiro.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E134 · Fazer a busca por semelhança reidratar pelos ids encontrados, não pela página 1

- **Rastreio:** PERF-02
- **Onda / ordem:** Onda 6 · depois da preparação (E001 a E005) · paralelizável com E130, E131, E132, E133, E135, E136
- **Objetivo de negócio:** A busca por semelhança volta a mostrar produto parecido mesmo com mais de 24 produtos no catálogo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/lib/search-queries.ts:123-128 cruza os acertos da busca vetorial com `search_products` página 1 de 24, sem `_ids`: só sobra o que está entre os 24 mais recentes. A outra cópia já foi corrigida (vector-search.functions.ts:70-76). mergeSemanticResults (:153) devolve a lista textual quando ela vem vazia.
- **Escopo, fazer:**
  1. Em :123-128 passar `_ids: hits.map((h) => h.id)` e `_page_size` igual à quantidade de acertos (teto de 60, como em vector-search.functions.ts:74).
  2. Em mergeSemanticResults (:153) devolver `semantic` quando `textual.length === 0`.
  3. Testes: a chamada a search_products recebe `_ids`; merge com textual vazia devolve os acertos vetoriais.
- **Escopo, NÃO fazer:** Não mudar a RPC search_products nem a server function semanticSearchProducts.
- **Arquivos/objetos esperados:** `src/lib/search-queries.ts`; `src/lib/search-queries.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: mergeSemanticResults([], [a, b]) devolve [a, b]
  - [ ] Teste (cliente simulado): search_products é chamada com `_ids` igual aos ids dos acertos
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Busca por termo aproximado em /buscar mostra os produtos que a busca vetorial devolveu
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E134)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E135 · Ordenar de verdade as vitrines de faceta para a página 2 não repetir nem pular produto

- **Rastreio:** PERF-04
- **Onda / ordem:** Onda 6 · depois de E093 · paralelizável com E130, E131, E132, E133, E134, E136
- **Objetivo de negócio:** Comprador percorre as páginas de uma vitrine em ordem alfabética, sem produto repetido ou sumido.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/lib/facet-queries.ts:137 usa `.order("name", { referencedTable: "product" })` antes do `.range` (:138). Segundo a auditoria, no PostgREST isso ordena só dentro do recurso embutido: as linhas principais ficam sem ORDER BY. FACET_PAGE_SIZE é 24 (:97) e o banco do CI só tem os 12 produtos do seed.
- **Escopo, fazer:**
  1. Trocar por `.order("product(name)", { ascending: true }).order("product_id")`, como indica a auditoria; conferir a sintaxe na documentação do PostgREST.
  2. Teste no banco local do CI com 30 produtos publicados no mesmo termo (semente de dados de TST-01): páginas 1 e 2 sem id repetido.
  3. No mesmo teste, conferir que os nomes das duas páginas em sequência estão em ordem alfabética.
- **Escopo, NÃO fazer:** Não alterar FACET_PAGE_SIZE nem os filtros de publicação da consulta.
- **Arquivos/objetos esperados:** `src/lib/facet-queries.ts`; `src/lib/facet-queries.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste: a união dos ids das páginas 1 e 2 tem 30 ids distintos
  - [ ] Teste: nomes da página 1 seguidos dos da página 2 em ordem alfabética
  - [ ] `rg -n "referencedTable" src/lib/facet-queries.ts` → nenhuma linha
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em uma vitrine de faceta com mais de 24 produtos, ?page=2 não repete produto da página 1
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E135)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E136 · Sincronizar quantidade e observação do carrinho 600 ms após a última tecla

- **Rastreio:** PERF-05
- **Onda / ordem:** Onda 6 · depois de E133 · paralelizável com E127, E128, E129, E130, E134, E135
- **Objetivo de negócio:** A observação que o fornecedor recebe é sempre a versão final digitada, e o servidor recebe 1 gravação em vez de 80.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/components/quote-cart-drawer.tsx:81-86 (quantidade) e :101 (observação) chamam updateQuantity/updateNotes a cada tecla; cada chamada faz um POST syncQuoteCart sem espera (use-quote-cart.ts:270 e :315) e as respostas podem chegar fora de ordem. A PR #148 só corrigiu o espaço comido: o texto local já é guardado como digitado.
- **Escopo, fazer:**
  1. Manter a atualização local imediata (estado e localStorage) e adiar o syncQuoteCart para 600 ms após a última tecla, por item.
  2. Disparar a sincronização pendente no onBlur dos dois campos e ao fechar a gaveta, para não perder a última edição.
  3. Pôr o agendador em função pura testável com relógio falso; ajustar quote-cart-notes-contract.test.ts mantendo as 4 garantias.
- **Escopo, NÃO fazer:** Não voltar a aparar o texto a cada tecla (regressão do QUAL-02) nem mudar o limite de 500 caracteres.
- **Arquivos/objetos esperados:** `src/hooks/use-quote-cart.ts`; `src/components/quote-cart-drawer.tsx`; `src/lib/quote-cart-notes-contract.test.ts`; `src/lib/quote-cart-debounce.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Teste com relógio falso: 20 atualizações em sequência geram 1 chamada de sincronização com o texto final
  - [ ] Teste: pedido de descarga (blur) antes dos 600 ms dispara a sincronização na hora
  - [ ] `npx vitest run src/lib/quote-cart-notes-contract.test.ts` → passa
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Digitar observação de 20 letras no carrinho logado gera 1 POST de sincronização na aba Rede
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E136)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; volta a gravar a cada tecla.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E137 · Verificar a onda 6 em produção: funcionalidades parciais de maior impacto

- **Rastreio:** IDs tratados na onda 6 (15, ver matriz)
- **Onda / ordem:** Onda 6 · depois de E117 a E136 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que as funcionalidades completadas funcionam para quem compra e para quem vende.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 6 vai da E117 à E136. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E117 a E136 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E117) `pg_get_functiondef` de `submit_quote_cart` em produção cita `lead_items`
  - [ ] (E121) Em produção, edição de nome de produto aprovado não altera a página pública antes da aprovação
  - [ ] (E125) Em produção, as quatro funções de série usam 'America/Sao_Paulo'
  - [ ] (E126) Excluir um produto de teste no painel não muda a contagem de objetos do bucket `product-images`
  - [ ] (E128) No painel de admin, suspender e reativar uma empresa de teste funciona e gera linha em `audit_log`
  - [ ] (E129) Em transação revertida, `submit_quote_cart` com 2 argumentos como `anon` grava o lead (carrinho do site publicado segue funcionando)
  - [ ] (PERF-01) /buscar logado: 1 requisição a favorites e 1 a getQuoteCart (números anotados no ROADMAP)
  - [ ] (PERF-01) /ofertas logado: mesma contagem, qualquer que seja o número de cartões
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
