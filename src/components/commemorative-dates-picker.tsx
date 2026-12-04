import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/**
 * Marca o produto para datas comemorativas.
 *
 * A tabela `product_commemorative_dates`, seus dois índices e a policy
 * `pcd_owner_or_admin_write` existem desde a migration das datas, e a rota
 * `/datas-comemorativas/$slug` depende dela: o primeiro ramo da consulta é
 * "produtos explicitamente marcados para esta data". Esse ramo NUNCA tinha
 * dado, porque não havia tela para marcar — então a vitrine caía sempre no
 * fallback por palavra-chave, que acerta menos.
 *
 * Esta é a ponta que faltava.
 */

/** Teto por produto: marcar em tudo é o mesmo que não marcar em nada. */
export const MAX_DATES_PER_PRODUCT = 8;

type DateRow = {
  id: string;
  slug: string;
  name: string;
  month: number | null;
  day: number | null;
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function quando(d: DateRow): string | null {
  if (d.month == null) return null;
  const mes = MESES[d.month - 1] ?? "";
  return d.day == null ? mes : `${String(d.day).padStart(2, "0")}/${mes}`;
}

export function CommemorativeDatesPicker({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const { data: dates } = useQuery({
    queryKey: ["commemorative-dates-active"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("commemorative_dates")
        .select("id, slug, name, month, day")
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as DateRow[];
    },
  });

  const selecionadas = new Set(value);
  const noLimite = value.length >= MAX_DATES_PER_PRODUCT;

  const alternar = (id: string) => {
    if (selecionadas.has(id)) {
      onChange(value.filter((v) => v !== id));
      return;
    }
    if (noLimite) return;
    onChange([...value, id]);
  };

  if (!dates || dates.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Datas comemorativas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Opcional. O produto passa a aparecer na vitrine da data escolhida. Marque só onde ele
          realmente se encaixa — máximo de {MAX_DATES_PER_PRODUCT}.
        </p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {dates.map((d) => {
            const marcada = selecionadas.has(d.id);
            const quandoTexto = quando(d);
            return (
              <div key={d.id} className="flex items-center gap-2">
                <Checkbox
                  id={`data-${d.id}`}
                  checked={marcada}
                  disabled={disabled || (!marcada && noLimite)}
                  onCheckedChange={() => alternar(d.id)}
                />
                <Label
                  htmlFor={`data-${d.id}`}
                  className="cursor-pointer text-sm font-normal leading-tight"
                >
                  {d.name}
                  {quandoTexto && (
                    <span className="ml-1 text-xs text-muted-foreground">({quandoTexto})</span>
                  )}
                </Label>
              </div>
            );
          })}
        </div>

        {noLimite && (
          <p className="text-xs text-muted-foreground">
            Limite de {MAX_DATES_PER_PRODUCT} datas atingido. Desmarque uma para escolher outra.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
