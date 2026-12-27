import { beforeAll, describe, expect, it } from "vitest";
import { appDisponivel, SERVER_BASE, SERVIDOR_AUSENTE } from "./contract-test-server";

const BASE = SERVER_BASE;

/**
 * Regressão crítica: um erro lançado durante o SSR (ex.: hook exigindo
 * contexto indisponível no servidor) faz o React abortar a árvore e trocar
 * para client-rendering. O HTML fica sem conteúdo indexável, mas a resposta
 * ainda é 200 — falha silenciosa. Este gate detecta o marcador do React.
 */

const ROUTES = [
  "/",
  "/empresas",
  "/categorias",
  "/buscar",
  "/ofertas",
  "/inusitados",
  "/brindes-por-evento",
  "/brindes-por-publico-alvo",
  "/tipos-de-brinde",
];

/**
 * A trilha visual sozinha não vira rich result: o `BreadcrumbList` precisa
 * sair no HTML do servidor. Estes três não tinham JSON-LD nenhum em `head()`
 * antes de a trilha passar a declará-lo.
 */
const ROTAS_COM_TRILHA = ["/planos", "/blog", "/datas-comemorativas", "/ideias", "/categorias"];

// Contrato HTTP: sem o app no ar o erro precisa dizer isso, nao "ECONNREFUSED".
beforeAll(async () => {
  if (!(await appDisponivel())) throw new Error(SERVIDOR_AUSENTE);
});

describe("JSON-LD da trilha de navegação", () => {
  for (const route of ROTAS_COM_TRILHA) {
    it(`${route} declara BreadcrumbList no HTML do servidor`, async () => {
      const html = await (await fetch(`${BASE}${route}`)).text();
      // O script sai com `nonce` (CSP), então o atributo não pode ser literal.
      const blocos = [
        ...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
      ]
        .map((m) => m[1])
        .filter((b) => b.includes("BreadcrumbList"));
      expect(blocos.length).toBeGreaterThan(0);
      const trilha = JSON.parse(blocos[0]!) as {
        itemListElement: Array<{ position: number; name: string }>;
      };
      expect(trilha.itemListElement[0].name).toBe("Início");
      expect(trilha.itemListElement.at(-1)!.name.trim().length).toBeGreaterThan(0);
    }, 20_000);
  }
});

describe("Integridade do SSR", () => {
  for (const route of ROUTES) {
    it(`${route} renderiza no servidor sem cair para client-rendering`, async () => {
      const res = await fetch(`${BASE}${route}`);
      expect(res.status).toBe(200);
      const html = await res.text();

      expect(html).not.toContain("Switched to client rendering");
      // <!--$!--> é o marcador de boundary de suspense em estado de erro.
      expect(html).not.toContain("<!--$!-->");
      // Conteúdo real precisa existir no HTML entregue ao crawler.
      expect(/<h1[\s>]/.test(html)).toBe(true);
      expect(html).toContain("</main>");
    }, 20_000);
  }
});
