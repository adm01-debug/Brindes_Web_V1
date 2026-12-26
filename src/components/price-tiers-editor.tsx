import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MAX_PRICE_TIERS,
  validateTiers,
  draftsToTiers,
  newTierDraft,
  type PriceTierDraft,
} from "@/lib/price-tiers";
import { precoEntendidoBR } from "@/lib/preco";

export function PriceTiersEditor({
  drafts,
  onChange,
}: {
  drafts: PriceTierDraft[];
  onChange: (next: PriceTierDraft[]) => void;
}) {
  const tiers = draftsToTiers(drafts);
  const structuralError = tiers.length > 0 ? validateTiers(tiers) : null;

  // Aviso (não bloqueia): preço deveria cair conforme a quantidade sobe.
  const sorted = [...tiers].sort((a, b) => a.min_qty - b.min_qty);
  const notDecreasing = sorted.some((t, i) => i > 0 && t.unit_price > sorted[i - 1].unit_price);

  const update = (key: string, patch: Partial<PriceTierDraft>) =>
    onChange(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Faixas de preço por quantidade</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Opcional. Mostre ao comprador que o preço unitário cai conforme a quantidade sobe. Deixe a
          quantidade final vazia na última faixa para indicar &quot;acima de&quot;. Máximo de{" "}
          {MAX_PRICE_TIERS} faixas.
        </p>

        {drafts.length > 0 && (
          <div className="space-y-3">
            {drafts.map((d, i) => (
              <div key={d.key} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
                <div className="space-y-1.5">
                  {i === 0 && (
                    <Label htmlFor={`tier-min-${d.key}`} className="text-xs">
                      De (un.)
                    </Label>
                  )}
                  <Input
                    id={`tier-min-${d.key}`}
                    inputMode="numeric"
                    placeholder="100"
                    // O <Label> visível só aparece na primeira linha, porque
                    // funciona como cabeçalho da coluna. Sem este aria-label,
                    // os inputs das outras faixas chegam ao leitor de tela sem
                    // nome nenhum ("campo de edição, em branco").
                    aria-label={`Faixa ${i + 1}: quantidade inicial`}
                    value={d.min_qty}
                    onChange={(e) => update(d.key, { min_qty: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
                <div className="space-y-1.5">
                  {i === 0 && (
                    <Label htmlFor={`tier-max-${d.key}`} className="text-xs">
                      Até (un.)
                    </Label>
                  )}
                  <Input
                    id={`tier-max-${d.key}`}
                    inputMode="numeric"
                    placeholder="499"
                    aria-label={`Faixa ${i + 1}: quantidade final`}
                    value={d.max_qty}
                    onChange={(e) => update(d.key, { max_qty: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
                <div className="space-y-1.5">
                  {i === 0 && (
                    <Label htmlFor={`tier-price-${d.key}`} className="text-xs">
                      Preço un. (R$)
                    </Label>
                  )}
                  <Input
                    id={`tier-price-${d.key}`}
                    inputMode="decimal"
                    placeholder="12.90"
                    aria-label={`Faixa ${i + 1}: preço unitário em reais`}
                    value={d.unit_price}
                    onChange={(e) => update(d.key, { unit_price: e.target.value })}
                  />
                  {d.unit_price.trim() !== "" && (
                    <p
                      className="text-xs text-muted-foreground"
                      aria-live="polite"
                      aria-label={`Faixa ${i + 1}: valor que será salvo`}
                    >
                      {precoEntendidoBR(d.unit_price)
                        ? `Vai salvar ${precoEntendidoBR(d.unit_price)}.`
                        : "Não entendi este valor. Use, por exemplo, 1.500,50."}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover faixa ${i + 1}`}
                  onClick={() => onChange(drafts.filter((x) => x.key !== d.key))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {structuralError && <p className="text-xs text-destructive">{structuralError}</p>}
        {!structuralError && notDecreasing && (
          <p className="text-xs text-muted-foreground">
            Atenção: o preço unitário não está diminuindo conforme a quantidade aumenta. Isso é
            permitido, mas incomum.
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={drafts.length >= MAX_PRICE_TIERS}
          onClick={() => onChange([...drafts, newTierDraft()])}
        >
          <Plus className="mr-2 h-4 w-4" />
          Adicionar faixa
        </Button>
      </CardContent>
    </Card>
  );
}
