# Arquitetura

## Stack

| Camada             | Escolha                                                                       |
| ------------------ | ----------------------------------------------------------------------------- |
| Framework          | TanStack Start (SSR) sobre Vite 8                                             |
| Roteamento         | TanStack Router, **baseado em arquivos** (`src/routes`)                       |
| UI                 | React 19 + Tailwind v4 + shadcn/ui (`src/components/ui`)                      |
| Dados              | Supabase (PostgreSQL + Auth + Storage + Realtime) via `@supabase/supabase-js` |
| Estado de servidor | TanStack Query                                                                |
| Validação          | Zod (`src/lib/schemas.ts`)                                                    |
| Testes             | Vitest                                                                        |
| Hospedagem         | Vercel (`brindes-web-v1.vercel.app`)                                          |

O projeto é conectado ao **Lovable**: commits na branch conectada sincronizam
com o editor. Por isso não se reescreve histórico já publicado (ver `AGENTS.md`).

## Roteamento

Arquivo = rota. As convenções estão em `src/routes/README.md` e valem como lei:

- `index.tsx` → `/`
- `produto.$id.tsx` → `/produto/:id` (cifrão simples, sem chaves)
- `i.$.ts` → `/i/*` (splat, lido via `_splat`)
- `__root.tsx` → o shell de toda página
- `orcamento.tsx` + `orcamento.index.tsx` → rota de **layout** + página exata

`src/routeTree.gen.ts` é **gerado**. Nunca editar à mão.

> Armadilha já paga: uma rota que é pai de outra (`/orcamento` e
> `/orcamento/enviado`) precisa renderizar `<Outlet />`, senão o filho
> simplesmente não aparece — a URL muda, o título muda, e o corpo continua o do
> pai. Foi o que acontecia com a confirmação de orçamento.

## Renderização e dados

O padrão do projeto é **SSR com dados**: a rota declara um `loader` que
pré-carrega as consultas no servidor com `ensureQueryData`, e o componente
consome com `useQuery`/`useSuspenseQuery` lendo do cache já hidratado.

```
loader (servidor) → ensureQueryData(queryOptions) → HTML já com conteúdo
                                                 ↘ cache hidratado no cliente
```

Isso existe por um motivo de negócio: **crawler que não executa JavaScript
precisa ver o catálogo**. `useQuery` sem loader NÃO suspende no SSR — o HTML sai
vazio. Sempre que uma listagem pública for adicionada, ela precisa de loader.

## Imagens: o proxy `/i/`

Os buckets são **privados**. Servir imagem com `createSignedUrl` no cliente
custaria um round-trip após a hidratação e deixaria o HTML sem `<img>`.

A rota `src/routes/i.$.ts` resolve isso: `/i/<bucket>/<caminho>?w=400` assina a
URL **no servidor** e redireciona. Assim o HTML já sai com `src="/i/..."`, o
navegador começa o download no parser, e a borda pode cachear o redirect.

Travas da rota, que são parte do contrato (`src/lib/media-route.test.ts`):

- allow-list de buckets (`product-images`, `company-assets`, `kit-assets`);
- allow-list de larguras, para não virar gerador infinito de variantes;
- validação do object key por segmento (`src/lib/media-path.ts`).

## Erro, status HTTP e resiliência

Três camadas, nesta ordem:

1. **Boundary de rota** (`src/components/route-error.tsx`) — registrado como
   `defaultErrorComponent`/`defaultNotFoundComponent` em `src/router.tsx`, ent?o
   vale para toda rota que n?o registra um `errorComponent` pr?prio ? sete rotas
   t?m o seu (`fornecedores.$slug`, `categoria.$slug`, `ideias.$slug`, `ofertas`,
   `categorias`, `inusitados`, `blog.$slug`). Mostra a p?gina pt-BR da marca.
2. **Classificação de status** (`src/lib/error-page.ts`) — distingue defeito
   nosso (**500**) de dependência fora do ar (**503 + `Retry-After`**),
   percorrendo a cadeia de `cause` (o `fetch` do Node embrulha o erro de rede:
   o topo é `TypeError: fetch failed` e o motivo real fica no `cause`).
3. **Normalização na borda** (`src/server.ts`) — promove 500 → 503 quando a
   causa registrada foi queda de dependência, preservando o HTML renderizado.

Por que 503 e não 500: numa queda longa, 500 faz o buscador tratar o conteúdo
como quebrado; 503 significa "volte depois". E por que não 200 com página
vazia: era o comportamento antigo, e dizia ao Google que o catálogo tinha sido
removido.

A captura do erro mora no `onError` do **QueryCache** (`src/router.tsx`), e não
no boundary — boundary só vê o erro da rota que ele cobre, e as rotas com
`errorComponent` próprio escapariam.

## Segurança no front

- **CSP** com nonce (`src/lib/csp-nonce.ts`, `src/lib/security-headers.ts`). A
  política **aplicada** já é a de nonce: `script-src 'self' 'strict-dynamic'
  'nonce-…'`, sem `'unsafe-inline'`. O `'unsafe-inline'` que resta é só de
  estilo (`style-src`/`style-src-elem`), porque o `sonner` injeta CSS sem nonce
  e não expõe prop para isso. Não existe mais header `Report-Only`: ele servia
  para ensaiar a política de nonce, que agora é a que vale.
- **Redirecionamento interno** — `?next=` passa por
  `src/lib/safe-redirect.ts`. `startsWith("/")` não basta: `//host` é URL
  protocol-relative e sai do site.
- **URL externa de usuário** — `src/lib/safe-url.ts`. O `.url()` do Zod aceita
  `javascript:`, `data:`, `vbscript:` e `file:`; para campo que vai a um `href`,
  isso é XSS armazenado.
- **IP para rate limit** — `src/lib/client-ip.ts`. O primeiro elemento do
  `X-Forwarded-For` é escrito pelo cliente; usa-se o último, ou
  `cf-connecting-ip`.

## SEO

- Canonical e meta por rota, no `head()` de cada uma.
- JSON-LD de `Organization`/`WebSite` no root; `Product` e `BreadcrumbList` nas
  páginas de produto.
- 7 sitemaps, com índice em `/sitemap.xml`; vitrine sem produto fica fora
  (thin content).
- `og:image` gerado em `/api/public/og/...` — e o `robots.txt` precisa de um
  `Allow:` específico para esse caminho, porque `/api/` é bloqueado.
- Páginas de erro e de pré-visualização levam `noindex`.
