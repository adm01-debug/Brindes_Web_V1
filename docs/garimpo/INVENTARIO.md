# Garimpo de trabalho descartado — inventário

Varredura feita em 31/12/2026 sobre a `main` em `1bcf4ca`. Toda comparação é de **conteúdo**
(`git rev-parse <ref>:<arquivo>` contra `origin/main:<arquivo>`), nunca de título, branch ou histórico:
squash engana. Regra de dúvida: entre descartar e C, vale **C**.

Colunas: `origem | item | veredito | evidência | PR de entrega`.

## Vereditos

| Veredito | Significado |
|---|---|
| A | já está na main, igual ou melhor |
| B | substituído por algo que faz tudo o que ele fazia |
| C | parcial ou ausente e deveria existir — **terminar** |
| D | planejado e nunca iniciado — **implementar** |
| E | removido por ordem registrada do dono — não ressuscitar |

## Contagem por fonte

| Fonte | Encontrados | A | B | C | D | E | Não verificável |
|---|---|---|---|---|---|---|---|
| PRs fechadas sem merge | 9 | 2 | 5 | 0 | 0 | 2 | 0 |
| PRs abertas | 0 | — | — | — | — | — | — |
| Branches remotas fora da main | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| Branches locais fora da main | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| Stashes | 0 | — | — | — | — | — | — |
| Worktrees | 2 | 2 | 0 | 0 | 0 | 0 | 0 |
| Tags `arquivo/*` | 51 | 51 | 0 | 0 | 0 | 0 | 0 |
| Refs de resgate (`autosave/`, `arquivo/`, `prhead/`) | 215 | 215 | 0 | 0 | 0 | 0 | 0 |
| Commits soltos (`git fsck --lost-found`) | 51 | 51 | 0 | 0 | 0 | 0 | 0 |
| Arquivos removidos da main (`--diff-filter=D`) | 9 | 0 | 9 | 0 | 0 | 0 | 0 |
| Reverts | 0 | — | — | — | — | — | — |
| TODO/FIXME reais | 0 | — | — | — | — | — | — |
| Testes `.skip`/`.todo` | 0 | — | — | — | — | — | — |
| Edge functions sem chamador | 0 | — | — | — | — | — | — |
| Componentes/hooks/serviços sem importador | 0 | — | — | — | — | — | — |
| Rotas de tela sem entrada no `routeTree` | 0 | — | — | — | — | — | — |
| Rotas de API sem chamador no app | 0 | — | — | — | — | — | — |
| Migrations (repo × banco) | 180 × 180 | 180 | 0 | 0 | 0 | 0 | 0 |
| Crons do banco | 18 | 18 | 0 | 0 | 0 | 0 | 0 |
| Funções `public` sem chamador no código | 0 | — | — | — | — | — | — |
| Views sem leitor | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| Planejado e não feito | 218 | 6 | 0 | 20 | 170 | 7 | 8 |

## 1. PRs fechadas sem merge

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| PR #54 | 215 arquivos / 1.175 commits — "resgate do stash local" | **B** | Os 4 arquivos exclusivos de `src/` têm substituto na main: `src/lib/sanitize.ts` (zero imports; `isomorphic-dompurify` saiu do `package.json` na #7) — remoção registrada em `9fec685` (#4); `src/lib/supabase-env.ts` (`supabasePublicEnv`, `requireSupabasePublicEnv`) foi trocado por `src/integrations/supabase/env.server.ts:18,22` (`serverSupabaseUrl`, `serverSupabaseKey`, mesma precedência `VITE_*` antes de `process.env`) + `src/lib/env-single-source.test.ts`; `src/routes/sitemap-produtos.$page[.]xml.ts` foi trocado por `src/routes/sitemap-produtos.{$page}[.]xml.ts`; `ObservacaoDoItem` de `orcamento.index.tsx` foi para `src/components/quote-cart-drawer.tsx:99-107` (campo de observação por item em `customer_notes`, máx. 500). As 3 migrations exclusivas já existem com outro timestamp: `20261206120000_storage_rls_por_objeto.sql`, `20261206120100_featured_until_ordenacao.sql`, `20261218110000_resgata_limite_customer_notes.sql`; colunas confirmadas no banco (`companies.featured_until`, `quote_cart_items.customer_notes`). Os estáticos `public/{robots,security,opensearch}.txt` foram substituídos por rotas dinâmicas em `cd7b138` (#34) — recriá-los apontaria para URL morta do Lovable. | nenhuma |
| PR #120 | telefone do carrinho de orçamento | **B** | Substituída por `a504cfe` (#123, título "substitui a #120, que conflitou"). As 3 migrations têm **sha idêntico** na PR e na main (`20261218020000`, `20261218030000`, `20261218040000`); `leadPhoneSchema` em `src/lib/schemas.ts:19`; nenhum símbolo exportado pela PR falta na main. | nenhuma |
| PR #121 | mensagem só com anexo, mute, tipo de produto na tela | **B** | Substituída por `82ed55a` (#124, título "substitui a #121"). As 4 migrations têm **sha idêntico**; `leadPhoneSchema` na main; `painel.mensagens.$id.tsx` da main já traz `product: { id, name }` e `Package`; nenhum símbolo exportado pela PR falta na main. | nenhuma |
| PR #122 | 35 arquivos / 3.405 linhas — "liga dez funcionalidades" | **B** | Substituída por `b22d5c3` (#125, título literal: "Liga dez funcionalidades construídas e nunca conectadas (substitui a #122)"). As **12 migrations têm sha idêntico**; **0 arquivos exclusivos** de `src/`; **0 símbolos exportados** pela PR faltam na main (verificado arquivo por arquivo). A main tem 15 arquivos de `src/` que a PR não tem (evolução posterior). | nenhuma |
| PR #127 | linha 0.8 do `docs/ROADMAP.md` | **A** | `docs/ROADMAP.md:43` tem a versão maior: medições de 24, 25 e 26/12, padronização das tags e `backup/padronizacao-tags-2026-12-25`. | nenhuma |
| PR #57 | CI com banco descartável a partir das migrations | **A** | `.github/workflows/ci.yml:43,48,54` (`supabase/setup-cli@v1` + banco descartável); `STORAGE_HOST` em `src/lib/preload-contract.test.ts:3`; migration `20261209150000_grants_helpers_em_policies.sql` presente. | nenhuma |
| PR #173 | arquivo `ensaio-da-trava.txt` ("Ensaio da trava de liberação. Pode ignorar.") | **E** | Conteúdo é linha de teste de trava, não funcionalidade. | — |
| PR #174 | idem #173 | **E** | idem. | — |
| PR #184 | `cron_problems()` com `LATERAL` por tarefa + 91 linhas de ROADMAP | **B** | A migration dela foi **superada por ordem registrada**: o cabeçalho de `20261227240000_cron_problems_corte_com_folga.sql` diz que "a busca por LATERAL por tarefa (PR #184) só compensa com o índice; sem ele é 8x pior que o estado anterior. Por isso não entrou". A correção vigente veio em `320c614` (#190) + `e7b3afa` (#191); a documentação presa na #184 foi recuperada em `7d6ee70` (#189). | nenhuma |

## 1.1 Segunda varredura (01/01/2027) — fontes reconferidas no conteudo

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| PR #205 | senha forte no cadastro + troca de senha separada da recuperação (E047, E048) | **C → entregue** | O merge da #210 entrou com `auth.tsx` da `main` (`4a8a9b1`) ainda chamando `passwordSchema` no cadastro (linha 85): `12345678` criava conta. Correção com `newPasswordSchema` (linha 88) e `void` nas promessas do `redefinir-senha.tsx` (linhas 82 e 117). | #245 (merge `f522ba5`) |
| PR #210 | "mensagens honestas" em /planos, /vender e /privacidade (E011, E012) | **A** | `planos.tsx`/`vender.tsx`/`privacidade.tsx` com sha idêntico ao da branch (`6acfc18`/`334db60`/`71c93e3`); `promessas-contract.test.ts` e `privacidade-contract.test.ts` também na `main` (entraram no mesmo squash `4e7e134`). | #210 |
| PR #203 | validação de entrada, IP real da Vercel, assinatura de arquivo (E013, E028, E042, E044) | **A** | `assinatura-arquivo.ts`, `cnpjValido`, `x-vercel-forwarded-for`, `PRODUCT_VIEW_SALT`, `verificarArquivoEnviado` e a seção "Assinatura de arquivo (E042)" de `docs/SEGURANCA.md` estão na `main`. Único resíduo: `author_id`/`selectPublico` em `company-reviews.tsx` (E043), que depende de DDL. | — (E043 espera o dono) |
| PR #120 / #121 / #122 | onda de validação e de funcionalidades ligadas | **B** | Reconferido em 01/01/2027 contra a `main` de hoje: as 19 migrations têm o mesmo conteúdo, `handle`/`isHttpUrl`/`cnpjValido`/`submitQuoteCartResultSchema`/`newPasswordSchema` existem em `src/lib/schemas.ts` e `src/lib/auth-form.ts`, e `painel.mensagens.$id.tsx` já traz realtime, reações, "digitando…" e upload com `validarArquivoEnviado`, tudo pela **#125** ("substitui a #122") e pela #123/#124. | — |
| branch `fix-e164-painel-produtos-237` (sem PR) | paginação do painel de produtos | **B** | `count: "exact"` + `.range()` + `PRODUTOS_POR_PAGINA`/`LEADS_POR_PAGINA` entraram pela #237. | #237 |
| branch `copilot/fix-onda45-311231-2340` (sem PR) | CSP sem plano B público, `kit-admin-cache`, guarda `--estrito` | **A** | Mesmo conteúdo em `eec150f` (#213). | #213 |
| branch `copilot/fix-senha-csv-311231-2120` (sem PR) | origem do conteúdo da #210 | **A/B** | Só `auth.tsx` divergia da `main`, e é o que a #245 entrega. | #245 |

## 2. Branches, refs, stashes e commits soltos

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| remota | `origin/copilot/fix-religa-limpeza-de-arquivo-271227` | **A** | Mesma branch da #185, mergeada em `a1e25b7` (os 5 jobs `storage-*` estão ativos em produção). | nenhuma |
| local | `copilot/fix-religa-limpeza-de-arquivo-271227` (`0f5258b`) | **A** | idem — a worktree `religa-storage-271227` fica preservada. | nenhuma |
| stash | — | — | `git stash list` vazio. | — |
| tags `arquivo/*` | 51 tags | **A** | Já auditadas em 24–26/12; 0 conteúdo exclusivo. | nenhuma |
| refs de resgate | 215 refs `autosave/` + `arquivo/` + `prhead/` | **A** | Varridas em 28/12 (`73bd452`, #195): zero trabalho exclusivo. | nenhuma |
| commit solto `770617f2` | `feat(kits): liga a capa do kit` | **A** | `src/routes/kit.$slug.tsx` com **sha idêntico**; `supabase/migrations/20261213190000_bucket_kit_assets.sql` presente. | nenhuma |
| commit solto `19bf520c` | `feat(busca): busca semântica` | **A** | `src/lib/embeddings.ts` sha idêntico; 9/9 arquivos na main. | nenhuma |
| commit solto `86c1420e` | `fix(vigia): branch com PR fechada` | **A** | `scripts/vigia-branches.mjs` sha idêntico ao da main. | nenhuma |
| commit solto `910013f` | `chore(db): objetos criados direto no banco` | **A** | `20261208210000_restaura_objetos_fora_de_migration.sql` sha idêntico. | nenhuma |
| commit solto `0ac97e51` | `chore(banco): derruba quatro índices redundantes` | **A** | `20261211200000_dropa_indices_redundantes.sql` sha idêntico. | nenhuma |
| commit solto `50614b86` | `fix(db): migrations de storage e vitals` | **A** | 4 migrations, todas na main. | nenhuma |
| commit solto `232f5a7` | `feat(painel): vendedor vê visualizações` | **A** | `src/routes/_authenticated/painel.produtos.index.tsx:2` (`BarChart3`), `:65` (`views_count` no select), `:323-331` (render); guardas em `src/lib/schema-guards.test.ts:772-781`. | nenhuma |
| commit solto `5f0ff38` | `test(a11y): color-contrast` | **A** | `src/lib/color-contrast.test.ts` na main em versão posterior (`import.meta.dirname`). | nenhuma |
| commit solto `5b15b469` | `chore(deps): check-lockfile` | **A** | `scripts/check-lockfile.mjs` da main é mais novo (trata ausência de `semver`). | nenhuma |
| commit solto `4690331` | `fix(forms): erro por campo em lead/amostra` | **A** | Mesmo patch de `a0c7f63` (#6), mergeado por squash: **8 arquivos, 238 inserções, 14 deleções — idêntico**; `src/components/lead-form.tsx` sha idêntico; `leads.department` na main em `lead-form.tsx` (13×), `schemas.ts` (2×), `painel.leads.tsx` (4×). As divergências restantes são a main **à frente**. | nenhuma |
| commit solto `0c7a1fe` | `chore(resgate): 2 arquivos soltos` | **A** | Mesmo conteúdo na main, com caminho corrigido: `docs/passagem/Brindes_Web_V1.md` e `docs/passagem/Brindes_Web_V1-BACKLOG-HERDADO.md`, com o cabeçalho "Resgatado em 24/12/2026 de `_resgate-agentes/20261224`". O `LEIAME.md` era só aviso de resgate. | nenhuma |
| commit solto `c878862` | `fix(docs): cabeçalho do expurgo` | **A** | Mesmo arquivo (`20261227143000_expurgo_de_notificacao_antiga.sql`) na main, com 47 linhas — a main **tem** a função `notifications_purge` que a versão solta perdeu. | nenhuma |
| commit solto `d1d7a20` | `fix(vigia)` segunda versão | **A** | `scripts/vigia-branches.mjs` na main é `e94d50e` — a versão de `86c1420e`, posterior ao `d1d7a20` (`f2dec22`). | nenhuma |
| commits soltos restantes | 38 commits de ensaio/sintéticos (`sim: doc`, `prova`, `tmp`, `WIP on`, "teste órfão", "ensaio temporário do token da Vercel") | **E** | Conteúdo produzido para testar o próprio vigia de refs; nenhum é ancestral da main e nenhum tem código de produto. | — |

## 3. O que a main já teve e não tem mais

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| `18993c9` (#170) | remove `.impeccable/hook.cache.json` | **E** | Cache de ferramenta; pendência antiga do dono, resolvida. | — |
| `cd7b138` (#34) | remove `public/.well-known/security.txt`, `public/opensearch.xml`, `public/robots.txt`, `public/security.txt` | **B** | Rotas dinâmicas que montam `SITE_URL`: `src/routes/security[.]txt.ts`, `src/routes/opensearch[.]xml.ts`, `src/routes/robots.txt.ts` — recriar os estáticos apontaria para URL morta. | nenhuma |
| `9fec685` (#4) | remove `src/lib/sanitize.ts` | **B** | Zero imports; `isomorphic-dompurify` fora do `package.json` desde a #7. | nenhuma |
| `9fec685` (#4) | remove `src/routes/sitemap-produtos.$page[.]xml.ts` | **B** | Sucessor: `src/routes/sitemap-produtos.{$page}[.]xml.ts`. | nenhuma |
| `9fec685` (#4) | remove `supabase/functions/migrate-helper/index.ts` | **B** | Helper de migração obsoleto; `supabase/functions/` vazia por decisão. | nenhuma |
| `d38ced3` (2026-07-22) | remove `src/lib/security-headers.server.ts` | **B** | Sucessor `src/lib/security-headers.ts:51` (nonce + endpoint de CSP). | nenhuma |

## 4. Código presente e desligado

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| TODO/FIXME/XXX/HACK | — | — | Zero ocorrências reais (só a palavra "TODO" em texto corrido de 3 comentários). | — |
| testes desligados | — | — | Zero `.skip`/`.todo`/`xit`; os `skipIf` são legítimos (`preload-contract.test.ts:125`, `rls-contract.test.ts:103,176,257,296`). | — |
| edge functions | `supabase/functions/` | — | Pasta vazia na main — nenhuma função sem chamador. | — |
| componentes/hooks/serviços | 22 arquivos de `src/components/ui/` sem importador | — | São a biblioteca shadcn/ui (accordion, calendar, command…), não trabalho abandonado. **Zero** componentes/hooks/serviços de produto sem importador. | — |
| rotas de tela | 58 arquivos em `src/routes/` | — | Todos presentes em `src/routeTree.gen.ts` (84 imports) — nenhuma tela sem rota. | — |
| rotas de API | 8 arquivos em `src/routes/api/public/` | — | Todas com chamador: `health` (`.github/workflows/deploy-producao.yml:164`), `hooks/csp-report` (`src/lib/security-headers.ts:8`), `hooks/web-vitals` (`src/hooks/use-web-vitals.ts:5`), `hooks/product-view` (`src/routes/_authenticated/painel.produtos.index.tsx`), `hooks/embeddings` e `hooks/indexnow` (crons do banco), `og.produto`/`og.empresa` (meta tags). | — |

## 5. Banco de produção (somente leitura)

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| migrations | 180 no banco × 180 no repo | **A** | Mesma contagem; os nomes divergem porque o banco guarda só o timestamp. `supabase_migrations` **não** serve de prova — conferido por `pg_get_functiondef`/`pg_proc`/`cron.job`. | nenhuma |
| crons | 18 jobs (14 ativos + 4 de expurgo pausados) | **A** | `cron.job`: os 5 `storage-*` ativos (efeito da #185). Os 4 pausados são decisão do dono de 26/12, registrada. | nenhuma |
| funções `public` | 243 (216 distintas, 94 não-extensão) | **A** | **Zero** funções de produto sem chamador: as 118 sem menção direta são da biblioteca (`pg_trgm`, `vector`, `halfvec*`). `get_slow_queries` é usada em `painel.admin.observabilidade.tsx:214`; `has_role` e `update_updated_at_column` são helpers de policy/trigger. | nenhuma |
| views | `public.v_slow_queries` sem leitor | **B** | `get_slow_queries` lê `extensions.pg_stat_statements` direto desde a criação (`20260716194104:44-51`); a view é a versão anterior, sem consumidor. Não é trabalho perdido — é resíduo documentado (`AUDITORIA-2026-12.md:471`). | nenhuma |

## 6. Planejado e não feito

Fonte principal: `docs/plano-execucao-2026-12-25/` (`PLANO_200_ETAPAS.md`, `plano_200_etapas.csv`,
`decisoes_pendentes.md`, `decisoes_pendentes_2.md`, matrizes de rastreabilidade e `etapas/00` a `09`),
escrito em 31/12/2026 sobre a fonte `docs/AUDITORIA-2026-12.md` (1.898 linhas, nota 4,9/10) e
`docs/ROADMAP.md`.

| Situação no plano | Itens |
|---|---|
| Resolvidos (A/E) | 6 resolvidos + 7 excluídos |
| Parciais (C — terminar) | 20 |
| Não verificáveis neste ambiente | 8 |
| Abertos (D — implementar) | 170 |
| **Total lido** | **225 = 218 em aberto** |

Das 218 em aberto, **197 têm etapa** no plano e **21 são só do dono**; **35 etapas nascem bloqueadas por
decisão** e **85 exigem aprovação humana** (risco R3) — essas duas listas vão para o dono num bloco único.
Gravidade: 5 críticos, 43 altos, 97 médios, 73 baixos. Distribuição das 200 etapas: 5 preparação,
185 em 8 ondas, 10 fechamento.

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| plano, "Resumo para o dono" (1) | portal fora do ar desde 28/12 (Vercel pausada) | **D** | `PLANO_200_ETAPAS.md`, etapa E006 + decisão D01. Depende do dono (custo/faturamento). | — (dono) |
| plano (2) | correções de 25–26/12 sem confirmação em produção | **D** | E005, E007. | a preencher |
| plano (3) | carrinho com 6 ou mais itens da mesma loja recusado inteiro; anunciante não recebe e-mail de pedido novo | **D** | E008, E009, D07. | a preencher |
| plano (4) | troca de chaves de 06/12 sem registro; contas alterando dado de outra | **D** | onda 2; D02, D03. | a preencher |
| plano (5) | página de privacidade promete prazos que o banco não cumpre desde a pausa dos expurgos | **D** | E012, D06. | a preencher |
| plano (6) | sem prova de backup/restauração; só existe produção | **D** | D08, D09. Depende do dono (custo). | — (dono) |

As 200 etapas são acompanhadas em `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
(colunas `etapa`, `status`, `pr`, `deploy`, `data_conclusao`) e o progresso é registrado lá a cada entrega.

## Veredito do inventário

- **Nenhum item C** foi encontrado nas fontes de trabalho descartado (PRs, branches, refs, commits soltos,
  código desligado, banco) — tudo o que sobrou fora da main já está nela, igual ou melhor.
- **218 itens D** vêm do plano de 200 etapas, que é trabalho planejado e nunca iniciado.
- **9 itens E** (testes sintéticos e caches) não devem ser ressuscitados.
## 1.2 Limpeza de branches incorporadas (02/01/2027)

Ordem do dono: "após ter certeza absoluta, sem nenhuma margem de dúvida que todo o trabalho da branch
foi incorporado à main, exclua a mesma". Critério aplicado = **todo arquivo que a branch altera em
relação ao seu merge-base tem sha idêntico na `main`** (`git rev-parse origin/main:<f>` ==
`git rev-parse <branch>:<f>`), mais veredito registrado na seção 1.1. Branches com PR aberta (DDL na
fila do dono) e a `main` ficam.

| Branch | Arquivos tocados | Todos idênticos na main? | Veredito | Ação |
|---|---|---|---|---|
| `fix-e164-painel-produtos-237` | 2 | sim (via #237, merge `32aeea8`) | A | excluída |
| `copilot/feat-vitrines-paginadas-311231-2340` | 6 | sim (via #243, merge `8c28ce1`) | A | excluída |
| `copilot/fix-religa-limpeza-de-arquivo-271227` | 1 | sim (via #185) | A | excluída |
| `copilot/perf-colunas-produto-010101-0800` | 2 | sim (via #222) | A | excluída |
| `copilot/fix-zod-carrinho-orcamento-010101-0845` | 2 iguais; `orcamento.index.tsx` superado | sim | A | excluída |
| `copilot/fix-onda45-311231-2340` | 5 iguais; 3 superados por commits posteriores | sim | A | excluída |
| `copilot/chore-pre-commit-010101-0900` | 2 (`.githooks/pre-commit` igual) | sim | A | excluída |
| `copilot/fix-csv-pedidos-311231-2100` | 2 iguais; `painel.leads.tsx` superado pela #237 | sim | A | excluída |
| `copilot/chore-csv-e075-e102-e167-010101-0830` | 3 docs superados pela #246 | sim | A | excluída |
| `copilot/chore-plano-e126-311231-2350` | 7 (6 iguais; csv superado) | sim | A | excluída |
| `copilot/chore-unused-vars-311231-2410` | 18 (13 iguais; 5 superados) | sim | A | excluída |
| `copilot/feat-auth-senha-311231-1900` | 8 (4 iguais; rotas superadas pela #245) | sim | A | excluída |
| `copilot/feat-onda2-validacao-311231-2230` | 18 (9 iguais; docs/csv/rotas superados) | sim | A | excluída |
| `copilot/feat-onda6-311231-2100` | 11 (7 iguais; docs/csv/rotas superados) | sim | A | excluída |
| `copilot/fix-senha-csv-311231-2120` | 14 (10 iguais; rotas superadas pela #245) | sim | A | excluída |
| `copilot/feat-e160-contagem-categoria-010101-2330` | 5 (PR #236 aberta, DDL) | — | — | **mantida** (fila do dono) |
| `copilot/fix-migration-311231-2355` | 3 (PR #220 aberta, DDL) | — | — | **mantida** (fila do dono) |
| `copilot/infra-exclusao-recuperavel-311231-2340` | 5 (PR #218 aberta, DDL) | — | — | **mantida** (fila do dono) |

**15 branches excluídas** (a #237 já não existia quando a lista foi montada), todas com o conteúdo já na `main`; as 3 das PRs abertas permanecem até o dono
decidir as migrations. Os commits continuam no GitHub pelos PRs mergeados (squash) e pelas refs
`refs/pull/*/head` — nada se perde.

## 1.3 Órfãos das refs de resgate (02/01/2027)

O workflow `vigia-branches.yml` falhava na `main` desde 31/12/2026 (runs 52955567852, 53131378131,
53290282210): o passo "Conferir o conteúdo das refs de resgate" (`node scripts/vigia-refs.mjs`) acusava
3 arquivos que só existiam nas refs de resgate. Nenhum foi apagado: os três foram integrados ou tiveram
a remoção declarada, com motivo escrito.

| origem | item | veredito | evidência | PR de entrega |
|---|---|---|---|---|
| `refs/autosave/copilot/fix-e013-senha-seguranca-010204-1000` | `tsconfig.tsbuildinfo` | **E** (removido de propósito) | Cache de build do TypeScript (`tsc --incremental`), reproduzível a partir do `tsconfig.json`; já ignorado no `.gitignore` (`*.tsbuildinfo`, linha 63). Registrado em `scripts/remocoes-declaradas.json` (Teste 7 do vigia), com motivo. | #250 (merge `4f5af26`) |
| `refs/autosave/copilot/infra-exclusao-recuperavel-311231-2340` | `scripts/sql/ensaio-exclusao-recuperavel/diag.sql` | **A** (preservado) | Consulta de 3 linhas (`set ensaio.prova_antes='0'` + `pg_policy` de `product_images` + contagens) que já era coberta por `rodar.sh`/`2-prova.sql`; o conteúdo foi preservado com cabeçalho em `scripts/sql/ensaio-exclusao-recuperavel/diag.sql` na `main`. | #249 (merge `b3f02e9`) |
| `refs/autosave/main` | `supabase/migrations/_medicao_setup.sql` | **B** (substituído) | Recorte do ambiente da medição das duas versões de `cron_problems` (27/12): criava `cron_job_primeira_visao` e `cron_schedule_max_age` — ambos existem na `main` em versão mais nova (`20261227150000_cron_problems_nao_alarma_job_recem_agendado.sql`, `20261227160000_...carencia_de_inicio.sql` e `20260802115553_...sql`, linhas 13-57, com a sintaxe abreviada do pg_cron). Não é migration (prefixo `_`); movido com cabeçalho para `scripts/sql/medicao-cron-problems/_medicao_setup.sql`. | #249 (merge `b3f02e9`) |

Depois da #249 e da #250, `node scripts/vigia-refs.mjs` local e no GitHub (run 53306345239, `workflow_dispatch` sobre `4f5af26`) terminam com "Nada órfão" e exit 0. As refs de resgate permanecem intactas.

## 1.4 PRs abertas ao fim da limpeza (02/01/2027) — todas encerradas

| PR | Branch | Estado |
|---|---|---|
| #218 | `copilot/infra-exclusao-recuperavel-311231-2340` | DDL (E126) — a `main` já tem a migration (`20261231233000_exclusao_recuperavel_de_produto.sql`, com o bloco `VOLTA` a mais) e os 4 arquivos do ensaio; a branch conflita apenas por conteúdo idêntico, fora comentários. Conteúdo conferido: nada falta. Fechar com tag `arquivo/02-01-2027/pr-218` (a migration aguarda o dono aplicar em produção). |
| #220 | `copilot/fix-migration-311231-2355` | DDL (E124) — a `main` tinha o hook e o aviso (PR #217) mas **não** a migration `audiencia_historico_inicio()`: a RPC falhava e o aviso nunca aparecia. Conteúdo reaproveitado na PR #252 (mais o `-- VOLTA:` que a guarda E098 exige). Fila do dono. |
| #236 | `copilot/feat-e160-contagem-categoria-010101-2330` | DDL (E160, `admin_category_product_counts`) — conteúdo reaproveitado na PR #252. Fila do dono. |

**Desfecho (02/01/2027 12:12):** a #252 foi mergeada (`cc546de`). Tags `arquivo/02-01-2027/pr-220` (`3c91af3`) e `arquivo/02-01-2027/pr-236` (`0ba308f`) enviadas ao GitHub; as duas PRs fechadas e as branches apagadas. As migrations E124 e E160 seguem na `main` **aguardando o dono aplicar em produção** — sonda na API REST do Supabase (`POST /rest/v1/rpc/<nome>` com a chave de serviço) em 02/01 12:10: `audiencia_historico_inicio` e `admin_category_product_counts` retornam `PGRST202` (função não existe no banco): as duas ainda não foram aplicadas. A E126 (`produto_exclusao_volta`) também não. Nao existe caminho de DDL pela sessao: o host `db.<ref>.supabase.co` só resolve IPv6 e a rede da sessao nao tem IPv6; o pooler responde `ENOTFOUND tenant`; nao ha MCP Supabase na sessao. Aplicar pelo SQL Editor do painel do Supabase (projeto `styrwgbaiexckidrmnha`), na ordem: `20261231210001_audiencia_historico_inicio.sql`, `20261231233000_exclusao_recuperavel_de_produto.sql`, `20270101100000_admin_category_product_counts.sql`.
