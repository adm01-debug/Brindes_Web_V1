/**
 * Contraste WCAG a partir de cores `oklch(...)` — o formato em que
 * `src/styles.css` declara TODOS os tokens de tema.
 *
 * Por que isso existe: o par `--destructive` / `--destructive-foreground` do
 * tema escuro reprovava AA (medido 2.67:1) e ninguém percebeu, porque não há
 * como ler contraste olhando `oklch(0.7 0.19 22)`. Um teste puro sobre o CSS
 * pega a regressão no commit, sem browser.
 */

export type Rgb = { r: number; g: number; b: number };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** `oklch(L C H)` ou `oklch(L C H / a%)` -> sRGB linear, já cortado no gamut. */
export function oklchToLinearSrgb(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const L = l_ * l_ * l_;
  const M = m_ * m_ * m_;
  const S = s_ * s_ * s_;

  return {
    r: clamp01(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    g: clamp01(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    b: clamp01(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  };
}

/** Aceita a função CSS inteira. Devolve null para formato não suportado. */
export function parseOklch(value: string): Rgb | null {
  const m = /oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+)/i.exec(value);
  if (!m) return null;
  const num = (s: string, scale: number) =>
    s.endsWith("%") ? Number(s.slice(0, -1)) / 100 : Number(s) / scale;
  const l = num(m[1], 1);
  const c = num(m[2], 1);
  const h = Number(m[3]);
  if (![l, c, h].every(Number.isFinite)) return null;
  return oklchToLinearSrgb(l, c, h);
}

/** Luminância relativa WCAG (entrada já em sRGB linear). */
export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG 2.x entre duas cores. Sempre >= 1. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Extrai os custom properties de um bloco de CSS.
 * `selector` é literal (ex. `:root` ou `.dark`).
 */
export function readTokens(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector + " {");
  if (start === -1) throw new Error(`seletor não encontrado: ${selector}`);
  const open = css.indexOf("{", start);
  const end = css.indexOf("}", open);
  const body = css.slice(open + 1, end);
  const out: Record<string, string> = {};
  for (const line of body.split("\n")) {
    const m = /^\s*(--[\w-]+)\s*:\s*([^;]+);/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}
