import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { resolveFacetIcon } from "@/lib/facet-icons";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

/**
 * `facet_terms.icon` existia no schema, era lida por `facet-queries.ts` e
 * tipada em `facets.ts` — e nenhum componente renderizava. As duas telas que
 * exibem termos são compartilhadas (`FacetHubPage` para os quatro hubs,
 * `FacetTermPage` para as vitrines), então basta exigir o ícone nelas: uma rota
 * nova que use os componentes herda o comportamento.
 *
 * A outra metade do mesmo trabalho parcial: sem tela de admin ninguém consegue
 * gravar o valor, e a coluna fica 100% nula para sempre. Este teste exige que a
 * rota de gestão exista, esteja no menu e escreva `facet_terms`.
 */
describe("ícone do termo de faceta", () => {
  it("o hub e a vitrine renderizam o ícone gravado", () => {
    const hub = read("src/components/facet-hub-page.tsx");
    expect(hub).toMatch(/import \{ FacetTermIcon \} from/);
    expect(hub).toMatch(/<FacetTermIcon icon=\{term\.icon\}/);

    const vitrine = read("src/components/facet-term-page.tsx");
    expect(vitrine).toMatch(/import \{ FacetTermIcon \} from/);
    expect(vitrine).toMatch(/<FacetTermIcon icon=\{term\.icon\}/);
  });

  it("as rotas de hub e de vitrine passam pelos componentes compartilhados", () => {
    // Se uma rota passar a montar a lista por conta própria, o ícone some dela
    // sem nenhum teste falhar. Aqui as dez rotas de faceta são conferidas.
    const hubs = [
      "src/routes/tipos-de-brinde.index.tsx",
      "src/routes/brindes-por-evento.index.tsx",
      "src/routes/brindes-por-publico-alvo.index.tsx",
      "src/routes/brindes-por-data.index.tsx",
    ];
    for (const arquivo of hubs) {
      expect(read(arquivo), `${arquivo} não usa FacetHubPage`).toMatch(/<FacetHubPage/);
    }

    const vitrines = [
      "src/routes/tipos-de-brinde.$slug.tsx",
      "src/routes/brindes-por-evento.$slug.tsx",
      "src/routes/brindes-por-publico-alvo.$slug.tsx",
      "src/routes/brindes-por-data.$slug.tsx",
    ];
    for (const arquivo of vitrines) {
      expect(read(arquivo), `${arquivo} não usa FacetTermPage`).toMatch(/<FacetTermPage/);
    }
  });

  it("a tela do admin recusa nome de ícone que o mapa não conhece", () => {
    // O campo é texto livre. Antes desta checagem, "cofee" era gravado e o termo
    // caía no ícone neutro para sempre — sem erro, sem aviso, sem como descobrir.
    const admin = read("src/routes/_authenticated/painel.admin.facetas.tsx");
    expect(admin).toMatch(/import \{ resolveFacetIcon \} from "@\/lib\/facet-icons"/);
    expect(admin).toMatch(/if \(iconRaw && !resolveFacetIcon\(iconRaw\)\)/);
  });

  it("a tela do admin grava icon, description, SEO, ordem e ativo", () => {
    const admin = read("src/routes/_authenticated/painel.admin.facetas.tsx");
    for (const campo of ["icon", "description", "seo_title", "seo_description", "sort_order"]) {
      expect(admin, `campo ${campo} não é gravado`).toMatch(new RegExp(`${campo}:`));
    }
    expect(admin).toMatch(/\.from\("facet_terms"\)/);
    expect(admin).toMatch(
      /\.from\("facet_terms"\)\s*\.update|\.from\("facet_terms"\)\n?\s*\.insert/,
    );
  });

  it("a tela do admin está registrada no menu do painel", () => {
    const painel = read("src/routes/_authenticated/painel.tsx");
    expect(painel).toMatch(/to: "\/painel\/admin\/facetas"/);
  });

  it("editar um termo não troca o slug já indexado", () => {
    const admin = read("src/routes/_authenticated/painel.admin.facetas.tsx");
    // O slug é a URL pública da vitrine: trocá-lo no update quebraria todo link
    // interno e o resultado já indexado no buscador.
    expect(admin).toMatch(/slug: initial\.slug/);
  });
  it("resolve todo ícone já gravado no banco de produção", () => {
    // Valores lidos de `facet_terms.icon` em 13/12/2026: 28 dos 50 termos já
    // tinham ícone gravado e nenhuma tela o exibia. Se um deles sair do mapa, o
    // termo volta a mostrar o ícone neutro e o trabalho fica pela metade de novo.
    const gravados = [
      "sparkles",
      "tag",
      "flower",
      "baby",
      "heart",
      "handshake",
      "hard-hat",
      "user",
      "flame",
      "gift",
      "egg",
      "book-open",
      "Heart",
      "PartyPopper",
      "Presentation",
      "BookOpen",
      "Store",
      "GraduationCap",
      "Mic",
      "Plane",
      "Users",
      "HeartHandshake",
      "Briefcase",
      "Sparkles",
      "Armchair",
      "ToyBrick",
      "Zap",
      "PawPrint",
    ];
    for (const nome of gravados) {
      expect(resolveFacetIcon(nome), `ícone ${nome} não resolve`).not.toBeNull();
    }
  });

  it("normaliza caixa, hífen e espaço", () => {
    expect(resolveFacetIcon("hard-hat")).toBe(resolveFacetIcon("HardHat"));
    expect(resolveFacetIcon("book open")).toBe(resolveFacetIcon("BookOpen"));
  });

  it("nome desconhecido cai no ícone neutro em vez de virar texto no título", () => {
    expect(resolveFacetIcon("nao-existe")).toBeNull();
    const componente = read("src/components/facet-term-icon.tsx");
    expect(componente).toMatch(/resolveFacetIcon\(glyph\) \?\? Sparkles/);
  });
  it("resolve os ícones previstos para os termos de tipo", () => {
    // Os 12 termos do eixo "tipo" estão sem `icon` no banco. A migration de seed
    // usa estes nomes; se um sair do mapa o hub `/tipos-de-brinde` volta a
    // mostrar o ícone neutro em todos os cards.
    const tipos = [
      "Coffee",
      "Shirt",
      "PenTool",
      "GlassWater",
      "Backpack",
      "NotebookPen",
      "KeyRound",
      "BatteryCharging",
      "Utensils",
      "Umbrella",
      "Crown",
      "Leaf",
    ];
    for (const nome of tipos) {
      expect(resolveFacetIcon(nome), `ícone ${nome} não resolve`).not.toBeNull();
    }
  });
});
