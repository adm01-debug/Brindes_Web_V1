## Sexta rodada — rotas de API, segredos e Vercel — 18/12/2026

Última fronteira: o que vive fora do Postgres.

**Rotas de API (8).** Todas têm consumidor confirmado. A única sem nenhuma
referência no frontend é `hooks/indexnow` — e ela é chamada de dentro do banco,
por `cron_ping_indexnow` (job 28). Verificado, não inferido.

**Os dois hooks funcionam de verdade em produção**, o que `net._http_response`
prova melhor que qualquer leitura de código:

| Hook | Último resultado | Resposta |
| --- | --- | --- |
| `/api/public/hooks/embeddings` | 17/12 04:40 | `200` · `{"indexed":0,"skipped":12,"total":12}` |
| `/api/public/hooks/indexnow` | 17/12 04:20 | `200` · `{"ok":true,"submitted":0,...}` |

O `skipped:12` de 12 é o esperado: o reindex é incremental e nenhum produto teve
o texto indexado alterado desde a última passada. Ou seja, a pendência que o §3.1
registrava está realmente fechada — não só agendada.

**Vercel: não consegui conferir.** `api.vercel.com` responde
`forbidden / "Trying to access resource under scope \"juca1\". You must
re-authenticate to this scope"`, com `saml: true`. É re-autenticação SAML do
escopo, não permissão desta sessão. Fica em aberto a conferência de que toda
variável que o código exige (`CRAWL_BASE_URL`, `EMBEDDINGS_HOOK_SECRET`,
`INDEXNOW_HOOK_SECRET`, `PRODUCT_VIEW_SALT`, `SUPABASE_SERVICE_ROLE_KEY`,
`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) está configurada lá. As
duas que dava para conferir pelo lado do banco estão certas: o `200` dos dois
hooks acima só acontece com o segredo correspondente no lugar.

### Vercel conferida pelo outro lado

A API da Vercel está fechada por SAML, mas quase toda variável deixa rastro
observável — ou no site servido, ou no banco. Conferido de fora:

| Variável | Prova | Veredito |
| --- | --- | --- |
| `SUPABASE_URL` + chave de serviço | `/api/public/health` → `200` `{"db":"ok"}` | configurada |
| `VITE_SUPABASE_URL` | `styrwgbaiexckidrmnha.supabase.co` no HTML servido | configurada |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` no HTML servido | configurada |
| `CRAWL_BASE_URL` | `sitemap.xml` emite URL absoluta do domínio | configurada |
| `EMBEDDINGS_HOOK_SECRET` | `net._http_response` → `200` | configurada |
| `INDEXNOW_HOOK_SECRET` | `net._http_response` → `200` | configurada |
| `PRODUCT_VIEW_SALT` | — | **indeterminada** |

As duas rotas de escrita respondem: `POST` com corpo inválido devolve `400`
`{"error":"invalid"}` em `hooks/product-view` e em `hooks/web-vitals`, o que
prova que estão implantadas e chegam na validação (sondagem sem efeito
colateral: nada é gravado).

**`PRODUCT_VIEW_SALT` é o único ponto cego, e é o que mais importa.** `hashIp`
cai num `FALLBACK_SALT` fixo quando a variável não existe, então o hook funciona
igual e nada quebra — é por isso que não dá para inferir de fora. Mas o
comentário da própria função diz o custo: sem salt secreto o hash é reversível
por força bruta, porque o espaço de IPv4 cabe numa tabela pré-computada. E
`product_views` é legível por admin **e por dono de empresa**. Vale conferir no
painel da Vercel se a variável está lá.

Investigado e descartado como falso alarme: as 3 linhas de `product_views` têm
`ip_hash` nulo, o que à primeira vista sugeria salt ausente. São anteriores a
12/12, quando o hook passou a mandar o hash; `product_views_dedupe` trata nulo
de propósito ("sem `ip_hash` não há como identificar o visitante: a linha
entra"). A última visualização é de 09/12, mas isso não prova nada sobre o hook
— são 12 produtos e tráfego baixo. Não dava para provar o caminho de escrita ao
vivo sem inventar uma visualização na contagem de produção, e não inventei.
