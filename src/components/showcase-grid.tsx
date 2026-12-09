import { Link } from "@tanstack/react-router";
import { ProductCard, type Product } from "@/components/product-card";
import { Button } from "@/components/ui/button";

/**
 * Produto da vitrine: o próprio shape do `ProductCard`. Antes era uma cópia
 * parcial que omitia `video_url` e `price_tiers` — o card recebia os campos só
 * porque a prop era `as any`, então qualquer ajuste no card quebrava em silêncio.
 */
export type ShowcaseProduct = Product;

export interface ShowcaseGridProps {
  readonly products: readonly ShowcaseProduct[];
  /** Mensagem exibida quando não há nenhum produto para a vitrine. */
  readonly emptyMessage: string;
  /**
   * Quantos cards iniciais marcar como candidatos a LCP (`loading="eager"`).
   * 0 desliga — use quando a grade fica abaixo de um hero.
   */
  readonly priorityCount?: number;
}

export function ShowcaseGrid({ products, emptyMessage, priorityCount = 4 }: ShowcaseGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/buscar">Explorar todos os brindes</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < priorityCount} />
      ))}
    </div>
  );
}
