# Roadmap

Ordem de prioridade justificada. O que está em `AUDITORIA-2026-12.md` como
CORRIGIDO não aparece aqui.

## 0. Depende de uma ação do dono

| #   | Ação                                               | Por quê                                                                                                                       |
| --- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | **Merge do PR #4**                                 | É o que leva todas as correções à produção. Hoje a `main` ainda serve o código com o prompt vazado e o ref antigo do Supabase |
| 0.2 | **Rotacionar `service_role` key e senha do banco** | O segredo esteve exposto num arquivo versionado. Ver [`SEGURANCA.md`](./SEGURANCA.md)                                         |
| 0.3 | **Moderar os 12 produtos e subir as fotos**        | O catálogo público está vazio. A fila de moderação agora abre                                                                 |
| 0.4 | **Excluir 3 branches já incorporadas**             | Conferidas byte a byte; a exclusão foi bloqueada pelo proxy da sessão. Comandos no PR                                         |

## 1. Alto valor, risco baixo

### 1.1 `alt_text` das imagens de produto

A coluna `product_images.alt_text` existe e não é escrita nem lida: hoje todo
`<img>` do catálogo vai com `alt=""`. Isso custa acessibilidade (leitor de tela
anuncia "imagem", sem mais) e busca por imagem. Falta um campo por foto no
formulário do produto e usar o valor no `ProductCard` e na página do produto.

### 1.2 Usar as agregações que já existem no banco

Três coisas são calculadas todo dia e ninguém lê:

- `mv_company_stats` + `get_company_stats(_slug)` — KPIs da empresa;
- `metrics_daily` + `get_admin_metrics_range(_from, _to)` — o dashboard admin
  refaz tudo no cliente com ~15 contagens por abertura;
- `search_companies(...)` — `/empresas` reimplementa uma versão sem paginação e
  sem contagem de produtos.

Trocar por elas reduz carga e corrige números: é o mesmo tipo de problema que o
total de visualizações truncado em 5.000, já corrigido.

### 1.3 Agendar o IndexNow

O endpoint `/api/public/hooks/indexnow` existe, tem a chave publicada em
`public/`, e **nenhuma migration o agenda** — a notificação de indexação nunca
rodou. Falta um `cron.schedule` chamando-o via `pg_net`, com o
`INDEXNOW_HOOK_SECRET` configurado (o endpoint já exige o segredo quando ele
existe).

### 1.4 Ligar `src/lib/sanitize.ts` ou removê-lo

O módulo está documentado como obrigatório antes de qualquer
`dangerouslySetInnerHTML` e não tem nenhum call site. Os dois sinks atuais são
seguros por outro motivo. Decidir: ligar onde fizer sentido (conteúdo de
terceiro) ou remover o módulo e a dependência `isomorphic-dompurify`. Módulo
morto com nome de segurança é convite a erro.

### 1.5 Dedup de fonte de verdade das facetas

`facet_axes.hub_path` existe no banco e o app usa a constante
`FACET_AXIS_HUB`. E os eixos `data` e `tipo` têm o mesmo `sort_order = 40`,
deixando a ordem dos filtros não determinística. Escolher uma fonte e corrigir
o seed.

## 2. Precisa de cuidado e acompanhamento

### 2.1 CSP sem `unsafe-inline`

A política com nonce + `strict-dynamic` já está montada, mas só em
`Report-Only`. O caminho: acompanhar os relatórios que chegam em
`/api/public/hooks/csp-report`, zerar as violações legítimas e só então trocar a
política aplicada. Trocar sem isso quebra a página em produção.

> Dependência: o fallback do `csp-report` com chave publicável nunca grava,
> porque `security_events` não tem policy de INSERT para `anon`. Hoje a gravação
> depende da `service_role`. Convém resolver isso antes, senão os relatórios se
> perdem justamente quando são necessários.

### 2.2 RLS do Storage por objeto

As policies de leitura são por bucket inteiro, então despublicar ou reprovar um
produto **não** revoga o acesso ao arquivo de imagem dele, e o proxy `/i/`
assina qualquer objeto do bucket para anônimo. Resolver exige amarrar a policy
de `storage.objects` ao status do produto/empresa (o caminho do arquivo já
começa com o `company_id`, o que ajuda).

### 2.3 SSR de `/buscar`

A página é indexável (tem canonical, não tem `noindex`) e não é renderizada no
servidor: o HTML sai com "Buscando…". Ligar o loader exige extrair a consulta
para `queryOptions` parametrizado por 14 filtros + facetas, num arquivo de ~900
linhas. É a mudança com maior risco de regressão do roadmap — merece ser feita
sozinha, com QA manual.

## 3. Features que exigem decisão de produto

### 3.1 Busca semântica (pgvector)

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

### 3.2 Campos sem uso

`leads.department` (coletar no formulário de lead e mostrar no painel?) e
`products.weight_grams` (usar para frete/logística?). Hoje são colunas mortas:
ou ganham uso, ou saem do schema.

## 4. Dívida menor

- 14 avisos de `react-refresh/only-export-components` (só HMR em
  desenvolvimento; a maioria em vendor do shadcn/ui).
- Aviso `Invalid param name "page.xml"` em `sitemap-produtos.$page[.]xml.ts`.
  A rota funciona; o nome do param não é idiomático. Trocar por rota splat
  resolveria sem mudar a URL.
- Fallback de imagem OG de produto é código morto (a segunda consulta não traz o
  produto, então o `path` nunca é usado).
- O teste de cobertura compara `robots.txt` por `startsWith`, então regra com
  curinga (`/*?*utm_`) nunca é avaliada.
- Associar mensagem de erro ao campo nos demais formulários (lead, amostra,
  avaliação, pergunta) — o de produto já foi feito.
