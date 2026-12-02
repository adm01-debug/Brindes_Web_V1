/**
 * Decide se o portão de admin ainda está "carregando".
 *
 * Parece trivial e não é: no React Query v5, uma query DESABILITADA
 * (`enabled: false`) reporta `isLoading === false`. `isLoading` é
 * `isPending && isFetching`, e uma query desabilitada está pendente mas não
 * está buscando.
 *
 * `useIsAdmin` desabilita a query enquanto o `useAuth` não resolveu a sessão
 * (`enabled: !loading && !!user?.id`). O efeito, nas seis rotas do painel
 * admin, era:
 *
 *     if (adminLoading) return <Carregando/>;   // false no primeiro render
 *     if (!isAdmin) return <Navigate to="/painel" />;  // data é undefined
 *
 * ou seja, o admin abria /painel/admin e era expulso para /painel ANTES de a
 * verificação começar. O painel administrativo era inalcançável.
 *
 * Esta função existe separada do hook para poder ser testada sem React.
 */
export function adminGateLoading(estado: {
  /** `useAuth().loading` — a sessão ainda está sendo resolvida. */
  authLoading: boolean;
  /** Há usuário autenticado conhecido. */
  hasUser: boolean;
  /** `query.isPending` — ainda não há resultado (vale para query desabilitada). */
  queryPending: boolean;
}): boolean {
  if (estado.authLoading) return true;
  // Sem usuário, não há o que verificar: o guard da rota `_authenticated` já
  // redireciona para /auth. Travar em "carregando" aqui deixaria a tela presa.
  if (!estado.hasUser) return false;
  return estado.queryPending;
}
