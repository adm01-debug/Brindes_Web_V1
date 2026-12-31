## 5. PRs abertos aguardando CI/revisão

> **Atualização de 14/12/2026.** A #103 (ícone da categoria na vitrine), a #104
> (seed do ícone das 10 categorias), a #108 (ícone do termo de faceta no hub, na
> vitrine e na tela de admin, `painel.admin.facetas.tsx`), a **#109** (ícone dos 12
> termos do eixo `tipo`) e a **#105** (bucket `kit-assets` + capa do kit) estão
> mescladas. A #109 e a #105 foram **aplicadas em produção em 14/12** (as
> migrations rodaram com `ON_ERROR_STOP=1` e estão registradas em
> `supabase_migrations.schema_migrations`), e o resultado foi conferido **no
> banco**: os 12 termos de `tipo` têm ícone e nenhum ficou `NULL`; o bucket
> `kit-assets` existe privado com limite de 5 MB e cinco MIMEs;
> `storage_object_is_public` ganhou o caso do kit. Conferido **também no HTML**,
> depois que a Vercel voltou (~11:35Z): `/tipos-de-brinde` mostra os 12 ícones
> próprios (`Coffee`, `Shirt`, `PenTool`, `GlassWater`, `Backpack`,
> `NotebookPen`, `KeyRound`, `BatteryCharging`, `Utensils`, `Umbrella`, `Crown`,
> `Leaf`) e **zero** `Sparkles`. Em `/kits` as capas passaram a aparecer no mesmo
> dia: os quatro kits estavam com `cover_url` nulo e caíam no placeholder. A capa
> passou a ser um **mosaico 1280×720 das imagens dos produtos que compõem o kit**
> (2×2, 2×1 + 1 para o kit de três itens) — dado real de `kit_items` +
> `product_images`, não desenho genérico — gravado em
> `kit-assets/promo-brindes/<slug>.png`, e `kits.cover_url` foi preenchido.
> Conferido **no HTML**: `/kits` lista as quatro capas, **zero** placeholder, e
> cada `/kit/<slug>` traz a sua; `/i/kit-assets/promo-brindes/<slug>.png` serve os
> bytes exatos do arquivo publicado (51.206 / 49.971 / 50.722 / 41.511), via
> redirect assinado — bucket privado resolvido pelo proxy, não mais 404/403.
> **Foto real continua pendente**: não existe foto no sistema — as 12 imagens de
> produto são ilustrações de 09/12, então o mosaico herda essa ilustração. Trocar
> por foto quando o fornecedor tiver. Os arquivos estão em `~/projetos/_tmp/copilot`
> (`kit-<slug>-v2.png`; a primeira versão geométrica ficou como `-v1`).
> Reversível com `UPDATE kits SET cover_url = NULL`.

**Nenhum PR aberto em 13/12/2026** — as #96, #98, #99 e #100 fecharam no
mesmo dia (seções 10 a 12). A **#76** (workflows, regra 8) foi
autorizada pelo dono e mesclada em 12/12/2026 — ela não corrige defeito de
produto: faz o alarme de deploy parar de acusar congelamento falso quando o
`VERCEL_TOKEN` expira, perguntando ao GitHub (`deployments`) em vez do token.
As #77, #78, #79, #80 e #81 (documentação e tipos) também fecharam.
A #66 foi autorizada e mesclada em 11/12/2026; #52, #56, #62, #64 e #65 também
fecharam; #57 foi substituída pela #58 (mesmo conteúdo, mesclada).

| PR                                                           | O que resolve                                                                                                                                                                                                 | Estado |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| [#52](https://github.com/adm01-debug/Brindes_Web_V1/pull/52) | Bug de perda de dado no carrinho (`customer_notes` vs `notes`, acima); 6 itens de a11y/dedupe que sobraram depois de reconciliar contra os 51 PRs já mesclados | MESCLADA |
| [#56](https://github.com/adm01-debug/Brindes_Web_V1/pull/56) | Banco criado só com migrations quebrava `/kits` e o chat | MESCLADA |
| [#62](https://github.com/adm01-debug/Brindes_Web_V1/pull/62) | Revoga escrita anônima nas tabelas de `public` — **MESCLADA em 10/12 e aplicada em produção** | MESCLADA |
| [#64](https://github.com/adm01-debug/Brindes_Web_V1/pull/64) | Guard de fonte única das credenciais do Supabase (teste resgatado de outra branch) | MESCLADA |
| [#65](https://github.com/adm01-debug/Brindes_Web_V1/pull/65) | `alt_text` da foto voltava a chegar na galeria da página de produto | MESCLADA |
| [#68](https://github.com/adm01-debug/Brindes_Web_V1/pull/68) | Banco descartável do CI em porta própria do runner (colisão com a 54322 local) | MESCLADA |
| [#69](https://github.com/adm01-debug/Brindes_Web_V1/pull/69) | `icon-512.png` era JPEG com extensão `.png`; agora PNG real + `icon-192.png` | MESCLADA |
| [#70](https://github.com/adm01-debug/Brindes_Web_V1/pull/70) | `og:image` de produto/empresa saía em SVG, que crawler social recusa | MESCLADA |
| [#66](https://github.com/adm01-debug/Brindes_Web_V1/pull/66) | Derruba 4 índices redundantes (DDL) | **MESCLADA em 11/12/2026** |
| [#73](https://github.com/adm01-debug/Brindes_Web_V1/pull/73) | Agenda o reindex diário de embeddings (`cron_reindex_embeddings`, `pg_cron`+`pg_net`) | MESCLADA |
| [#75](https://github.com/adm01-debug/Brindes_Web_V1/pull/75) | `BANCO-DE-DADOS.md` passa a bater com o banco: 137 migrations, 93 policies, 15 jobs de cron nomeados, 14 RPCs admin documentadas | MESCLADA |
| [#76](https://github.com/adm01-debug/Brindes_Web_V1/pull/76) | Alarme de deploy deixa de acusar congelamento falso quando o `VERCEL_TOKEN` expira | **MESCLADA em 12/12/2026** |
| [#77](https://github.com/adm01-debug/Brindes_Web_V1/pull/77) | `README`/`OPERACAO`/`ARQUITETURA` passam a bater com o código: 508 testes em 38 arquivos, 11 hooks, CSP com nonce | MESCLADA |
| [#78](https://github.com/adm01-debug/Brindes_Web_V1/pull/78) | `ROADMAP` deixa de mandar autorizar a #66 (já aplicada) e volta a listar o que de fato espera o dono | MESCLADA |
| [#79](https://github.com/adm01-debug/Brindes_Web_V1/pull/79) | `BANCO-DE-DADOS` registra que o Management API funciona; o item 0.7 era token de outro projeto | MESCLADA |
| [#80](https://github.com/adm01-debug/Brindes_Web_V1/pull/80) | `types.ts` deixa de declarar `get_admin_metrics_range`/`metrics_daily_snapshot` (RPCs apagadas) + guarda a classe de bug | MESCLADA |
| [#81](https://github.com/adm01-debug/Brindes_Web_V1/pull/81) | `SEGURANCA` derruba duas travas que não existem mais (merge de PR não é exclusivo do dono; o stash já não existe) | MESCLADA |

> **#66 — autorizada e aplicada em 11/12/2026.** Mesclada e a migration
> `20261211200000_dropa_indices_redundantes.sql` aplicada em produção:
> `idx_companies_owner`, `categories_slug_lower_uniq`,
> `idx_product_price_tiers_product_qty` e `idx_product_facets_term_product`
> não existem mais em `pg_indexes`; os quatro que preservam a unicidade/
> cobertura (`companies_owner_id_key`, `uq_categories_slug_lower`,
> `uq_product_price_tiers_product_min`, `idx_product_facets_term`) seguem lá.
> 137 migrations do repo = 137 registradas em `schema_migrations`.
