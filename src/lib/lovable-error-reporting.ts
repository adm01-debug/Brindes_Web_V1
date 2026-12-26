type LovableErrorOptions = {
  mechanism?: "manual" | "onerror" | "unhandledrejection" | "react_error_boundary";
  handled?: boolean;
  severity?: "error" | "warning" | "info";
};

type LovableEvents = {
  captureException?: (
    error: unknown,
    context?: Record<string, unknown>,
    options?: LovableErrorOptions,
  ) => void;
};

declare global {
  interface Window {
    __lovableEvents?: LovableEvents;
  }
}

export function reportLovableError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  // `__lovableEvents` so existe dentro do editor Lovable. Em producao a funcao
  // era um no-op: falha de sincronizacao do carrinho (6 pontos) sumia sem
  // deixar rastro. O console e o unico coletor que existe fora do Lovable.
  if (!window.__lovableEvents?.captureException) {
    console.error("[erro nao reportado]", error, { route: window.location.pathname, ...context });
    return;
  }
  window.__lovableEvents.captureException(
    error,
    {
      source: "react_error_boundary",
      route: window.location.pathname,
      ...context,
    },
    {
      mechanism: "react_error_boundary",
      handled: false,
      severity: "error",
    },
  );
}
