# ADR 0001 — SSR com dados via `loader` da rota

- **Estado:** aceito (é o que o código já faz)
- **Data do registro:** 2026-12-31

## Contexto

O portal é TanStack Start (SSR) sobre Vite. Páginas públicas precisam sair no
HTML já com o catálogo para crawlers e para o primeiro paint. `useQuery` sem
loader não suspende no SSR: o HTML sai vazio.

## Decisão

Toda listagem pública declara um `loader` que chama `ensureQueryData` com as
mesmas `queryOptions` que o componente consome. O servidor busca, hidrata o
cache do React Query e o HTML sai com o conteúdo.

## Consequências

- Página pública sem `loader` é regressão de SEO e de LCP.
- O `loader` é o lugar do dado; o componente só lê do cache.
- Rotas com `head({ loaderData })` precisam que o loader **retorne** os dados.

## Onde está no código

- `src/router.tsx` — configuração do roteador e do SSR.
- `docs/ARQUITETURA.md`, seção "SSR com dados".
- Rotas que seguem o padrão: `src/routes/brindes-por-data.$slug.tsx`.
