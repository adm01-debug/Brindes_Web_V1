import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { contrastRatio, parseOklch, readTokens, relativeLuminance } from "./color-contrast";

const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

// Pares que de fato aparecem juntos no app (bg-X com text-X-foreground).
const PAIRS: Array<[string, string]> = [
  ["--background", "--foreground"],
  ["--card", "--card-foreground"],
  ["--popover", "--popover-foreground"],
  ["--primary", "--primary-foreground"],
  ["--secondary", "--secondary-foreground"],
  ["--muted", "--muted-foreground"],
  ["--accent", "--accent-foreground"],
  ["--destructive", "--destructive-foreground"],
  // Texto de destaque pintado direto sobre o fundo da página (link, contador, CTA).
  ["--muted-foreground", "--background"],
  ["--primary", "--background"],
  ["--destructive", "--background"],
  // Itens de menu do painel (`components/ui/sidebar.tsx`).
  ["--sidebar-foreground", "--sidebar"],
  ["--sidebar-primary-foreground", "--sidebar-primary"],
  ["--sidebar-accent-foreground", "--sidebar-accent"],
];

describe("conversão oklch", () => {
  it("bate com valores conhecidos", () => {
    const white = parseOklch("oklch(1 0 0)")!;
    const black = parseOklch("oklch(0 0 0)")!;
    // Branco sobre preto é o contraste máximo da especificação: 21:1.
    expect(contrastRatio(white, black)).toBeCloseTo(21, 1);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
    expect(relativeLuminance(white)).toBeCloseTo(1, 5);
    expect(relativeLuminance(black)).toBeCloseTo(0, 5);
  });

  it("a razão é simétrica e nunca menor que 1", () => {
    const a = parseOklch("oklch(0.7 0.19 22)")!;
    const b = parseOklch("oklch(0.2 0.01 250)")!;
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 10);
    expect(contrastRatio(a, a)).toBeCloseTo(1, 10);
  });

  it("devolve null para cor em formato não suportado", () => {
    expect(parseOklch("#ff0000")).toBeNull();
    expect(parseOklch("rgb(255 0 0)")).toBeNull();
  });
});

describe.each([
  [":root", "tema claro"],
  [".dark", "tema escuro"],
])("contraste AA em %s (%s)", (selector) => {
  const tokens = readTokens(css, selector);

  it.each(PAIRS)("%s sobre %s tem >= 4.5:1", (bg, fg) => {
    const cbg = parseOklch(tokens[bg] ?? "");
    const cfg = parseOklch(tokens[fg] ?? "");
    expect(cbg, `${bg} ausente ou não-oklch em ${selector}`).toBeTruthy();
    expect(cfg, `${fg} ausente ou não-oklch em ${selector}`).toBeTruthy();
    const ratio = contrastRatio(cbg!, cfg!);
    expect(
      ratio,
      `${selector} ${bg}/${fg} = ${ratio.toFixed(2)}:1 (WCAG AA exige 4.5:1)`,
    ).toBeGreaterThanOrEqual(4.5);
  });

  // Badges e selos pintam `bg-destructive` DENTRO de um card. Se o vermelho
  // ficar perto do card, o selo desaparece (WCAG 1.4.11, componentes).
  it("--destructive se distingue da superfície do card (>= 3:1)", () => {
    const card = parseOklch(tokens["--card"] ?? "")!;
    const dest = parseOklch(tokens["--destructive"] ?? "")!;
    const ratio = contrastRatio(card, dest);
    expect(ratio, `card/destructive = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
  });
});
