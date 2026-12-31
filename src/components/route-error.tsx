import { HeadContent, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";

import { reportLovableError } from "@/lib/lovable-error-reporting";
import { captureSsrError } from "@/lib/error-capture";

/**
 * Boundaries de rota compartilhados.
 *
 * Moram aqui, e não em `__root.tsx`, porque `src/router.tsx` precisa deles
 * para `defaultErrorComponent` / `defaultNotFoundComponent` — e importar do
 * `__root.tsx` criaria ciclo (router -> routeTree -> __root).
 *
 * Sem esses defaults registrados, qualquer rota sem `errorComponent` próprio
 * caía no boundary embutido do TanStack, que mostra ao visitante a mensagem
 * técnica da exceção (foi o que a produção exibiu na queda do banco:
 * "Something went wrong!" com "TypeError: fetch failed"). A home é justamente
 * uma dessas rotas.
 */
export function RouteErrorBoundary({ error, reset }: ErrorComponentProps) {
  console.error(error);
  // No render, não em efeito: efeito não roda no SSR, e é no SSR que o
  // `server.ts` precisa da causa para decidir entre 500 e 503.
  captureSsrError(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Esta página não carregou
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ocorreu um problema do nosso lado. Tente novamente ou volte para o início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              void router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar de novo
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ir para o início
          </a>
        </div>
      </div>
    </div>
  );
}

export function RouteNotFoundBoundary() {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = String(fd.get("q") ?? "").trim();
    if (typeof window !== "undefined") {
      window.location.href = q ? `/buscar?q=${encodeURIComponent(q)}` : "/buscar";
    }
  };
  return (
    <>
      <HeadContent />
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Erro 404
          </p>
          <h1 className="mt-2 text-7xl font-bold text-foreground">404</h1>
          <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            O endereço que você acessou não existe, foi movido ou está fora do ar. Tente buscar o
            que procura:
          </p>
          <form
            onSubmit={handleSubmit}
            className="mt-5 flex gap-2"
            role="search"
            aria-label="Buscar no site"
          >
            <input
              type="search"
              name="q"
              placeholder="Ex: caneca personalizada"
              className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              autoFocus
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Buscar
            </button>
          </form>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Início
            </Link>
            <Link
              to="/empresas"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Empresas
            </Link>
            <Link
              to="/faq"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              FAQ
            </Link>
            <Link
              to="/contato"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Contato
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
