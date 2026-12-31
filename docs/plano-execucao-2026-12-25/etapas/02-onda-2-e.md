# Onda 2: Dado de um não pode ser lido, forjado ou apagado por outro (parte 5 de 6): E041 a E047

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E041 · Aplicar em produção as regras de validação e validar as que não têm violação

- **Rastreio:** VAL-01, VAL-03, VAL-04, VAL-07
- **Onda / ordem:** Onda 2 · depois de E040 · paralelizável com E037, E038, E039, E042, E043, E044
- **Objetivo de negócio:** Dado inválido ou malicioso deixa de ser gravado mesmo por quem chama a API sem passar pela tela.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Os CHECKs entram como `NOT VALID`: valem para gravações novas e não varrem as linhas antigas. A nota de E004 diz quais regras têm zero violação em produção e podem ser validadas na hora. Lição do repositório: CHECK `NOT VALID` com erro só aparece na primeira gravação (`docs/ROADMAP.md:742-750`).
- **Escopo, fazer:**
  1. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  2. Rodar `VALIDATE CONSTRAINT` só nas regras marcadas 'valida na hora'; as demais ficam `NOT VALID` com a contagem anotada na PR.
  3. Em transação revertida, gravar um valor válido em cada coluna nova com regra (prova de que nenhuma expressão é inválida).
- **Escopo, NÃO fazer:** Não corrigir dado de cliente para a validação passar; regra com violação fica `NOT VALID` e vai para o dono decidir.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_checks_de_validacao.sql (criado em E040)`; `scripts/sql/volta/<timestamp>_checks_de_validacao.sql (criado em E040)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select count(*) from pg_constraint where conname in (<lista da PR>)` → igual ao número de CHECKs da migration
  - [ ] `select conname from pg_constraint where conname in (<lista da PR>) and not convalidated` → só as regras marcadas 'fica NOT VALID'
  - [ ] Em transação revertida, UPDATE de produto com `promo_price=-5` → erro 23514
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Salvar produto, perfil da empresa, avaliação e pedido de amostra válidos pelo site continua funcionando.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E041)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar o SQL de volta da PR (DROP CONSTRAINT de cada regra nova).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E042 · Conferir a assinatura do arquivo na tela e no servidor e remover o que divergir

- **Rastreio:** VAL-05
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E038, E039, E041, E043, E045, E046
- **Objetivo de negócio:** Arquivo disfarçado de imagem é barrado na tela e não fica guardado mesmo se enviado sem passar por ela.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `uploadFile` confia em `file.type` (`src/lib/portal.ts:79-91`) e é usado por produto, perfil e kit; o chat envia direto (`painel.mensagens.$id.tsx:312-314`). Os buckets só limitam tipo declarado e tamanho (`supabase/migrations/20261202120200_create_storage_buckets.sql:24`). Não há leitura dos bytes iniciais em `src/`. A auditoria pede conferência dos bytes no servidor (`docs/AUDITORIA-2026-12.md:1320-1321`; aceite: HTML renomeado para `.png` é recusado). O upload sai do navegador direto para o Storage (`src/lib/portal.ts:86`). Funções de servidor autenticadas já existem com `requireSupabaseAuth` (`src/lib/quote-cart.functions.ts:3`).
- **Escopo, fazer:**
  1. Criar `src/lib/assinatura-arquivo.ts`: lê os primeiros bytes e reconhece JPEG, PNG, WebP, AVIF, GIF e PDF; devolve o tipo real ou nulo.
  2. Chamar em `uploadFile` e no envio de anexo do chat; recusar quando o tipo real difere de `file.type` ou não está na lista aceita.
  3. Testes em `src/lib/assinatura-arquivo.test.ts`: HTML com nome `.png` é recusado; um arquivo mínimo de cada formato é aceito.
  4. Criar `src/lib/upload.functions.ts`: função de servidor autenticada que recebe bucket e caminho, baixa os primeiros bytes e usa `assinatura-arquivo.ts`.
  5. Se a assinatura divergir do tipo do objeto, remover o arquivo pela Storage API e devolver erro; chamar depois de cada upload e antes de gravar a linha que o referencia.
  6. Recusar caminho que não comece pela pasta de quem chama (empresa do usuário ou conversa de que participa).
  7. Registrar em `docs/SEGURANCA.md` o limite que sobra: objeto enviado direto ao Storage, sem linha apontando, só sai pela varredura de órfãos.
- **Escopo, NÃO fazer:** Não tratar esta etapa como barreira de segurança: quem chama a API direto só é barrado nesta etapa. Não trafegar o arquivo inteiro pela função (limite de corpo da hospedagem: ⚠ confirmar); não expor chave de serviço ao navegador.
- **Arquivos/objetos esperados:** `src/lib/assinatura-arquivo.ts (novo)`; `src/lib/assinatura-arquivo.test.ts (novo)`; `src/lib/portal.ts`; `src/routes/_authenticated/painel.mensagens.$id.tsx`; `src/lib/upload.functions.ts (novo)`; `src/components/product-form.tsx`; `src/routes/_authenticated/painel.perfil.tsx`; `src/routes/_authenticated/painel.admin.kits.tsx`; `docs/SEGURANCA.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/assinatura-arquivo.test.ts` → HTML com nome `.png` recusado; PNG, JPEG, WebP, AVIF, GIF e PDF aceitos
  - [ ] `rg -l "assinatura-arquivo" src/lib/portal.ts src/routes/_authenticated` → 2 arquivos
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] Teste da função com objeto HTML gravado como `image/png` no banco local → devolve erro e o objeto não existe mais no bucket
  - [ ] `rg -l "upload.functions" src --glob '!*.test.ts'` → inclui `src/lib/portal.ts` e `painel.mensagens.$id.tsx`
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: No painel, enviar um .html renomeado para .png mostra erro e não cria objeto no bucket.
  - [ ] Em produção: Foto válida enviada pelo painel aparece no produto; objeto divergente some do bucket e a tela mostra erro.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E042)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; os uploads voltam a conferir só o tipo declarado / Reverter a PR; os uploads voltam a gravar sem conferência no servidor.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E043 · Preparar migration que esconde colunas internas de empresa, produto, pergunta, avaliação e kit

- **Rastreio:** AUTZ-04, AUTZ-05
- **Onda / ordem:** Onda 2 · depois de E021 · paralelizável com E038, E039, E041, E042, E046, E047
- **Objetivo de negócio:** Concorrente com conta comum deixa de ler CNPJ e motivo de reprovação de outra empresa; visitante deixa de ler identificadores internos.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Só `anon` tem permissão por coluna em companies (`supabase/migrations/20260726160451_*.sql:6`); `authenticated` lê a tabela inteira (`20260715185832_*.sql:101`). `anon` lê inteiras products, product_questions, company_reviews e kits. 52 linhas das migrations usam `owner_id = auth.uid()`; o painel também (`use-my-company.ts:36-40`).
- **Escopo, fazer:**
  1. Migration nova: função `get_my_company()` (o dono lê a própria linha inteira) e permissão por coluna para `authenticated` em companies sem `cnpj` e `rejection_reason`.
  2. Ensaiar no banco local se tirar `owner_id` quebra as policies que o leem como o próprio usuário (⚠ confirmar); se quebrar, manter `owner_id` legível e anotar na PR.
  3. Para `anon`, colunas de products, product_questions, company_reviews e kits sem `moderated_by`, `moderation_reason`, `asker_user_id`, `author_id`, `created_by`.
  4. Testes: conta comum pedindo `cnpj` de outra empresa → erro (aceite :216); vitrine, painel do dono e admin seguem lendo. Regenerar `types.ts` com a função nova.
- **Escopo, NÃO fazer:** Não aplicar antes de E044 estar publicada: o site atual usa `select("*")` no painel e quebraria.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_colunas_sensiveis.sql (novo)`; `scripts/sql/volta/<timestamp>_colunas_sensiveis.sql (novo)`; `src/lib/rls-escrita.test.ts (criar se ainda não existir; login pelo ajudante de E021)`; `src/lib/rls-contract.test.ts`; `src/integrations/supabase/types.ts`; `supabase/migrations/20260726160451_f50293ce-47dc-4690-9cea-901dca1cd6a7.sql`; `supabase/migrations/20260715185832_43874acf-3d0f-4bd6-8ac8-118708209ab2.sql`; `src/hooks/use-my-company.ts`; `docs/BANCO-DE-DADOS.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] No CI, GET `companies?select=cnpj` com conta comum de outra empresa → erro 42501
  - [ ] No CI, o bloco de catálogo público de `rls-contract.test.ts` (:257) → todos os casos passando
  - [ ] No CI, RPC `get_my_company` com o dono da fixture → 1 linha com `cnpj` e `rejection_reason`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E043)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Fechar a PR; nada foi aplicado.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E044 · Fazer o painel ler a própria empresa pela função e as demais telas pedirem só colunas públicas

- **Rastreio:** AUTZ-04, AUTZ-05
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E038, E039, E040, E041, E046, E047
- **Objetivo de negócio:** O site fica pronto para o banco esconder colunas internas sem derrubar painel, avaliações nem perguntas.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useMyCompany` faz `select` direto filtrando por `owner_id`, com `*` por padrão (`src/hooks/use-my-company.ts:28-44`); o painel mostra `cnpj` e `rejection_reason` da própria empresa (`painel.perfil.tsx:202`, `painel.index.tsx:179`). `company-reviews.tsx:157` pede `author_id` também para visitante. Há 22 leituras de companies em `src`.
- **Escopo, fazer:**
  1. Em `use-my-company.ts`, chamar a RPC `get_my_company`; se ela ainda não existir no banco (erro PGRST202), cair no `select` atual: funciona antes e depois da migration.
  2. Em `company-reviews.tsx`, pedir `author_id` só com usuário logado; conferir as 22 leituras de companies (auditoria :216) e trocar qualquer `*` por lista de colunas.
  3. Chamar a RPC sem depender de `types.ts`: a assinatura entra no arquivo com a migration (E043), que o regenera.
- **Escopo, NÃO fazer:** Não remover o caminho antigo antes de a migration estar aplicada em produção; não mudar o que cada tela mostra.
- **Arquivos/objetos esperados:** `src/hooks/use-my-company.ts`; `src/components/company-reviews.tsx`; `src/routes/_authenticated/painel.perfil.tsx`; `src/routes/_authenticated/painel.index.tsx`; `src/routes/empresa.$slug.tsx`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -c "get_my_company" src/hooks/use-my-company.ts` → 1 ou mais
  - [ ] `rg -n 'author_id' src/components/company-reviews.tsx` → o `select` público não cita `author_id`
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Painel do vendedor abre início e perfil com os dados da empresa antes e depois da migration de colunas.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E044)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter a PR; o painel volta ao `select` direto.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E045 · Aplicar em produção a restrição de colunas internas, depois de a tela nova estar no ar

- **Rastreio:** AUTZ-04, AUTZ-05
- **Onda / ordem:** Onda 2 · depois de E043, E044, E006 · paralelizável com E041, E042, E046, E047, E048, E049
- **Objetivo de negócio:** Motivo de reprovação, CNPJ e identificadores internos deixam de ficar visíveis a concorrentes e visitantes.
- **Tipo:** banco · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Toda migration tem de ser compatível com o site que já está no ar (`docs/ROADMAP.md:1047-1062`). Esta só é compatível com a tela de E044: o site publicado hoje (commit `e7b3afa`, 27/12) lê companies com `select("*")` no painel. As publicações estão bloqueadas desde 28/12: a ordem depende da infraestrutura.
- **Escopo, fazer:**
  1. Confirmar que a produção serve um commit que contém `get_my_company` em `src/hooks/use-my-company.ts`.
  2. Com o sim do dono, mergear e aplicar com `psql -v ON_ERROR_STOP=1 -f`; registrar a versão em `schema_migrations`.
  3. Rodar as consultas da checklist e abrir home, página de empresa, produto e painel; colar o resultado na PR.
- **Escopo, NÃO fazer:** Não aplicar com o site antigo no ar; se o painel do vendedor falhar, aplicar o SQL de volta na hora.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_colunas_sensiveis.sql (criado em E043)`; `scripts/sql/volta/<timestamp>_colunas_sensiveis.sql (criado em E043)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `select has_column_privilege('authenticated','public.companies','cnpj','SELECT')` → f
  - [ ] `select has_column_privilege('anon','public.products','moderation_reason','SELECT')` → f e `has_column_privilege('anon','public.products','name','SELECT')` → t
  - [ ] `select to_regprocedure('public.get_my_company()')` → não nulo
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Home, /empresa/<slug>, /produto/<id> e o painel do vendedor respondem 200 depois da migration.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E045)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída do teste no banco local; consulta em produção que prova o objeto, com data e hora.
- **Rollback:** Aplicar scripts/sql/volta/<timestamp>_colunas_sensiveis.sql (devolve o SELECT de tabela).
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E046 · Ligar no painel a checagem de senha vazada, a confirmação de e-mail e o limite de tentativas

- **Rastreio:** AUTN-03, OBS-AUTN-01
- **Onda / ordem:** Onda 2 · depois de E002, E010 · paralelizável com E043, E044, E045, E047, E048, E049
- **Objetivo de negócio:** Senha conhecida de vazamento e tentativa em massa deixam de passar pelo login do portal.
- **Tipo:** infra · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Só para o que E002 achar desligado. A confirmação de e-mail muda o cadastro: o site publicado precisa já tratar cadastro sem sessão (etapa E010). A checagem de senha vazada pode exigir plano pago da Supabase (⚠ confirmar antes; se exigir, é custo novo para o dono).
- **Escopo, fazer:**
  1. Com o sim do dono, ligar no painel cada trava desligada, uma por vez.
  2. Depois de cada uma, entrar em /auth com uma conta de teste e confirmar que o login responde.
  3. Atualizar a seção 'Travas de login' de docs/OPERACAO.md com o valor novo e a data.
- **Escopo, NÃO fazer:** Não ligar captcha aqui (decisão própria); não ligar confirmação de e-mail antes de o site tratar cadastro sem sessão.
- **Arquivos/objetos esperados:** `docs/OPERACAO.md`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] Nova leitura da configuração mostra as travas pedidas ligadas
  - [ ] Login de conta de teste em /auth depois da mudança → entra no painel
  - [ ] `rg -n "Travas de login" docs/OPERACAO.md` → seção com a data nova
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] Resultado registrado, com data, no documento indicado em "Arquivos" (PR só de documento mergeada)
  - [ ] Em produção: Em produção, cadastro com a senha '12345678' é recusado pelo servidor de login.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E046)`, ou o que falta
- **Evidência a anexar no fechamento:** leitura do painel ou da API com data e hora; saída dos comandos do checklist.
- **Rollback:** Desligar a trava no painel e registrar em docs/OPERACAO.md.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E047 · Recusar senha fraca no cadastro e na troca de senha, sem travar o login de quem já tem conta

- **Rastreio:** AUTN-03
- **Onda / ordem:** Onda 2 · depois da preparação (E001 a E005) · paralelizável com E043, E044, E045, E046, E049, E050
- **Objetivo de negócio:** Conta nova deixa de nascer com senha como '12345678'.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** src/lib/auth-form.ts:14 aceita qualquer senha de 8 a 72 caracteres; o medidor (linhas 23-35) só pinta a barra, e '12345678' tira nota 2. O mesmo `passwordSchema` valida o login (src/routes/auth.tsx:64), o cadastro (:85) e a troca (src/routes/redefinir-senha.tsx:69).
- **Escopo, fazer:**
  1. Criar `newPasswordSchema` em auth-form.ts que recusa nota abaixo de 3 ('Boa') do medidor e devolve a dica do que falta.
  2. Usar o schema novo só no cadastro (auth.tsx:85) e em redefinir-senha.tsx:69; o login segue com o schema atual.
  3. Criar src/lib/auth-form.test.ts: '12345678' recusada no cadastro e aceita no campo de login.
- **Escopo, NÃO fazer:** Não aplicar a regra nova ao login: quem já tem senha fraca precisa conseguir entrar para trocar.
- **Arquivos/objetos esperados:** `src/lib/auth-form.ts`; `src/routes/auth.tsx`; `src/routes/redefinir-senha.tsx`; `src/lib/auth-form.test.ts (novo)`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `npx vitest run src/lib/auth-form.test.ts` → '12345678' falha em `newPasswordSchema` e passa em `passwordSchema`
  - [ ] `rg -n "newPasswordSchema" src/routes` → 2 arquivos (auth.tsx e redefinir-senha.tsx)
  - [ ] `npx tsc --noEmit` → 0 erros
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Em /auth de produção, cadastro com '12345678' mostra erro de senha fraca antes de enviar.
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E047)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; saída dos comandos do checklist; request ou captura da tela em produção.
- **Rollback:** Reverter o commit.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
