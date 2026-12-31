import { afterEach, describe, expect, it, vi } from "vitest";

const toastWarning = vi.fn();
vi.mock("sonner", () => ({ toast: { warning: (...a: unknown[]) => toastWarning(...a) } }));

import { avisarCarrinhoSoLocal, limparAvisoCarrinho } from "@/hooks/use-quote-cart";

afterEach(() => {
  toastWarning.mockClear();
  limparAvisoCarrinho();
});

/** E131 (QUAL-06): altera\u00e7\u00e3o que ficou s\u00f3 no aparelho avisa o comprador, uma vez por sequ\u00eancia. */
describe("aviso de carrinho s\u00f3 local (E131)", () => {
  it("uma falha mostra o aviso de que ficou s\u00f3 neste aparelho", () => {
    avisarCarrinhoSoLocal();
    expect(toastWarning).toHaveBeenCalledTimes(1);
    expect(String(toastWarning.mock.calls[0][0])).toMatch(/s\u00f3 neste aparelho/i);
    expect(toastWarning.mock.calls[0][1]).toMatchObject({ id: "quote-cart-sync-aviso" });
  });

  it("falhas seguidas n\u00e3o empilham toasts", () => {
    avisarCarrinhoSoLocal();
    avisarCarrinhoSoLocal();
    avisarCarrinhoSoLocal();
    expect(toastWarning).toHaveBeenCalledTimes(1);
  });

  it("depois de fechar e de um novo sucesso, a pr\u00f3xima falha volta a avisar", () => {
    avisarCarrinhoSoLocal();
    const opcoes = toastWarning.mock.calls[0][1] as { onAutoClose?: () => void };
    opcoes.onAutoClose?.();
    avisarCarrinhoSoLocal();
    expect(toastWarning).toHaveBeenCalledTimes(2);
    limparAvisoCarrinho();
    avisarCarrinhoSoLocal();
    expect(toastWarning).toHaveBeenCalledTimes(3);
  });
});
