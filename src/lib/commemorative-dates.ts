import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export type CommemorativeDate = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  month: number | null;
  day: number | null;
  keywords: string[] | null;
};

export const datesQueryOptions = queryOptions({
  queryKey: ["commemorative-dates"],
  // Catálogo público muda pouco: 5 min evita refetch a cada hover.
  staleTime: 5 * 60 * 1000,
  queryFn: async (): Promise<CommemorativeDate[]> => {
    const { data, error } = await supabase
      .from("commemorative_dates")
      .select("id, slug, name, description, month, day, keywords")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export function formatDateLabel(month: number | null, day: number | null): string | null {
  if (!month) return null;
  const m = MONTHS[month - 1];
  if (!m) return null;
  return day ? `${day} de ${m}` : m;
}
