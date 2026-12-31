import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SYNC_DEBOUNCE_MS,
  agendarPorItem,
  agendarSincronizacao,
  dispararPendentes,
  type FilaAgendada,
} from "@/lib/quote-cart-debounce";

/**
 * E136 (PERF-05): a gravacao no servidor espera 600 ms por item. O relogio e
 * falso para provar o tempo exato sem dormir de verdade.
 */
describe("debounce da sincronizacao do carrinho", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("espera 600 ms antes de executar", () => {
    expect(SYNC_DEBOUNCE_MS).toBe(600);
    const executar = vi.fn();
    agendarSincronizacao(executar);
    vi.advanceTimersByTime(599);
    expect(executar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(executar).toHaveBeenCalledTimes(1);
  });

  it("20 atualizacoes seguidas viram 1 envio com o texto final", () => {
    const fila: FilaAgendada = new Map();
    const enviados: string[] = [];
    let texto = "";
    for (let i = 1; i <= 20; i++) {
      texto += "a";
      const final = texto;
      agendarPorItem(fila, "notes:p1", () => {
        enviados.push(final);
      });
      vi.advanceTimersByTime(100);
    }
    expect(enviados).toEqual([]);
    vi.advanceTimersByTime(SYNC_DEBOUNCE_MS);
    expect(enviados).toEqual(["a".repeat(20)]);
  });

  it("blur antes dos 600 ms envia na hora e cancela o timer", () => {
    const fila: FilaAgendada = new Map();
    const enviar = vi.fn();
    agendarPorItem(fila, "qty:p1", enviar);
    vi.advanceTimersByTime(200);
    dispararPendentes(fila, "qty:p1");
    expect(enviar).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(SYNC_DEBOUNCE_MS * 2);
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(fila.size).toBe(0);
  });

  it("disparar sem chave envia todos os itens pendentes e nao repete", () => {
    const fila: FilaAgendada = new Map();
    const a = vi.fn();
    const b = vi.fn();
    agendarPorItem(fila, "qty:p1", a);
    agendarPorItem(fila, "notes:p2", b);
    dispararPendentes(fila);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    dispararPendentes(fila);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("itens diferentes tem relogio proprio", () => {
    const fila: FilaAgendada = new Map();
    const a = vi.fn();
    const b = vi.fn();
    agendarPorItem(fila, "qty:p1", a);
    vi.advanceTimersByTime(300);
    agendarPorItem(fila, "qty:p2", b);
    vi.advanceTimersByTime(300);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(b).toHaveBeenCalledTimes(1);
  });
});
