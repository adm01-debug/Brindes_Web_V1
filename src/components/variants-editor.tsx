import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MAX_VARIANTS,
  draftsToVariants,
  newVariantDraft,
  validateVariants,
  variantLabel,
  type ProductVariantDraft,
} from "@/lib/product-variants";
import { precoEntendidoBR } from "@/lib/preco";

/**
 * Cadastro de variações do produto (cor, tamanho, acabamento...).
 *
 * A tabela `product_variants`, as constraints, o índice único por nome e a
 * policy do dono existem desde a primeira migration, e a página pública já
 * renderiza o bloco "Variações disponíveis" — mas não havia nenhuma tela para
 * cadastrar, então o bloco nunca aparecia para ninguém. Esta é a ponta que
 * faltava.
 *
 * A lógica (conversão e validação espelhando o banco) fica em
 * src/lib/product-variants.ts, puro e coberto por testes.
 */
export function VariantsEditor({
  drafts,
  onChange,
}: {
  drafts: ProductVariantDraft[];
  onChange: (next: ProductVariantDraft[]) => void;
}) {
  const variants = draftsToVariants(drafts);
  const erro = variants.length > 0 ? validateVariants(variants) : null;

  const update = (key: string, patch: Partial<ProductVariantDraft>) =>
    onChange(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Variações</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Opcional. Cor, tamanho, acabamento — o que muda sem virar outro produto. O ajuste de preço
          é somado ao preço base e pode ser negativo. Máximo de {MAX_VARIANTS} variações.
        </p>

        {drafts.length > 0 && (
          <div className="space-y-3">
            {drafts.map((d, i) => (
              <div key={d.key} className="grid grid-cols-[2fr_1fr_auto] items-end gap-2">
                <div className="space-y-1.5">
                  {i === 0 && (
                    <Label htmlFor={`var-name-${d.key}`} className="text-xs">
                      Nome
                    </Label>
                  )}
                  <Input
                    id={`var-name-${d.key}`}
                    maxLength={100}
                    placeholder="Ex.: Azul"
                    value={d.name}
                    onChange={(e) => update(d.key, { name: e.target.value })}
                    // O <Label> visível só vai na primeira linha, como cabeçalho
                    // de coluna; sem o aria-label as outras linhas chegariam ao
                    // leitor de tela sem nome.
                    aria-label={`Variação ${i + 1}: nome`}
                  />
                </div>
                <div className="space-y-1.5">
                  {i === 0 && (
                    <Label htmlFor={`var-adj-${d.key}`} className="text-xs">
                      Ajuste (R$)
                    </Label>
                  )}
                  <Input
                    id={`var-adj-${d.key}`}
                    inputMode="decimal"
                    placeholder="0,00"
                    value={d.price_adjustment}
                    onChange={(e) => update(d.key, { price_adjustment: e.target.value })}
                    aria-label={`Variação ${i + 1}: ajuste de preço em reais`}
                  />
                  {d.price_adjustment.trim() !== "" && (
                    <p
                      className="text-xs text-muted-foreground"
                      aria-live="polite"
                      aria-label={`Variação ${i + 1}: valor que será salvo`}
                    >
                      {precoEntendidoBR(d.price_adjustment)
                        ? `Vai salvar ${precoEntendidoBR(d.price_adjustment)}.`
                        : "Não entendi este valor. Use, por exemplo, 1.500,50."}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover variação ${i + 1}`}
                  onClick={() => onChange(drafts.filter((x) => x.key !== d.key))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {erro && (
          <p role="alert" className="text-xs text-destructive">
            {erro}
          </p>
        )}

        {!erro && variants.length > 0 && (
          <p className="text-xs text-muted-foreground">
            O comprador verá:{" "}
            {variants.map((v) => variantLabel(v.name, v.price_adjustment)).join(" · ")}
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={drafts.length >= MAX_VARIANTS}
          onClick={() => onChange([...drafts, newVariantDraft(crypto.randomUUID())])}
        >
          <Plus className="mr-2 h-4 w-4" />
          Adicionar variação
        </Button>
      </CardContent>
    </Card>
  );
}
