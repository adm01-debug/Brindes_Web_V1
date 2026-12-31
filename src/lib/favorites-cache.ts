import { QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

/**
 * Favoritos (E132 / PERF-01).
 *
 * Antes, cada cart\u00e3o montava um `useFavorites` com estado pr\u00f3prio e, logado,
 * cada inst\u00e2ncia lia `favorites` de novo: uma vitrine com 24 produtos disparava
 * 24 leituras por carregamento. Agora a lista do usu\u00e1rio mora num cache \u00fanico
 * do react-query, chave `["favorites", user.id]`, com 5 min de validade \u2014 24
 * cart\u00f5es pedem a mesma chave e a leitura remota acontece uma vez.
 *
 * Visitante an\u00f4nimo continua no localStorage, e a migra\u00e7\u00e3o local \u2192 servidor
 * foi para `<FavoritesMigration />` (montado uma vez em `__root.tsx`).
 */
export const STORAGE_KEY = "brindeshub:favorites:v1";
export const EVENT = "brindeshub:favorites-change";
export const FAVORITES_STALE_MS = 5 * 60 * 1000;

export const favoritesKey = (userId: string | null | undefined) =>
  ["favorites", userId ?? "anon"] as const;

export function readLocalFavorites(): string[] {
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

export function clearLocalFavorites(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function writeLocalFavorites(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* quota exceeded ou modo privado \u2014 silencioso */
  }
}

/**
 * L\u00ea os favoritos do servidor. Lan\u00e7a erro em vez de devolver lista vazia:
 * "n\u00e3o consegui ler" n\u00e3o pode ser confundido com "o usu\u00e1rio n\u00e3o tem favoritos",
 * e o react-query mant\u00e9m em cache o que j\u00e1 estava na tela.
 */
export async function fetchRemoteFavorites(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("favorites")
    .select("product_id")
    .eq("user_id", userId)
    .not("product_id", "is", null);
  if (error) throw error;
  return ((data ?? []) as { product_id: string | null }[])
    .map((r) => r.product_id)
    .filter((x): x is string => !!x);
}

/**
 * Migra localStorage \u2192 servidor e s\u00f3 apaga o local depois de confirmar que o
 * servidor tem tudo.
 *
 * - Upsert n\u00e3o serve: os \u00edndices \u00fanicos de `favorites` s\u00e3o parciais
 *   (`WHERE product_id IS NOT NULL`) e o Postgres n\u00e3o infere ON CONFLICT a
 *   partir de \u00edndice parcial (42P10); al\u00e9m disso `authenticated` s\u00f3 tem
 *   SELECT/INSERT/DELETE. L\u00ea o que j\u00e1 existe e insere s\u00f3 o que falta.
 * - Falha de leitura n\u00e3o apaga nada: tenta de novo na pr\u00f3xima.
 * - 23505 (outra aba inseriu no meio) conta como sucesso: o dado est\u00e1 l\u00e1.
 */
export async function migrateLocalFavoritesToRemote(userId: string): Promise<boolean> {
  const local = readLocalFavorites();
  if (local.length === 0) return true;
  let jaNoServidor: string[];
  try {
    jaNoServidor = await fetchRemoteFavorites(userId);
  } catch {
    return false;
  }
  const faltando = local.filter((pid) => !jaNoServidor.includes(pid));
  if (faltando.length > 0) {
    const { error } = await supabase
      .from("favorites")
      .insert(faltando.map((pid) => ({ user_id: userId, product_id: pid })));
    if (error && error.code !== "23505") return false;
  }
  clearLocalFavorites();
  return true;
}

/**
 * A\u00e7\u00e3o de favoritar/desfavoritar sobre o cache \u00fanico, otimista com volta em erro.
 * Devolve se ficou favoritado.
 */
export async function toggleFavoriteInCache(
  queryClient: QueryClient,
  userId: string,
  productId: string,
): Promise<boolean> {
  const key = favoritesKey(userId);
  const current = queryClient.getQueryData<string[]>(key) ?? [];
  const willAdd = !current.includes(productId);
  const next = willAdd ? [...current, productId] : current.filter((x) => x !== productId);
  queryClient.setQueryData(key, next); // otimista
  if (willAdd) {
    const { error } = await supabase
      .from("favorites")
      .insert({ user_id: userId, product_id: productId });
    if (error && error.code !== "23505") {
      queryClient.setQueryData(key, current); // volta
      return current.includes(productId);
    }
  } else {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("product_id", productId);
    if (error) {
      queryClient.setQueryData(key, current); // volta
      return current.includes(productId);
    }
  }
  return willAdd;
}

export function useFavorites() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const anonymous = !authLoading && !userId;

  const query = useQuery<string[]>({
    queryKey: favoritesKey(userId),
    enabled: !authLoading && !!userId,
    staleTime: FAVORITES_STALE_MS,
    queryFn: () => fetchRemoteFavorites(userId as string),
  });

  // An\u00f4nimo (inclusive enquanto o auth carrega): lista do localStorage, que \u00e9
  // a \u00fanica fonte e reage ao evento local.
  const local = useQuery<string[]>({
    queryKey: ["favorites", "local", anonymous],
    enabled: authLoading || anonymous,
    staleTime: Infinity,
    placeholderData: [] as string[],
    queryFn: () => readLocalFavorites(),
  });

  const ids = useMemo(
    () => (userId ? (query.data ?? []) : (local.data ?? [])),
    [userId, query.data, local.data],
  );
  const hydrated = userId ? query.isSuccess : local.isSuccess;

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);

  const toggle = useCallback(
    async (id: string) => {
      if (userId) {
        // Sem evento global para logado: o cache \u00fanico \u00e9 a fonte de todas as
        // inst\u00e2ncias.
        return toggleFavoriteInCache(queryClient, userId, id);
      }
      const current = readLocalFavorites();
      const willAdd = !current.includes(id);
      const next = willAdd ? [...current, id] : current.filter((x) => x !== id);
      writeLocalFavorites(next); // dispara o evento para visitante an\u00f4nimo
      return willAdd;
    },
    [userId, queryClient],
  );

  return { ids, isFavorite, toggle, hydrated };
}

let migracaoEmAndamento = false;

/**
 * Montado uma vez em `__root.tsx`. Enquanto não há usuário, só escuta o evento
 * local (visitante anônimo). Com usuário, migra o localStorage → servidor e
 * mantém o cache único quente; erro de leitura não apaga o que está no
 * navegador. Depois de migrar, o cache do usuário é relido uma vez.
 */
export function FavoritesMigration() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const migradoPara = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || migradoPara.current === userId || migracaoEmAndamento) return;
    migracaoEmAndamento = true;
    void (async () => {
      try {
        const ok = await migrateLocalFavoritesToRemote(userId);
        migradoPara.current = ok ? userId : null;
        if (ok) {
          await queryClient.invalidateQueries({ queryKey: favoritesKey(userId) });
        }
      } finally {
        migracaoEmAndamento = false;
      }
    })();
  }, [userId, queryClient]);

  useEffect(() => {
    const syncLocal = () => queryClient.invalidateQueries({ queryKey: ["favorites", "local"] });
    window.addEventListener(EVENT, syncLocal);
    window.addEventListener("storage", syncLocal);
    return () => {
      window.removeEventListener(EVENT, syncLocal);
      window.removeEventListener("storage", syncLocal);
    };
  }, [queryClient]);

  // Logado: a próxima falha de leitura volta a consultar o servidor com o
  // cache antigo ainda na tela (sem evento global — todos leem o mesmo cache).
  useEffect(() => {
    if (loading || userId) return;
    void queryClient.refetchQueries({ queryKey: ["favorites", "local"], stale: true });
  }, [loading, userId, queryClient]);

  return null;
}
