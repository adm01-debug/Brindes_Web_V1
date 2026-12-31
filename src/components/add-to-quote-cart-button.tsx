import { Check, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuoteCart, type QuoteCartItem } from "@/hooks/use-quote-cart";
import { formatBRL } from "@/lib/portal";
import { normalizeTiers, tierForQuantity } from "@/lib/price-tiers";

type Props = {
  item: Omit<QuoteCartItem, "added_at" | "quantity" | "notes" | "customer_notes"> & {
    quantity?: number | null;
    /**
     * Prefixo da observação automática. `customer_notes` NÃO entra aqui: é
     * preenchido pelo comprador no carrinho, depois de adicionado.
     */
    notes?: string | null;
  };
  /** Faixas do produto: com quantidade informada, sugerimos o unitário da faixa. */
  /** Pedido mínimo do fornecedor: levado ao carrinho só para avisar o comprador. */
  minOrderQuantity?: number | null;
  priceTiers?: { min_qty: number; max_qty: number | null; unit_price: number }[] | null;
  size?: "default" | "sm" | "lg" | "icon";
  variant?: "default" | "secondary" | "outline" | "ghost";
  showLabel?: boolean;
  className?: string;
  onAdded?: () => void;
};

export function AddToQuoteCartButton({
  item,
  priceTiers,
  minOrderQuantity: minOrderQuantityProp,
  size = "sm",
  variant = "secondary",
  showLabel = true,
  className,
  onAdded,
}: Props) {
  const { has, add, maxItems, items } = useQuoteCart();
  const already = has(item.product_id);
  // Cadastro ausente no item = mínimo parcial (≥ 1). Quantidade 0/de vazio não entra.
  const minOrderQuantity =
    minOrderQuantityProp ?? ((item.quantity ?? 0) > 1 ? item.quantity : null);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (already) {
      toast.info("Produto já está no orçamento", {
        action: {
          label: "Ver",
          onClick: () => window.dispatchEvent(new CustomEvent("brindeshub:open-quote-cart")),
        },
      });
      return;
    }
    if (items.length >= maxItems) {
      toast.error(`Limite de ${maxItems} itens por orçamento atingido.`);
      return;
    }
    // Com quantidade + faixas, anexamos o unitário de tabela à observação:
    // o vendedor recebe a referência exata que o comprador viu na vitrine.
    const tier = tierForQuantity(normalizeTiers(priceTiers), item.quantity ?? 0);
    const tierNote = tier
      ? `Preço de tabela para a quantidade: ${formatBRL(tier.unit_price)}/un.`
      : null;
    const notes = [item.notes?.trim() || null, tierNote].filter(Boolean).join(" · ") || null;

    void add({
      product_id: item.product_id,
      product_name: item.product_name,
      company_id: item.company_id,
      company_name: item.company_name ?? null,
      image_url: item.image_url ?? null,
      quantity: item.quantity ?? null,
      notes,
      // Nasce vazio: é o comprador que preenche no carrinho.
      customer_notes: null,
      ...(minOrderQuantity && minOrderQuantity > 1 ? { min_order_quantity: minOrderQuantity } : {}),
    });

    toast.success("Adicionado ao orçamento", {
      action: {
        label: "Ver carrinho",
        onClick: () => window.dispatchEvent(new CustomEvent("brindeshub:open-quote-cart")),
      },
    });
    onAdded?.();
  };

  const Icon = already ? Check : ShoppingCart;

  return (
    <Button
      type="button"
      size={size}
      variant={already ? "outline" : variant}
      onClick={handleClick}
      aria-pressed={already}
      aria-label={already ? "Produto no orçamento" : "Adicionar ao orçamento"}
      className={cn("gap-2", className)}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {showLabel && (already ? "No orçamento" : "Adicionar ao orçamento")}
    </Button>
  );
}
