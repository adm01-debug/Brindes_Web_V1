import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const STORAGE_KEY = "brindeshub:favorites:v1";
const EVENT = "brindeshub:favorites-change";

function readLocal(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* quota exceeded ou modo privado — silencioso */
  }
}

function clearLocal(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Lê os favoritos do servidor. Devolve `null` em caso de erro — e não lista
 * vazia: a diferença importa, porque "não consegui ler" não pode ser
 * confundido com "o usuário não tem favoritos" na hora de decidir se é seguro
 * apagar a cópia local.
 */
async function fetchRemote(userId: string): Promise<string[] | null> {
  const { data, error } = await supabase
    .from("favorites")
    .select("product_id")
    .eq("user_id", userId)
    .not("product_id", "is", null);
  if (error || !data) return null;
  return data.map((r) => r.product_id as string).filter(Boolean);
}

export function useFavorites() {
  const { user, loading: authLoading } = useAuth();
  const [ids, setIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const migratedFor = useRef<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    async function load() {
      if (!user) {
        setIds(readLocal());
        setHydrated(true);
        return;
      }
      // Autenticado: migra localStorage -> remoto (uma vez por sessão de user).
      //
      // Duas correções em relação à versão anterior, que juntas causavam perda
      // de dados garantida:
      //
      // 1. O `upsert(..., { onConflict: "user_id,product_id" })` falhava
      //    SEMPRE. Os índices únicos de `favorites` são PARCIAIS
      //    (`WHERE product_id IS NOT NULL`, porque a tabela também guarda
      //    favorito de empresa), e o Postgres não infere ON CONFLICT a partir
      //    de índice parcial — devolve 42P10. Além disso a tabela só concede
      //    SELECT, INSERT e DELETE ao papel `authenticated`: um upsert que
      //    precise atualizar linha seria negado de todo jeito. Agora lemos o
      //    que já existe no servidor e inserimos apenas o que falta, com
      //    INSERT simples.
      //
      // 2. O `clearLocal()` rodava fora de qualquer verificação de erro. Com o
      //    upsert falhando, o efeito era: usuário faz login, os favoritos que
      //    ele juntou antes de se cadastrar são APAGADOS do localStorage e
      //    nunca chegam ao servidor. Agora o local só é apagado depois de
      //    confirmar que o servidor tem tudo.
      if (migratedFor.current !== user.id) {
        migratedFor.current = user.id;
        const local = readLocal();
        if (local.length > 0) {
          const jaNoServidor = await fetchRemote(user.id);
          if (jaNoServidor === null) {
            // Não deu para ler: não arrisca apagar o local. Tenta na próxima.
            migratedFor.current = null;
          } else {
            const faltando = local.filter((pid) => !jaNoServidor.includes(pid));
            let migrou = true;
            if (faltando.length > 0) {
              const { error } = await supabase
                .from("favorites")
                .insert(faltando.map((pid) => ({ user_id: user.id, product_id: pid })));
              // 23505 = outra aba inseriu entre a leitura e a escrita. O dado
              // está lá, então é sucesso para o nosso propósito.
              migrou = !error || error.code === "23505";
            }
            if (migrou) clearLocal();
            else migratedFor.current = null;
          }
        }
      }
      const remote = await fetchRemote(user.id);
      if (!cancelled) {
        // Falha de leitura mantém o que já estava na tela em vez de esvaziar a
        // lista de favoritos do usuário.
        if (remote !== null) setIds(remote);
        setHydrated(true);
        window.dispatchEvent(new CustomEvent(EVENT));
      }
    }
    load();

    // Mantém todas as instâncias do hook em sincronia. Antes isto só valia
    // para visitante anônimo (`if (!user)`), então com o usuário logado o
    // contador do cabeçalho, a página /favoritos e os botões de cada card
    // divergiam até um recarregamento: favoritar num card não atualizava o
    // resto da tela.
    const sync = () => {
      if (!user) {
        setIds(readLocal());
        return;
      }
      fetchRemote(user.id).then((remote) => {
        if (!cancelled && remote !== null) setIds(remote);
      });
    };
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      cancelled = true;
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [user, authLoading]);

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);

  const toggle = useCallback(
    async (id: string) => {
      const current = ids;
      const willAdd = !current.includes(id);
      const next = willAdd ? [...current, id] : current.filter((x) => x !== id);
      setIds(next); // otimista

      if (user) {
        if (willAdd) {
          const { error } = await supabase
            .from("favorites")
            .insert({ user_id: user.id, product_id: id });
          if (error && error.code !== "23505") {
            setIds(current); // rollback
            return current.includes(id);
          }
        } else {
          const { error } = await supabase
            .from("favorites")
            .delete()
            .eq("user_id", user.id)
            .eq("product_id", id);
          if (error) {
            setIds(current);
            return current.includes(id);
          }
        }
        window.dispatchEvent(new CustomEvent(EVENT));
      } else {
        writeLocal(next);
      }
      return willAdd;
    },
    [ids, user],
  );

  return { ids, isFavorite, toggle, hydrated };
}
