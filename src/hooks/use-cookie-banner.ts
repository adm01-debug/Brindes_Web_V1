import { useEffect, useState } from "react";

/**
 * Visibilidade do banner de cookies, compartilhada sem Context.
 *
 * Por que existe: o banner é `fixed bottom-0` e as barras flutuantes
 * (CompareBar, BackToTop) também. Sem coordenação uma cobre a outra e, no pior
 * caso, o usuário não alcança os botões de consentimento.
 *
 * O estado mora num atributo do <html> em vez de Context porque quem o escreve
 * (CookieConsent) e quem o lê (duas barras) não têm ancestral comum além do
 * root, e o valor precisa sobreviver a remontagem do banner. O evento
 * customizado segue o padrão já usado em `use-compare.ts`.
 */
const ATTR = "data-cookie-banner";
const EVENT = "cookie-banner-change";

export function setCookieBannerVisible(visible: boolean): void {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  if (visible) el.setAttribute(ATTR, "1");
  else el.removeAttribute(ATTR);
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function useCookieBannerVisible(): boolean {
  // Começa `false` no servidor e no primeiro render do cliente: o banner
  // também só aparece depois da hidratação, então não há salto visual.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const read = () => setVisible(document.documentElement.hasAttribute(ATTR));
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);

  return visible;
}
