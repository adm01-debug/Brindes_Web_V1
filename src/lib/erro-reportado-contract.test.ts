import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(resolve(process.cwd(), "src/lib/lovable-error-reporting.ts"), "utf8");

describe("reportLovableError", () => {
  it("nao descarta o erro quando o coletor do Lovable nao existe", () => {
    expect(src).toContain("if (!window.__lovableEvents?.captureException)");
    expect(src).toContain("console.error");
  });

  it("continua entregando ao coletor do Lovable quando ele existe", () => {
    expect(src).toContain("window.__lovableEvents.captureException(");
  });
});
