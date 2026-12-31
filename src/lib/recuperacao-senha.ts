/**
 * Reconhece a sessão que veio do link de recuperação de senha (E048).
 *
 * Problema: `/redefinir-senha` mostrava o formulário para qualquer sessão
 * aberta. Quem encontrasse um computador logado trocava a senha ali mesmo,
 * sem saber a atual, e tomava a conta.
 *
 * Como reconhecer o link depois que a página carrega — o supabase-js troca o
 * código pelo token antes do componente montar, então `PASSWORD_RECOVERY` não
 * é garantido como evento observável:
 *
 * 1. `type=recovery` na query (`?type=recovery&code=...`) ou no hash
 *    (`#access_token=...&type=recovery`), que é o formato que o GoTrue manda
 *    no `redirectTo` do e-mail;
 * 2. `type=recovery` guardado em `sessionStorage` quando o link abre — cobre o
 *    recarregamento da página, que perde a query e não dispara o evento;
 * 3. `PASSWORD_RECOVERY` recebido pelo `onAuthStateChange` na própria tela.
 *
 * O usuário é limpo em `limparSessaoDeRecuperacao`, depois da troca (ou ao
 * recusar a sessão), para que a marca não valha para uma visita posterior.
 */

const CHAVE = "redefinir-senha:recuperacao";

function ehRecuperacao(url: URL): boolean {
  return url.searchParams.get("type") === "recovery";
}

export function linkDeRecuperacao(url: URL): boolean {
  if (ehRecuperacao(url)) return true;
  // Parâmetros do hash vêm depois do `#`, em `?` ou `&`.
  return /(?:[?&#])type=recovery(?:&|$)/.test(url.hash);
}

function armazem(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Chamar o quanto antes ao abrir a tela: marca a sessão se o link for de recuperação. */
export function registrarRecuperacao(recuperacao: boolean): void {
  if (!recuperacao) return;
  try {
    armazem()?.setItem(CHAVE, "1");
  } catch {
    // Modo privado com storage bloqueado: a aba ainda reconhece pela query.
  }
}

/** A sessão atual foi aberta por link de recuperação (e ainda não foi usada)? */
export function sessaoDeRecuperacao(): boolean {
  try {
    return armazem()?.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

export function limparSessaoDeRecuperacao(): void {
  try {
    armazem()?.removeItem(CHAVE);
  } catch {
    // idem
  }
}
