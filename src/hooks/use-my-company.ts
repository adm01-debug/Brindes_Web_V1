import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

/**
 * A empresa do usuário logado.
 *
 * Existe para corrigir um bug grave e silencioso: as três telas do painel que
 * precisavam da empresa faziam
 *
 *     supabase.from("companies").select("*").maybeSingle()
 *
 * sem nenhum filtro de dono, confiando na RLS para restringir. Só que a policy
 * "Public can view approved companies" vale para `anon` E `authenticated`:
 *
 *     USING (status = 'approved')
 *
 * Ou seja, todo usuário logado enxerga TODAS as empresas aprovadas. Com duas ou
 * mais aprovadas, o `maybeSingle()` deixa de devolver uma linha e passa a
 * devolver erro (PGRST116, "multiple rows returned") — e o painel do vendedor,
 * o perfil da empresa e a tela de novo produto param de funcionar. Num portal
 * cuja premissa é ter centenas de empresas, isso quebraria no segundo cadastro
 * aprovado.
 *
 * O filtro explícito por `owner_id` é também o que torna o painel correto para
 * um admin: a RLS deixa o admin ver todas as empresas, então sem o filtro ele
 * veria dados de outra empresa numa tela que diz "sua empresa".
 */
export function useMyCompany<T extends string = "*">(select: T = "*" as T) {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: ["my-company", user?.id, select],
    enabled: !loading && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select(select)
        .eq("owner_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Atalho: só o id, para escopar as consultas do painel por empresa. */
export function useMyCompanyId() {
  const { data, isLoading } = useMyCompany("id");
  return {
    companyId: (data as { id: string } | null)?.id ?? null,
    isLoading,
  };
}
