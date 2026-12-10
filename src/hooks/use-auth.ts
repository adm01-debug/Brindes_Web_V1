import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Sessão e usuário autenticado.
 *
 * Detalhe que importa: `setUser` PRESERVA a identidade do objeto quando o id
 * não mudou. Sem isso, cada `TOKEN_REFRESHED` (e o par INITIAL_SESSION/
 * getSession, que dispara duas vezes no boot) entregava um objeto `User` novo
 * com o mesmo conteúdo — e os hooks que têm `user` na lista de dependências
 * (`use-favorites`, `use-quote-cart`, `use-notifications`) reexecutavam o
 * efeito: refazer sincronização de favoritos, recarregar carrinho e, pior,
 * `removeChannel` + `subscribe` do canal de realtime a cada renovação de
 * token.
 *
 * Risco conhecido da escolha: se algum consumidor passar a precisar de campo
 * mutável do `User` (por exemplo `user_metadata` recém-atualizado), preservar
 * a identidade esconderia a mudança. Hoje nenhum consumidor lê mais que
 * `user.id`.
 */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const aplicar = (s: Session | null) => {
      setSession(s);
      setUser((anterior) => {
        const proximo = s?.user ?? null;
        if (anterior && proximo && anterior.id === proximo.id) return anterior;
        return proximo;
      });
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      aplicar(s);
      // Também aqui: numa sessão restaurada do storage, o callback chega antes
      // de `getSession()` resolver, e a tela ficava em "carregando" até a
      // promessa voltar.
      setLoading(false);
    });
    supabase.auth
      .getSession()
      .then(({ data }) => {
        aplicar(data.session);
        setLoading(false);
      })
      // Falha ao ler a sessão (rede fora, storage bloqueado) não pode deixar a
      // UI presa em `loading` para sempre: sem sessão é estado válido.
      .catch(() => setLoading(false));
    return () => sub.subscription.unsubscribe();
  }, []);

  return { session, user, loading };
}
