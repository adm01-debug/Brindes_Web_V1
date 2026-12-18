import { X } from "lucide-react";

/**
 * Chip de filtro ativo, clicável para remover.
 *
 * O botão nasceu embutido em `buscar.tsx`. A listagem de empresas ganhou
 * filtros de estado e de cidade e precisa do mesmo controle — duplicar o
 * markup faria as duas telas divergirem no primeiro ajuste de estilo ou de
 * acessibilidade.
 */
export function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Remover filtro ${label}`}
    >
      {label}
      <X className="h-3 w-3" aria-hidden="true" />
    </button>
  );
}
