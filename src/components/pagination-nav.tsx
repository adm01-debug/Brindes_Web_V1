import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Navegação de páginas para vitrines paginadas por search param.
 *
 * Estava duplicada: `facet-term-page.tsx` tinha um `PageLink` local, e
 * `/empresa/$slug` não tinha paginação nenhuma (carregava o catálogo inteiro).
 * Com um componente só, as duas usam o mesmo `rel=prev/next` e o mesmo
 * tratamento de borda.
 */

const BOTAO =
  "inline-flex items-center gap-1 rounded-md border bg-background px-3 py-2 text-sm transition-colors hover:bg-accent";

function PageLink({
  to,
  page,
  disabled,
  rel,
  children,
}: {
  to: string;
  page: number;
  disabled?: boolean;
  rel?: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span aria-disabled className={cn(BOTAO, "pointer-events-none opacity-50")}>
        {children}
      </span>
    );
  }
  return (
    <Link
      // O destino é montado a partir do caminho da vitrine, por isso o cast:
      // as rotas existem e são estáticas no route tree.
      to={to as never}
      // Página 1 não leva `?page=1`: uma URL só por conteúdo, senão a página
      // inicial da vitrine fica indexada em dois endereços.
      search={{ page: page > 1 ? page : undefined } as never}
      rel={rel}
      className={BOTAO}
    >
      {children}
    </Link>
  );
}

export function PaginationNav({
  basePath,
  page,
  pageCount,
  label = "Paginação",
  className,
}: {
  /** Caminho da vitrine, sem query string (ex.: `/empresa/acme`). */
  basePath: string;
  page: number;
  pageCount: number;
  label?: string;
  className?: string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label={label}
      className={cn("mt-10 flex items-center justify-center gap-2", className)}
    >
      <PageLink to={basePath} page={page - 1} disabled={page <= 1} rel="prev">
        <ChevronLeft className="h-4 w-4" /> Anterior
      </PageLink>
      <span className="px-2 text-sm text-muted-foreground">
        {page} / {pageCount}
      </span>
      <PageLink to={basePath} page={page + 1} disabled={page >= pageCount} rel="next">
        Próxima <ChevronRight className="h-4 w-4" />
      </PageLink>
    </nav>
  );
}
