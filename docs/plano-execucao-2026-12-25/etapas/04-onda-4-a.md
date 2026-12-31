# Onda 4: Ligar ou remover o que ficou solto (parte 1 de 2): E070 a E076

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E070 · Confirmar ou aplicar em produção a função transacional de salvar produto (migration de 26/12)

- **Rastreio:** ARQ-01, DAD-06
- **Onda / ordem:** Onda 4 · depois de E004 · paralelizável com E074, E075, E076, E077, E078, E079
- **Objetivo de negócio:** A função que salva produto e faixas de uma vez precisa existir no banco real antes de a tela passar a chamá-la.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/migrations/20261226235000_salvar_produto_com_faixas.sql:52-313` cria `save_product_with_tiers` (PR #166). Nenhum workflow aplica migration e o repositório não prova que esta foi aplicada em produção. A função é só aditiva: nenhuma tela a chama (`rg save_product_with_tiers src` → 0), então aplicar é compatível com o site no ar.
- **Escopo, fazer:**
  1. Ler a nota de E004: se a função já existe com os 6 parâmetros, registrar a prova e encerrar.
  2. Se não existe: com o sim do dono, aplicar o arquivo com `psql -v ON_ERROR_STOP=1 -f` e registrar a versão em `schema_migrations`.
  3. Conferir o EXECUTE: `authenticated` sim, `anon` não (migration :308-312).
- **Escopo, NÃO fazer:** Não alterar o corpo da função; não aplicar `scripts/sql/ensaio-salvar-produto/volta.sql`.
- **Arquivos/objetos esperados:** `supabase/migrations/20261226235000_salvar_produto_com_faixas.sql`; `scripts/sql/ensaio-salvar-produto/volta.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select to_regprocedure('public.save_product_with_tiers(uuid,jsonb,jsonb,jsonb,jsonb,jsonb)')` → não nulo
  - [ ] `select has_function_privilege('anon','public.save_product_with_tiers(uuid,jsonb,jsonb,jsonb,jsonb,jsonb)','EXECUTE')` → f
  - [ ] `select prosecdef from pg_proc where proname='save_product_with_tiers'` → f (SECURITY INVOKER)
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Nada muda para o vendedor: salvar produto pelo painel continua como hoje.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E070)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/ensaio-salvar-produto/volta.sql (DROP da função).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E071 · Levar para o CI a prova de que falha no meio do salvamento não apaga faixas nem duplica produto

- **Rastreio:** ARQ-01, DAD-06
- **Onda / ordem:** Onda 4 · depois de E021 · paralelizável com E074, E075, E076, E077, E078, E079
- **Objetivo de negócio:** Uma mudança futura que quebre o tudo-ou-nada do salvamento de produto deixa o CI vermelho.
- **Tipo:** teste · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A prova de `save_product_with_tiers` vive em `scripts/sql/ensaio-salvar-produto/2-prova.sql` e `rodar.sh`, que usam ferramenta local e não rodam no CI (`.github/workflows/ci.yml` só roda Vitest). Aceite da auditoria (:94): erro no meio mantém faixas e variações antigas; segundo clique após erro não cria outro produto.
- **Escopo, fazer:**
  1. Em `src/lib/rls-escrita.test.ts`, como dono da fixture: criar produto com 2 faixas pela RPC; chamar de novo com faixas sobrepostas e esperar erro.
  2. Ler as faixas depois do erro e conferir que são as 2 originais; chamar a RPC com o id devolvido e conferir que segue existindo 1 produto.
  3. Caso negativo: outro usuário chama a RPC com o id desse produto → erro e nenhuma linha alterada.
- **Escopo, NÃO fazer:** Não alterar `.github/workflows/ci.yml` (o Vitest já roda contra o banco local); não apagar o ensaio de `scripts/sql`.
- **Arquivos/objetos esperados:** `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`; `src/lib/rls-papeis.test.ts (ajudante de login criado em E021)`; `scripts/sql/ensaio-salvar-produto/2-prova.sql`; `supabase/migrations/20261226235000_salvar_produto_com_faixas.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, `npx vitest run src/lib/rls-escrita.test.ts -t "salvar produto"` → 3 testes passando
  - [ ] `rg -c "save_product_with_tiers" src/lib/rls-escrita.test.ts` → 3 ou mais
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E071)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do `vitest` no CI com os casos novos.
- **Rollback:** Remover os três casos de teste.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E072 · Regenerar types.ts para incluir a função save_product_with_tiers

- **Rastreio:** TIP-01
- **Onda / ordem:** Onda 4 · depois da preparação (E001 a E005) · paralelizável com E074, E075, E076, E077, E078, E079
- **Objetivo de negócio:** O código passa a enxergar a função de salvar produto que o banco já tem, passo necessário para ligar o formulário a ela.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/integrations/supabase/types.ts não muda desde 23/12 (commit b22d5c3) e não declara save_product_with_tiers, criada em supabase/migrations/20261226235000_salvar_produto_com_faixas.sql:52 (`rg save_product_with_tiers src` = 0). Nenhum script gera o arquivo (`rg "gen types"` em package.json, .github e scripts = 0).
- **Escopo, fazer:**
  1. Subir o banco local (`supabase start`, CLI 2.115.0 como em ci.yml:52) e rodar `supabase gen types typescript --local --schema public`.
  2. Formatar com `npx prettier --write`, substituir src/integrations/supabase/types.ts e conferir o diff: só acréscimos esperados.
  3. Sem Docker no ambiente: acrescentar à mão a entrada da RPC conforme a migration (6 argumentos, retorno uuid) e avisar na PR.
- **Escopo, NÃO fazer:** Não gerar a partir do banco de produção nem mexer em .github/ (a conferência no CI é a etapa E115).
- **Arquivos/objetos esperados:** `src/integrations/supabase/types.ts`; `supabase/migrations/20261226235000_salvar_produto_com_faixas.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -c "save_product_with_tiers" src/integrations/supabase/types.ts` → 1 ou mais
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] `npx vitest run src/lib/schema-guards.test.ts` → todos passam
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E072)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit: o arquivo é só de tipos.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E073 · Ligar o formulário de produto à função transacional e guardar o id devolvido

- **Rastreio:** ARQ-01, DAD-06
- **Onda / ordem:** Onda 4 · depois de E070, E072 · paralelizável com E074, E075, E076, E077, E078, E079
- **Objetivo de negócio:** Queda de rede ao salvar não apaga mais a tabela de preços nem cria produto duplicado no segundo clique.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `product-form.tsx:420-505` grava products e depois apaga e reinsere faixas, variações, datas e facetas em pedidos separados; o comentário :434-435 diz 'substituição atômica'. O `catch` (:582-584) não guarda o id do produto novo. `save_product_with_tiers` (`supabase/migrations/20261226235000_*.sql:52`) aceita `id` por faixa e variação.
- **Escopo, fazer:**
  1. Trocar o bloco :420-505 por `supabase.rpc('save_product_with_tiers', ...)` com produto, faixas e variações (com o `id` das linhas carregadas), facetas e datas.
  2. Guardar o id devolvido no estado do formulário logo após a RPC, para que nova tentativa (inclusive depois de falha de foto) seja atualização, não criação.
  3. Conferir que `src/integrations/supabase/types.ts` já declara a RPC (regenerado em E072) e corrigir o comentário :434-435.
  4. Manter o bloqueio por carga incompleta (:327), as fotos e o reenvio para análise (:507-563); ajustar `product-form-load-contract.test.ts` se ele ler o trecho trocado.
- **Escopo, NÃO fazer:** Não fatiar o formulário (MAN-02 é de outra área) nem mudar a função no banco; não enviar `[]` para lista que não carregou.
- **Arquivos/objetos esperados:** `src/components/product-form.tsx`; `src/integrations/supabase/types.ts`; `src/lib/product-form-load-contract.test.ts`; `src/lib/price-tiers.ts`; `src/lib/product-variants.ts`; `supabase/migrations/20261226235000_salvar_produto_com_faixas.sql`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -c "save_product_with_tiers" src/components/product-form.tsx` → 1 ou mais
  - [ ] `rg -n "\.delete\(\)" src/components/product-form.tsx` → só a linha de `product_images`
  - [ ] `npx tsc --noEmit` → 0 erros e `npx vitest run src/lib/product-form-load-contract.test.ts` → 0 falhas
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: No painel, editar e salvar um produto mantém faixas e variações; a aba de rede mostra 1 chamada `rpc/save_product_with_tiers`.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E073)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; a função no banco fica sem uso, como hoje.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E074 · Apagar os 25 componentes de interface sem uso e as 22 dependências que só serviam a eles

- **Rastreio:** MAN-03
- **Onda / ordem:** Onda 4 · depois da preparação (E001 a E005) · paralelizável com E071, E072, E073, E075, E076, E077
- **Objetivo de negócio:** Menos pacotes para atualizar e menos superfície de vulnerabilidade, sem efeito no site.
- **Tipo:** limpeza · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 25 dos 46 arquivos de src/components/ui não são importados por nenhuma tela (conferido com `rg`: só sidebar.tsx importa separator e tooltip, e toggle-group.tsx importa toggle). A auditoria mede 2.794 linhas. src/hooks/use-mobile.tsx só é usado por sidebar.tsx. package.json tem 15 pacotes @radix-ui sem uso (accordion, aspect-ratio, avatar, collapsible, context-menu, hover-card, menubar, navigation-menu, progress, radio-group, separator, slider, toggle, toggle-group, tooltip), cmdk, embla-carousel-react, input-otp, react-day-picker, react-resizable-panels, vaul e @hookform/resolvers (:20).
- **Escopo, fazer:**
  1. Apagar accordion, aspect-ratio, avatar, breadcrumb, calendar, carousel, collapsible, command, context-menu, drawer, form, hover-card, input-otp, menubar, navigation-menu.
  2. Apagar pagination, progress, radio-group, resizable, separator, sidebar, slider, toggle-group, toggle e tooltip, mais src/hooks/use-mobile.tsx.
  3. Antes de apagar cada um, rodar `rg "components/ui/<nome>\"" src` e confirmar 0 import fora de src/components/ui.
  4. Declarar os caminhos apagados em scripts/remocoes-declaradas.json, com o motivo, para o vigia de refs não alarmar.
  5. Para cada pacote, confirmar `rg "from \"<pacote>" src` = 0. react-hook-form fica: src/components/product-form.tsx usa.
  6. Rodar `npm uninstall` dos 22 pacotes do contexto, o que atualiza package.json e package-lock.json juntos.
  7. Rodar `node scripts/check-lockfile.mjs` e anotar na PR que bun.lock segue a decisão do lockfile único (MAN-01, outra área).
- **Escopo, NÃO fazer:** Não tocar em package.json (é a etapa seguinte) nem em src/components/pagination-nav.tsx, que está em uso. Não atualizar versão de outro pacote nem regenerar o lock inteiro; não editar bun.lock à mão.
- **Arquivos/objetos esperados:** `src/components/ui/ (os 25 arquivos listados em fazer)`; `src/hooks/use-mobile.tsx`; `scripts/remocoes-declaradas.json`; `package.json`; `package-lock.json`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `ls src/components/ui | wc -l` → 21
  - [ ] `npx tsc --noEmit` e `npx eslint .` → 0 erros
  - [ ] `npm run build` → termina sem erro
  - [ ] `node scripts/check-lockfile.mjs` → exit 0
  - [ ] `rg -n "cmdk|vaul|embla-carousel|input-otp|react-day-picker|react-resizable-panels|hookform/resolvers" package.json` → nenhuma linha
  - [ ] `npm ci && npm run build` → termina sem erro
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Home e painel abrem em produção sem erro de módulo ausente no console do navegador
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E074)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída de `npx tsc --noEmit`, `npx eslint .` e `npm run build`.
- **Rollback:** Reverter o commit: só apaga arquivos sem uso / Reverter o commit de package.json e package-lock.json.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E075 · Ligar no-unused-vars como erro no ESLint e limpar os cerca de 20 símbolos sem uso

- **Rastreio:** MAN-04
- **Onda / ordem:** Onda 4 · depois da preparação (E001 a E005) · paralelizável com E072, E073, E074, E076, E077, E078
- **Objetivo de negócio:** Sobra de código deixa de crescer sem aviso: importar algo e não usar passa a reprovar a PR.
- **Tipo:** limpeza · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** eslint.config.js:36 desliga `@typescript-eslint/no-unused-vars` e tsconfig.json:19 tem `noUnusedLocals: false`. A revalidação achou 20 símbolos sem uso, ex.: src/routes/__root.tsx:5,7,11,14; buscar.tsx:24,133; painel.produtos.novo.tsx:2,3; quote-cart-drawer.tsx:2; comparar.tsx:4; empresa.$slug.tsx:4.
- **Escopo, fazer:**
  1. Em eslint.config.js:36 trocar "off" por ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }].
  2. Rodar `npx eslint .` e apagar cada import ou declaração apontada; só prefixar com `_` o parâmetro exigido pela assinatura.
  3. Deixar `noUnusedLocals` do tsconfig como está: o CI já roda `npx eslint .` e a regra do lint cobre o caso.
- **Escopo, NÃO fazer:** Não mexer em src/components/ui nem em src/routeTree.gen.ts; não apagar código usado só por teste sem conferir.
- **Arquivos/objetos esperados:** `eslint.config.js`; `src/routes/__root.tsx`; `src/routes/buscar.tsx`; `src/routes/_authenticated/painel.produtos.novo.tsx`; `src/components/quote-cart-drawer.tsx`; `src/routes/comparar.tsx`; `src/routes/empresa.$slug.tsx`; `demais arquivos que o lint apontar`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx eslint .` → 0 erros
  - [ ] Acrescentar um import sem uso em um arquivo e rodar `npx eslint <arquivo>` → erro no-unused-vars (desfazer depois)
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E075)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída de `npx tsc --noEmit`, `npx eslint .` e `npm run build`.
- **Rollback:** Reverter o commit; a regra volta a "off".
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E076 · Corrigir a invalidação de cache do kit e pôr espera na busca de produto do admin de kits

- **Rastreio:** MAN-06, OBS-PERF-01
- **Onda / ordem:** Onda 4 · depois da preparação (E001 a E005) · paralelizável com E073, E074, E075, E077, E078, E079
- **Objetivo de negócio:** Admin edita um kit e vê a vitrine atualizada na hora; a busca de produto deixa de consultar o banco a cada tecla.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/routes/_authenticated/painel.admin.kits.tsx:135 invalida ["kit-detail"], chave que nenhuma consulta usa; a chave real é ["kit-items", kitId] (src/routes/kit.$slug.tsx:53, cache de 5 min). No mesmo arquivo, a busca de produto (:184-185) consulta a cada tecla digitada no campo (:570-571).
- **Escopo, fazer:**
  1. Em invalidarTudo (:131-136) trocar ["kit-detail"] por ["kit-items"].
  2. Atrasar em 250 ms o valor de `busca` usado na queryKey (:184), no padrão de espera de src/components/search-autocomplete.tsx.
  3. Extrair a lista de chaves invalidadas para função pura e testar que contém "kit-items" e não contém "kit-detail".
- **Escopo, NÃO fazer:** Não fatiar o arquivo nem trocar os `as unknown as` (etapa E172).
- **Arquivos/objetos esperados:** `src/routes/_authenticated/painel.admin.kits.tsx`; `src/routes/kit.$slug.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n '\["kit-detail"\]' src` → nenhuma linha
  - [ ] Teste novo da lista de chaves → passa; com a linha revertida → falha
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: No admin, alterar item de um kit e abrir /kit/<slug> na mesma aba mostra o item novo
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E076)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
