import { describe, expect, it } from "vitest";
import {
  MENSAGENS_POR_PAGINA,
  cursorAnterior,
  mesclarMensagens,
  type MensagemDoCursor,
} from "./mensagens-paginacao";

/** 450 mensagens com created_at crescente, sem repetição de id. */
function conversa(total: number): MensagemDoCursor[] {
  return Array.from({ length: total }, (_, i) => ({
    id: `m-${String(i).padStart(4, "0")}`,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
  }));
}

/** Simula o servidor: as N mais antigas que o cursor, em ordem decrescente. */
function pagina(all: MensagemDoCursor[], cursor: string | null, tamanho: number) {
  const anteriores = cursor ? all.filter((m) => m.created_at < cursor) : all;
  return anteriores.slice(-tamanho).reverse();
}

describe("paginação da conversa (E159)", () => {
  it("450 mensagens: 3 cargas trazem 200, 200 e 50 sem repetir id", () => {
    const todas = conversa(450);
    const tamanhos: number[] = [];
    const vistos = new Set<string>();
    let acumuladas: MensagemDoCursor[] = [];
    let cursor: string | null = null;

    for (let carga = 0; carga < 3; carga++) {
      const lote = pagina(todas, cursor, MENSAGENS_POR_PAGINA);
      tamanhos.push(lote.length);
      for (const m of lote) {
        expect(vistos.has(m.id)).toBe(false);
        vistos.add(m.id);
      }
      acumuladas = mesclarMensagens(acumuladas, lote);
      cursor = cursorAnterior(acumuladas);
    }

    expect(tamanhos).toEqual([200, 200, 50]);
    expect(vistos.size).toBe(450);
    expect(acumuladas[0].created_at).toBe(todas[0].created_at);
    expect(acumuladas.at(-1)?.created_at).toBe(todas.at(-1)?.created_at);
  });

  it("sem mensagens não há cursor; com mensagens o cursor é a mais antiga", () => {
    expect(cursorAnterior([])).toBeNull();
    const msgs = conversa(3);
    expect(cursorAnterior(msgs)).toBe(msgs[0].created_at);
    expect(cursorAnterior([...msgs].reverse())).toBe(msgs[0].created_at);
  });

  it("mesclar não duplica mensagem que veio de novo (tempo real) e mantém ordem", () => {
    const msgs = conversa(3);
    const mescladas = mesclarMensagens(msgs.slice(0, 2), [msgs[1], msgs[2]]);
    expect(mescladas.map((m) => m.id)).toEqual(["m-0000", "m-0001", "m-0002"]);
  });
});
