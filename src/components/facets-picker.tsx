import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_FACETS_PER_PRODUCT } from "@/lib/facets";

/**
 * Eixos exibidos no painel. `categoria` fica de fora porque o produto já tem
 * `category_id` — duplicar o mesmo eixo confundiria o vendedor.
 */
const PANEL_AXES = ["tipo", "evento", "publico", "data"] as const;

type FacetTermOption = {
  id: string;
  slug: string;
  name: string;
  axis_id: string;
};

type FacetAxisOption = {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
};

export type FacetsPickerProps = {
  /** IDs de termos atualmente selecionados. */
  value: string[];
  /** Recebe a nova seleção completa (o componente é controlado). */
  onChange: (next: string[]) => void;
  /** Desabilita interação enquanto o formulário salva. */
  disabled?: boolean;
  /**
   * Texto do produto (nome + descrição) usado para sugerir vitrines.
   * Quando ausente, o bloco de sugestões não é renderizado.
   */
  suggestText?: string;
};

/** Score mínimo para exibir uma sugestão — evita ruído de similaridade fraca. */
const MIN_SUGGESTION_SCORE = 0.34;

type FacetSuggestion = {
  term_id: string;
  term_name: string;
  axis_name: string;
  score: number;
};

/** Debounce simples: evita uma chamada de RPC por tecla digitada. */
function useDebounced(value: string, delay = 600) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

/**
 * Seleção multi-eixo de facetas (Evento, Público-Alvo, Data Promocional).
 * Renderiza chips com estado toggle — sem dependência de biblioteca de
 * multi-select, mantendo o bundle enxuto e o teclado navegável.
 */
export function FacetsPicker({
  value,
  onChange,
  disabled = false,
  suggestText,
}: FacetsPickerProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["facet-options"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [axesRes, termsRes] = await Promise.all([
        supabase
          .from("facet_axes")
          .select("id, slug, name, sort_order")
          .eq("is_active", true)
          // Desempate por slug: ver comentário em search-facet-filter.tsx.
          .order("sort_order")
          .order("slug"),
        supabase
          .from("facet_terms")
          .select("id, slug, name, axis_id")
          .eq("is_active", true)
          .order("sort_order")
          .order("name"),
      ]);

      // `data ?? []` transformava queda em "sem opcoes", e o `staleTime` de
      // 5 min guardava essa lista vazia: o vendedor nao conseguia marcar
      // faceta e nada explicava por que.
      const falha = axesRes.error ?? termsRes.error;
      if (falha) throw new Error(falha.message);

      const axes = ((axesRes.data ?? []) as FacetAxisOption[]).filter((a) =>
        (PANEL_AXES as readonly string[]).includes(a.slug),
      );
      const terms = (termsRes.data ?? []) as FacetTermOption[];
      return { axes, terms };
    },
  });

  const selected = new Set(value);
  const atLimit = value.length >= MAX_FACETS_PER_PRODUCT;

  // Sugestões automáticas a partir do texto do produto.
  const debouncedText = useDebounced((suggestText ?? "").trim());
  const { data: suggestions } = useQuery({
    queryKey: ["facet-suggestions", debouncedText],
    enabled: debouncedText.length >= 4,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<FacetSuggestion[]> => {
      const { data, error } = await supabase.rpc("suggest_product_facets", {
        _text: debouncedText,
        _limit: 8,
      });
      // Falha de sugestão nunca deve quebrar o formulário: degrada para vazio.
      if (error) return [];
      return ((data ?? []) as FacetSuggestion[]).filter(
        (s) => Number(s.score) >= MIN_SUGGESTION_SCORE,
      );
    },
  });

  const pendingSuggestions = (suggestions ?? []).filter((s) => !selected.has(s.term_id));

  const toggle = (termId: string) => {
    if (disabled) return;
    if (selected.has(termId)) {
      onChange(value.filter((id) => id !== termId));
      return;
    }
    // Espelha o limite do banco no cliente para dar feedback imediato.
    if (atLimit) return;
    onChange([...value, termId]);
  };

  const applyAllSuggestions = () => {
    if (disabled) return;
    const room = MAX_FACETS_PER_PRODUCT - value.length;
    if (room <= 0) return;
    onChange([...value, ...pendingSuggestions.slice(0, room).map((s) => s.term_id)]);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 text-base">
          <span>Navegação e descoberta</span>
          <Badge variant={atLimit ? "destructive" : "secondary"}>
            {value.length}/{MAX_FACETS_PER_PRODUCT}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm text-muted-foreground">
          Marque em quais vitrines este produto deve aparecer. Quanto mais preciso, mais compradores
          encontram o item nas buscas por evento, público e datas do calendário.
        </p>

        {pendingSuggestions.length > 0 && !atLimit && (
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Sugestões para este produto
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={applyAllSuggestions}
              >
                Aplicar todas
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingSuggestions.map((s) => (
                <button
                  key={s.term_id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(s.term_id)}
                  title={`${s.axis_name} — adicionar`}
                  className={cn(
                    "rounded-full border border-dashed border-primary/50 bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors",
                    "hover:bg-primary hover:text-primary-foreground",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    disabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  + {s.term_name}
                </button>
              ))}
            </div>
          </div>
        )}

        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        )}

        {data?.axes.map((axis) => {
          const terms = data.terms.filter((t) => t.axis_id === axis.id);
          if (terms.length === 0) return null;
          return (
            <div key={axis.id} className="space-y-2">
              <h4 className="text-sm font-semibold">{axis.name}</h4>
              <div className="flex flex-wrap gap-2">
                {terms.map((term) => {
                  const isOn = selected.has(term.id);
                  return (
                    <button
                      key={term.id}
                      type="button"
                      role="checkbox"
                      aria-checked={isOn}
                      disabled={disabled || (!isOn && atLimit)}
                      onClick={() => toggle(term.id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                        isOn
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-background text-foreground hover:border-primary hover:text-primary",
                        (disabled || (!isOn && atLimit)) && "cursor-not-allowed opacity-50",
                      )}
                    >
                      {term.name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {atLimit && (
          <p className="text-xs text-destructive">
            Limite de {MAX_FACETS_PER_PRODUCT} marcações atingido. Desmarque uma opção para escolher
            outra.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
