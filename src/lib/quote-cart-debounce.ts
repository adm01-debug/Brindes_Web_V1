/**
 * E136 (PERF-05): espera de 600 ms entre a ultima tecla e a gravacao no
 * servidor. A atualizacao local continua imediata; o que espera e so o envio.
 */
export const SYNC_DEBOUNCE_MS = 600;

export type Timer = ReturnType<typeof setTimeout>;

/** Agenda `executar` para 600 ms depois; devolve o timer para poder cancelar. */
export function agendarSincronizacao(
  executar: () => void | Promise<void>,
  espera = SYNC_DEBOUNCE_MS,
): Timer {
  return setTimeout(() => void executar(), espera);
}

export type FilaAgendada = Map<string, { timer: Timer; executar: () => void | Promise<void> }>;

/** Agenda o envio de um item, cancelando o envio anterior do mesmo item. */
export function agendarPorItem(
  fila: FilaAgendada,
  chave: string,
  executar: () => void | Promise<void>,
  espera = SYNC_DEBOUNCE_MS,
): void {
  const anterior = fila.get(chave);
  if (anterior) clearTimeout(anterior.timer);
  fila.set(chave, { timer: agendarSincronizacao(executar, espera), executar });
}

/** Dispara agora o que estiver esperando (blur do campo ou fechamento da gaveta). */
export function dispararPendentes(fila: FilaAgendada, chave?: string): void {
  const alvos = chave ? [chave] : [...fila.keys()];
  for (const alvo of alvos) {
    const pendente = fila.get(alvo);
    if (!pendente) continue;
    fila.delete(alvo);
    clearTimeout(pendente.timer);
    void pendente.executar();
  }
}
