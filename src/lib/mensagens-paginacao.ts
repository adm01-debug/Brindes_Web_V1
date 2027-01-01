/**
 * Paginação da conversa por cursor (E159).
 *
 * A tela lia as mensagens em ordem crescente e sem limite: o PostgREST devolve
 * no máximo 1.000 linhas, então numa conversa longa as mensagens novas deixavam
 * de aparecer, sem erro. Agora a cada carga vêm as 200 mais recentes e
 * "carregar anteriores" avança no tempo com cursor por `created_at`.
 */

/** Mensagens por carga. */
export const MENSAGENS_POR_PAGINA = 200;

export type MensagemDoCursor = { id: string; created_at: string };

/** Cursor (`created_at`) para a próxima carga, a partir da mensagem mais antiga. */
export function cursorAnterior(mensagens: readonly MensagemDoCursor[]): string | null {
  if (mensagens.length === 0) return null;
  let maisAntiga = mensagens[0].created_at;
  for (const m of mensagens) {
    if (m.created_at < maisAntiga) maisAntiga = m.created_at;
  }
  return maisAntiga;
}

/**
 * Junta páginas já carregadas sem repetir id. A resposta vem em ordem
 * decrescente (mais recente primeiro); a tela mostra em ordem de leitura.
 */
export function mesclarMensagens<T extends MensagemDoCursor>(
  atuais: readonly T[],
  novas: readonly T[],
): T[] {
  const porId = new Map<string, T>();
  for (const m of atuais) porId.set(m.id, m);
  for (const m of novas) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) =>
    a.created_at === b.created_at
      ? a.id.localeCompare(b.id)
      : a.created_at.localeCompare(b.created_at),
  );
}

/**
 * Cursor mais preciso do PostgREST, para não pular mensagens com o mesmo
 * `created_at`: `(created_at, id) < (cursor, id)`.
 */
export function filtroAnterior(cursor: string, id: string) {
  return { created_at: cursor, id };
}
