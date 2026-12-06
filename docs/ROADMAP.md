# Roadmap

Ordem de prioridade justificada. O que está em `AUDITORIA-2026-12.md` como
CORRIGIDO não aparece aqui.

## 0. Depende de uma ação do dono

| #   | Ação | Estado |
| --- | --- | --- |
| 0.1 | ~~**Merge do PR #4**~~ | **FEITO** — mergeado em 04/12; `main` serve o código corrigido |
| 0.2 | **Rotacionar `service_role` key e senha do banco** | **PENDENTE — prioridade**. A `migrate-helper` que expunha a `service_role` foi **removida de produção** em 06/12 (404 confirmado), mas a chave em si nunca foi trocada. Ver [`SEGURANCA.md`](./SEGURANCA.md) |
| 0.3 | **Moderar os 12 produtos e subir as fotos** | **PENDENTE**. Banco auditado em 06/12: 12 produtos, **todos `pending`** e **todos sem imagem**. A tela existe e funciona: `/painel/admin/produtos` |
| 0.4 | ~~**Excluir branches já incorporadas**~~ | **FEITO** em 06/12. Antes de excluir, cada branch foi comparada por árvore Git (`rev-parse <ref>^{tree}`) contra a `main`: as 5 tinham árvore **byte a byte idêntica** a um commit da `main`. Tags `arquivo/20261206/*` enviadas ao GitHub. Sobraram só `main` e a PR #5 |

## 1. Alto valor, risco baixo

> Esta seção foi executada em 02/12/2026. Fica registrada com o resultado,
> porque o raciocínio de cada decisão vale para quem vier depois.

### 1.1 `alt_text` das imagens de produto — AJUSTADO O DIAGNÓSTICO

A auditoria classificou isso como impacto de acessibilidade e SEO. Ao abrir o
código, o quadro é menos grave do que parecia: o `ProductCard` já usa
`alt={product.name}`, a imagem principal da página do produto também, e os
botões de miniatura têm `aria-label` ("Ver imagem 2 de 5") — o `alt=""` da
imagem dentro do botão é o correto nesse caso, senão o leitor de tela anuncia
duas vezes. Os outros `alt=""` são banner e logo decorativos, onde vazio também
é o certo.

O que sobra: `product_images.alt_text` permitiria uma descrição POR FOTO
("caneca azul com gravação a laser") em vez do nome do produto repetido em
todas. É ganho real, mas incremental sobre uma base que já é aceitável —
diferente do que a auditoria sugeria. Fica aqui como melhoria, não como defeito.

### 1.2 Usar as agregações que já existem — FEITO

- `search_companies` ligada em `/empresas`. A RPC existia com grants e nunca era
  chamada. Antes de trocar, faltava nela `plan`/`featured_until`: sem isso a
  troca perderia o selo e, pior, a ordenação que coloca os planos PAGOS na
  frente. A RPC foi estendida com as duas colunas e um modo de ordenação `plan`
  que reproduz a ordem comercial; `/empresas` ganhou paginação de verdade (antes
  carregava TODAS as empresas aprovadas a cada visita), contagem de produtos por
  empresa e busca tolerante a erro de digitação (`similarity`, pg_trgm).
- Série do dashboard admin movida para a nova RPC `get_admin_daily_series`.
  **`metrics_daily` / `get_admin_metrics_range` NÃO servem para isso**, e vale
  registrar por quê: o snapshot guarda de produtos apenas o total cumulativo
  (produtos/dia sairia de subtração entre dias, que quebra em qualquer dia sem
  snapshot), e os KPIs de moderação não podem vir de snapshot diário — um admin
  que vê "0 pendentes" de ontem deixa de moderar.
- O lugar legítimo de `metrics_daily` é outro: `leads_purge_job` e
  `product-views-daily-purge` apagam dado antigo das tabelas cruas, então para
  janelas LONGAS o snapshot é a única fonte. Para 30 dias, agregar o dado cru é
  mais exato.
- Série do dashboard do vendedor movida para `get_company_daily_series`, que
  também corrigiu números truncados em 5.000/2.000 pelos `.limit()`.

### 1.3 Agendar o IndexNow — FEITO

Nenhuma das 113 migrations criava o `cron.schedule`, apesar do comentário
"chamado por pg_cron". Nova função `cron_ping_indexnow()` com `pg_net` e job
`indexnow-daily` às 04:20. Testado de ponta a ponta: o disparo devolveu
`200 {"ok":true,...}`, lido de `net._http_response`.

Esse teste revelou ainda duas ocorrências novas do bug de erro descartado
(`res.data ?? []`, forma que a varredura anterior não pegava): o indexnow
respondia "nenhuma alteração na janela" quando a consulta falhava, e o
`sitemap-vitrines` servia sitemap PARCIAL com HTTP 200 — que o buscador lê como
"essas URLs não existem mais".

### 1.4 `src/lib/sanitize.ts` — REMOVIDO

Zero call sites, e a sanitização real acontece na escrita, no banco (sete
triggers com `strip_dangerous_html`). Os dois sinks de
`dangerouslySetInnerHTML` do app são dado próprio. Módulo morto com nome de
segurança dá impressão falsa de proteção em uso. Ver `SEGURANCA.md`.

> Pendência menor: a dependência `isomorphic-dompurify` ficou em `package.json`
> sem uso. Removê-la exige regenerar `bun.lock`, o que não foi possível no
> ambiente desta sessão (o `bun install` não passa pelo proxy). Fica para a
> próxima atualização de dependências.

### 1.5 Fonte de verdade das facetas — FEITO

O eixo "tipo" tinha o mesmo `sort_order` do eixo "data", deixando a ordem dos
filtros indefinida. Corrigido no dado e, de forma permanente, nas consultas, com
`slug` como desempate. O mapa eixo→caminho existia em três lugares; o do sitemap
passou a derivar da fonte única, e um teste trava a divergência entre o código e
o `hub_path` semeado nas migrations.

## 2. Precisa de cuidado e acompanhamento

### 2.1 CSP sem `unsafe-inline` — FEITO

> **Auditado em 06/12/2026:** a política já é **enforçada**, não `Report-Only`
> (`src/lib/security-headers.ts:113`), com teste de regressão em
> `src/lib/csp-policy.test.ts:37`. Verificado em produção: o header
> `content-security-policy` sai com nonce e `strict-dynamic`, junto de HSTS,
> `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`.
> O texto abaixo fica como histórico do raciocínio.

A política com nonce + `strict-dynamic` já está montada, mas só em
`Report-Only`. O caminho: acompanhar os relatórios que chegam em
`/api/public/hooks/csp-report`, zerar as violações legítimas e só então trocar a
política aplicada. Trocar sem isso quebra a página em produção.

> Dependência: o fallback do `csp-report` com chave publicável nunca grava,
> porque `security_events` não tem policy de INSERT para `anon`. Hoje a gravação
> depende da `service_role`. Convém resolver isso antes, senão os relatórios se
> perdem justamente quando são necessários.

### 2.2 RLS do Storage por objeto — FEITO

> **Auditado em 06/12/2026:** `20261202150000_storage_rls_por_objeto.sql` está
> aplicada; `storage_object_is_public()` é a fonte da decisão e o proxy `/i/`
> passou a assinar só objeto público. Texto abaixo é histórico.

As policies de leitura são por bucket inteiro, então despublicar ou reprovar um
produto **não** revoga o acesso ao arquivo de imagem dele, e o proxy `/i/`
assina qualquer objeto do bucket para anônimo. Resolver exige amarrar a policy
de `storage.objects` ao status do produto/empresa (o caminho do arquivo já
começa com o `company_id`, o que ajuda).

### 2.3 SSR de `/buscar` — FEITO

> **Auditado em 06/12/2026:** `loaderDeps` + `loader` em `src/routes/buscar.tsx`,
> consulta extraída para `src/lib/search-queries.ts`. Verificado em produção:
> `/buscar?q=caneca` devolve 35.756 caracteres com **zero** "Buscando…" e os
> produtos já no HTML inicial. Texto abaixo é histórico.

A página é indexável (tem canonical, não tem `noindex`) e não é renderizada no
servidor: o HTML sai com "Buscando…". Ligar o loader exige extrair a consulta
para `queryOptions` parametrizado por 14 filtros + facetas, num arquivo de ~900
linhas. É a mudança com maior risco de regressão do roadmap — merece ser feita
sozinha, com QA manual.

## 3. Features que exigem decisão de produto

### 3.1 Busca semântica (pgvector) — BLOQUEADO (decisão de produto)

> **Auditado em 06/12/2026:** `product_embeddings` existe e está **vazia
> (0 linhas)** — nada gera embedding. `src/lib/vector-search.functions.ts`
> (`semanticSearchProducts`) **não é importado por rota alguma** e delega para a
> RPC textual. É feature pela metade de outro agente, preservada de propósito:
> remover seria perder trabalho; concluir exige provedor de embedding (custo por
> token) e decisão de ranqueamento. Não é código morto a apagar.

As duas últimas migrations do projeto criam a extensão `vector`, a tabela
`product_embeddings` (vector(1536)), índice HNSW, policy e a RPC
`match_products`. Nada disso é usado: **ninguém gera embedding e ninguém chama a
RPC**. E `src/lib/vector-search.functions.ts` (`semanticSearchProducts`) não é
importado por rota alguma — hoje ele delega para a RPC textual
`search_products`, não para a vetorial.

Para a feature existir de verdade falta decidir e implementar:

1. **quem gera o embedding** (edge function em INSERT/UPDATE de produto, ou job
   em lote) e **com qual provedor** — o que implica uma chave de API e custo por
   token;
2. **onde entra na busca** — substituir o ranqueamento textual, ou compor com
   ele ("híbrido");
3. **reprocessamento** quando o texto do produto muda.

Decisão de produto e de custo, não de código.

### 3.2 Campos sem uso — PARCIAL

> **Auditado em 06/12/2026:**
> - `leads.department` → **FEITO** na PR #6 (coletado no formulário de amostra e
>   exibido no painel).
> - `products.weight_grams` → **está em uso**: 12/12 produtos preenchidos. O item
>   do roadmap estava desatualizado.

`leads.department` (coletar no formulário de lead e mostrar no painel?) e
`products.weight_grams` (usar para frete/logística?). Hoje são colunas mortas:
ou ganham uso, ou saem do schema.

## 4. Dívida menor

- 14 avisos de `react-refresh/only-export-components` (só HMR em
  desenvolvimento; a maioria em vendor do shadcn/ui).
- ~~Aviso `Invalid param name "page.xml"`~~ — **FEITO**: a rota virou
  `sitemap-produtos.{$page}[.]xml.ts` e passou a validar `[1-9]\d*`, rejeitando
  `0.xml`/`007.xml`/`foo.xml` que antes degradavam para a 1ª fatia.
- Fallback de imagem OG de produto é código morto (a segunda consulta não traz o
  produto, então o `path` nunca é usado).
- ~~O teste de cobertura compara `robots.txt` por `startsWith`~~ — **FEITO**: o
  teste passou a avaliar curinga (`/*?*utm_`).
- Associar mensagem de erro ao campo nos demais formulários (lead, amostra,
  avaliação, pergunta) — o de produto já foi feito.
