import { Sparkles } from "lucide-react";

import { resolveFacetIcon } from "@/lib/facet-icons";
import { cn } from "@/lib/utils";

/**
 * Ícone de um termo de faceta (`facet_terms.icon`).
 *
 * A coluna existe desde a criação da taxonomia, é lida por `facet-queries.ts` e
 * tipada em `facets.ts` — mas nenhuma tela renderizava o valor e nenhuma tela do
 * admin o gravava. Aqui o dado gravado passa a aparecer; a tela
 * `/painel/admin/facetas` é quem o preenche.
 *
 * Valor desconhecido cai no `<Sparkles>`: é melhor que um texto solto no meio
 * do título e não esconde o problema — a tela do admin lista o valor gravado.
 */

export function FacetTermIcon({
  icon,
  size = "md",
}: {
  icon: string | null | undefined;
  size?: "md" | "lg";
}) {
  const glyph = (icon ?? "").trim();
  const Icone = resolveFacetIcon(glyph) ?? Sparkles;
  const dimensao = size === "lg" ? "h-6 w-6" : "h-5 w-5";

  return (
    <Icone
      aria-hidden="true"
      className={cn(dimensao, "shrink-0 text-primary")}
      data-facet-icon={glyph || undefined}
    />
  );
}
