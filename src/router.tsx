import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { RouteErrorBoundary, RouteNotFoundBoundary } from "./components/route-error";
import { captureSsrError } from "./lib/error-capture";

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
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Sem estes defaults, rota sem boundary próprio usa o do TanStack, que
    // expõe a mensagem da exceção ao visitante em vez da nossa página pt-BR.
    defaultErrorComponent: RouteErrorBoundary,
    defaultNotFoundComponent: RouteNotFoundBoundary,
  });

  return router;
};
