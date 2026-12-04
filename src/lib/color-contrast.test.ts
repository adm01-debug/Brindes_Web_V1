import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { contrastRatio, parseOklch, readTokens } from "./color-contrast";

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
];

describe("conversão oklch", () => {
  it("bate com valores conhecidos", () => {
    const white = parseOklch("oklch(1 0 0)")!;
    const black = parseOklch("oklch(0 0 0)")!;
    // Branco sobre preto é o contraste máximo da especificação: 21:1.
    expect(contrastRatio(white, black)).toBeCloseTo(21, 1);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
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
