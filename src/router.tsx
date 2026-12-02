import { QueryCache, QueryClient, dehydrate, hydrate } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { RouteErrorBoundary, RouteNotFoundBoundary } from "./components/route-error";
import { captureSsrError } from "./lib/error-capture";
import { ensureCspNonce } from "./lib/csp-nonce";
// `jitless` do zod é configurado em src/lib/zod.ts, antes de qualquer schema.
import "./lib/zod";

export const getRouter = () => {
  const queryClient = new QueryClient({
    /**
     * Registra toda falha de query para o `server.ts` poder classificar a
     * resposta (503 para dependência fora do ar, 500 para defeito nosso).
     *
     * Fica aqui, e não no error boundary, porque boundary só vê o erro da rota
     * que ele cobre: as rotas com `errorComponent` próprio (categorias,
     * categoria/$slug, ofertas, inusitados, blog/$slug, ideias/$slug,
     * fornecedores/$slug) não passavam pelo boundary compartilhado e
     * continuavam respondendo 500 numa queda de banco, enquanto as outras já
     * respondiam 503. No QueryCache a captura é única e vale para todas.
     */
    queryCache: new QueryCache({
      onError: (error) => captureSsrError(error),
    }),
  });

  const router = createRouter({
    routeTree,
    /**
     * Nonce repassado ao framework: com ele, `<Scripts />` e `<HeadContent />`
     * assinam os scripts de bootstrap do TanStack (que mudam a cada request e
     * por isso não podem ser cobertos por hash). Sem isso, qualquer política
     * `script-src` com nonce bloqueia a hidratação — era o que travava a
     * migração do CSP.
     */
    ssr: { nonce: ensureCspNonce() },
    context: { queryClient },
    scrollRestoration: true,
    // Prefetch no hover/foco. `defaultPreloadStaleTime: 0` estava configurado
    // SEM `defaultPreload`, então o prefetch nunca ligou — e, se ligasse,
    // staleTime 0 remarcaria a rota como obsoleta a cada hover, refazendo a
    // consulta. Ficamos com o default do router (30 s) e um atraso para que
    // passar o mouse de raspão não dispare nada.
    defaultPreload: "intent",
    defaultPreloadDelay: 100,
    // Sem estes defaults, rota sem boundary próprio usa o do TanStack, que
    // expõe a mensagem da exceção ao visitante em vez da nossa página pt-BR.
    defaultErrorComponent: RouteErrorBoundary,
    defaultNotFoundComponent: RouteNotFoundBoundary,
    /**
     * Leva o cache de query do servidor para o cliente.
     *
     * Sem isso, tudo que um `loader` busca com `ensureQueryData` morre no
     * servidor: o HTML sai correto, mas na hidratação o cliente encontra o
     * cache VAZIO, renderiza o estado pendente em cima do HTML pronto e o
     * React acusa divergência — era o que acontecia em `/kits` e `/empresas`,
     * que leem a query por `useQuery` em vez de `useLoaderData`. O efeito
     * visível era esqueleto piscando e uma segunda consulta ao Supabase a cada
     * visita.
     *
     * A integração oficial (`@tanstack/react-router-ssr-query`) faria isto,
     * mas adicionar dependência exigiria regenerar o lockfile, o que não é
     * possível neste ambiente. `dehydrate`/`hydrate` do próprio React Query
     * resolvem com as mesmas garantias e zero dependência nova.
     */
    // Vai como string JSON porque o tipo do router exige payload provadamente
    // serializável, e `DehydratedState` declara `queryKey: readonly unknown[]`
    // — o que o verificador recusa. Mutação não atravessa (não faz sentido no
    // SSR) e o custo da dupla codificação é desprezível.
    dehydrate: () => ({
      queryState: JSON.stringify(dehydrate(queryClient, { shouldDehydrateMutation: () => false })),
    }),
    hydrate: (dehydrated: { queryState: string }) => {
      try {
        hydrate(queryClient, JSON.parse(dehydrated.queryState));
      } catch {
        // Cache corrompido não pode derrubar a página: o cliente refaz as
        // consultas, que é o comportamento de antes desta correção.
      }
    },
  });

  return router;
};
