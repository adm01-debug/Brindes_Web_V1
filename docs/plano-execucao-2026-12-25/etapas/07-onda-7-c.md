# Onda 7: Funcionalidades não iniciadas que dependem do dono (parte 3 de 3): E151 a E153

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E151 · Deixar um só campo de data no formulário de produto, gravando no eixo de faceta data

- **Rastreio:** ARQ-03
- **Onda / ordem:** Onda 7 · depois de E150, E073 · paralelizável com E145, E146, E147, E148, E149, E152
- **Objetivo de negócio:** O vendedor marca a data em um lugar só e o produto aparece na vitrine certa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D20 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** src/components/product-form.tsx mostra dois seletores de data: o de facetas (:843-848, que já cobre o eixo Data) e o CommemorativeDatesPicker (:852), gravado em product_commemorative_dates (:475-487). A RPC save_product_with_tiers ignora datas quando `_dates` vem nulo (migration 20261226235000:288).
- **Escopo, fazer:**
  1. Remover do formulário o CommemorativeDatesPicker, o estado das datas e a leitura de product_commemorative_dates (:207).
  2. Parar de gravar datas: passar `_dates: null` à RPC, ou apagar o bloco :475-487 se a tela ainda gravar direto.
  3. Apagar src/components/commemorative-dates-picker.tsx se nada mais importar e declarar em scripts/remocoes-declaradas.json.
- **Escopo, NÃO fazer:** Não alterar a RPC nem dropar product_commemorative_dates; não fatiar o formulário (etapas man02).
- **Arquivos/objetos esperados:** `src/components/product-form.tsx`; `src/components/commemorative-dates-picker.tsx`; `src/lib/product-form-load-contract.test.ts`; `src/components/product-form.test.ts`; `scripts/remocoes-declaradas.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n -i "commemorative" src/components/product-form.tsx` → nenhuma linha
  - [ ] `npx vitest run src/lib/product-form-load-contract.test.ts src/components/product-form.test.ts` → passam
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Formulário de produto em produção mostra um só bloco para marcar datas e salvar grava em product_facets
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E151)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit; o segundo seletor volta.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E152 · Redirecionar com 301 a rota de datas que sair e apontar menu, rodapé e sitemap para a que fica

- **Rastreio:** ARQ-03, PERF-09
- **Onda / ordem:** Onda 7 · depois de E150 · paralelizável com E145, E146, E147, E148, E149, E151
- **Objetivo de negócio:** Uma só página por data no site e no Google, com todos os produtos e paginação.
- **Tipo:** servidor · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D20 (bloqueia esta etapa; ver a seção 3 do plano)
- **Contexto mínimo (da auditoria):** Coexistem /datas-comemorativas (datas-comemorativas.index.tsx e .$slug.tsx: modelo antigo, corte em 24) e /brindes-por-data (brindes-por-data.$slug.tsx:18, facetas, paginada). Menu (site-header.tsx:43), rodapé (site-footer.tsx:44) e sitemap (sitemap-xml.ts:122, sitemap-vitrines[.]xml.ts:93) apontam para a antiga.
- **Escopo, fazer:**
  1. Na rota que sair (opção A: /datas-comemorativas e /datas-comemorativas/$slug), responder 301 para a equivalente que fica, preservando o slug.
  2. Trocar os links de site-header.tsx:43 e site-footer.tsx:44 e as entradas de sitemap-xml.ts:122 e sitemap-vitrines[.]xml.ts:93.
  3. Ajustar src/lib/ssr-integrity.test.ts e os testes de sitemap que citam a rota antiga; incluir teste do 301.
- **Escopo, NÃO fazer:** Não apagar as tabelas commemorative_dates e product_commemorative_dates; não mudar slug de termo.
- **Arquivos/objetos esperados:** `src/routes/datas-comemorativas.index.tsx`; `src/routes/datas-comemorativas.$slug.tsx`; `src/components/site-header.tsx`; `src/components/site-footer.tsx`; `src/lib/sitemap-xml.ts`; `src/routes/sitemap-vitrines[.]xml.ts`; `src/lib/ssr-integrity.test.ts`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `curl -sI http://localhost:8080/datas-comemorativas/natal` → 301 com Location /brindes-por-data/natal (opção A)
  - [ ] `curl -s http://localhost:8080/sitemap-vitrines.xml | rg -c "datas-comemorativas"` → 0 (opção A)
  - [ ] `npx vitest run src/lib/ssr-integrity.test.ts src/lib/sitemap-xml.test.ts` → passam
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: GET /datas-comemorativas/natal em produção responde 301 para /brindes-por-data/natal (opção A)
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E152)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request em produção com o status recebido.
- **Rollback:** Reverter o commit; as duas rotas voltam a coexistir.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E153 · Verificar a onda 7 em produção: funcionalidades não iniciadas que dependem do dono

- **Rastreio:** IDs tratados na onda 7 (9, ver matriz)
- **Onda / ordem:** Onda 7 · depois de E138 a E152 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que as funcionalidades novas aprovadas pelo dono estão no ar e as não aprovadas seguem bloqueadas.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 7 vai da E138 à E152. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E138 a E152 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E138) Em produção, nenhum pedido mais antigo que o prazo publicado guarda nome, e-mail ou telefone
  - [ ] (E139) Em produção, `email_outbox` existe e não é legível por usuário comum
  - [ ] (E140) Em /painel/admin/observabilidade de produção, o cartão mostra a contagem real da fila
  - [ ] (E141) Em produção, `handle_new_user` é a versão nova e o cadastro atual do site segue criando empresa
  - [ ] (E146) RPC export_my_data chamada com a conta de teste em produção devolve JSON só com dados dela
  - [ ] (E148) Desligar `chat` em `app_flags` faz `start_conversation` recusar em até 1 min, sem deploy
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
