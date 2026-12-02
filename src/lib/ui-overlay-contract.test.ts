import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * Remove comentários antes de afirmar ausência de algo. Sem isso o teste casa
 * com o comentário que EXPLICA por que aquilo não deve ser usado — um falso
 * positivo que já me custou tempo duas vezes.
 */
const code = (p: string) =>
  read(p)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

/** Região de chaves balanceadas a partir de `from`. */
const blockAt = (src: string, from: number): string => {
  let depth = 0;
  for (let i = src.indexOf("{", from); i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return src.slice(from, i + 1);
    }
  }
  return src.slice(from);
};
const zOf = (src: string, re: RegExp): number => {
  const m = re.exec(src);
  if (!m) throw new Error("z-index não encontrado");
  return Number(m[1]);
};

describe("pilha das barras flutuantes", () => {
  const cookie = read("src/components/cookie-consent.tsx");
  const compare = read("src/components/compare-bar.tsx");
  const back = read("src/components/back-to-top.tsx");

  it("o banner de cookies fica acima das barras flutuantes", () => {
    // Se uma barra cobrir o banner, o usuário não alcança "Entendi" e o
    // consentimento nunca é dado — fica preso num loop de banner.
    const zBanner = zOf(cookie, /bottom-0 z-(\d+)/);
    const zCompare = zOf(compare, /fixed inset-x-0 z-(\d+)/);
    const zBack = zOf(back, /fixed right-6 z-(\d+)/);
    expect(zBanner).toBeGreaterThan(zCompare);
    expect(zBanner).toBeGreaterThan(zBack);
  });

  it("a CompareBar não intercepta cliques fora do pill", () => {
    // O wrapper ocupa a largura toda da tela; sem pointer-events-none ele
    // engole cliques numa faixa inteira.
    expect(compare).toMatch(/pointer-events-none fixed inset-x-0/);
    expect(compare).toMatch(/pointer-events-auto flex items-center/);
  });

  it("as duas barras sobem quando o banner está visível", () => {
    for (const src of [compare, back]) {
      expect(src).toContain("useCookieBannerVisible");
      expect(src).toMatch(/bannerVisible \? "bottom-/);
    }
  });
});

describe("navegação principal", () => {
  const header = read("src/components/site-header.tsx");

  it("desktop e mobile leem a MESMA lista de links", () => {
    expect(header).toContain("const NAV_LINKS = [");
    // Duas iterações: uma no <nav> desktop, outra dentro do Sheet.
    expect(header.match(/NAV_LINKS\.map/g)?.length).toBe(2);
  });

  it("existe gatilho de menu no mobile", () => {
    expect(header).toContain('aria-label="Abrir menu"');
    expect(header).toMatch(/className="md:hidden"/);
    // side="left" explícito: o default do Sheet é "right".
    expect(header).toContain('side="left"');
    // SheetContent é Radix Dialog: sem Title o console reclama e o leitor de
    // tela anuncia o diálogo sem nome.
    expect(header).toContain("SheetTitle");
  });

  it("não monta o menu via useIsMobile (quebraria no SSR)", () => {
    // O hook devolve false no servidor: o mobile ficaria sem menu até hidratar.
    // Checa IMPORT e CHAMADA, não a palavra (o comentário do arquivo a cita).
    expect(code("src/components/site-header.tsx")).not.toMatch(/useIsMobile\s*\(/);
    expect(code("src/components/site-header.tsx")).not.toMatch(/import[^;]*use-mobile/);
  });
});

describe("prefetch de rotas", () => {
  const router = read("src/router.tsx");

  it("defaultPreload está ligado e sem staleTime zerado", () => {
    expect(router).toContain('defaultPreload: "intent"');
    // staleTime 0 remarcaria a rota como obsoleta a cada hover.
    expect(code("src/router.tsx")).not.toMatch(/defaultPreloadStaleTime:\s*0/);
  });

  it("toda query de rota pública declara staleTime", () => {
    // Com prefetch no hover, uma query sem staleTime refaz a consulta
    // Supabase a cada passagem do mouse numa grade de cards.
    const dirs = ["src/routes", "src/lib"];
    const offenders: string[] = [];
    for (const dir of dirs) {
      for (const f of readdirSync(resolve(process.cwd(), dir))) {
        if (!/\.(ts|tsx)$/.test(f) || f.includes(".test.")) continue;
        const src = read(`${dir}/${f}`);
        let idx = src.indexOf("queryOptions({");
        while (idx !== -1) {
          // Bloco por chaves balanceadas: `staleTime` pode vir depois do
          // `queryFn`, e cortar no `queryFn` daria falso positivo.
          if (!blockAt(src, idx).includes("staleTime")) offenders.push(`${dir}/${f}`);
          idx = src.indexOf("queryOptions({", idx + 1);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
