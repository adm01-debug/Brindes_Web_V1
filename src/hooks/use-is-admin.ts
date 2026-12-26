import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { adminGateLoading } from "@/lib/admin-gate";

export function useIsAdmin() {
  const { user, loading } = useAuth();
  const query = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !loading && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: user!.id,
        _role: "admin",
      });
      // Falha de consulta NAO e "nao e admin": devolver `false` aqui expulsava
      // o admin para /painel com uma mensagem de permissao que era falsa.
      // O erro sobe e a tela mostra a falha real (react-query tenta de novo).
      if (error) throw new Error(error.message);
      return !!data;
    },
    staleTime: 60_000,
  });

  return {
    ...query,
    /**
     * `isLoading` corrigido. O do react-query vale false para query
     * DESABILITADA, e esta fica desabilitada enquanto o `useAuth` resolve a
     * sessão — o que fazia as seis rotas do painel admin expulsarem o admin
     * para /painel no primeiro render. Ver src/lib/admin-gate.ts.
     */
    isLoading: adminGateLoading({
      authLoading: loading,
      hasUser: !!user?.id,
      queryPending: query.isPending,
    }),
  };
}
