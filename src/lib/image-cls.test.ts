import { beforeAll, describe, expect, it } from "vitest";
import { appDisponivel, SERVER_BASE, SERVIDOR_AUSENTE } from "./contract-test-server";

const BASE = SERVER_BASE;

/**
 * Contrato de estabilidade visual (CLS).
 *
 * Toda <img> presente no HTML de SSR das rotas públicas precisa declarar
 * dimensões intrínsecas (width/height) e um `alt` explícito. Sem width/height
 * o navegador reserva 0px antes do download e o layout "pula" — o principal
 * gerador de CLS em catálogos com grade de imagens.
 */

const ROUTES = ["/", "/empresas", "/buscar", "/kits", "/comparar"];

const IMG_TAG = /<img\b[^>]*>/gi;

function attr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i"));
  return match ? match[1] : null;
}

async function fetchHtml(path: string): Promise<string> {
  const res = await fetch(`${BASE}${path}`, { headers: { accept: "text/html" } });
  expect(res.status, `${path} deve responder 200`).toBe(200);
  return await res.text();
}

// Contrato HTTP: sem o app no ar o erro precisa dizer isso, nao "ECONNREFUSED".
beforeAll(async () => {
  if (!(await appDisponivel())) throw new Error(SERVIDOR_AUSENTE);
});

describe("Contrato de CLS — imagens do SSR", () => {
  for (const route of ROUTES) {
    it(`${route} entrega imagens com dimensões e alt`, async () => {
      const html = await fetchHtml(route);
      const tags = html.match(IMG_TAG) ?? [];

      const semDimensao = tags.filter(
        (tag) => attr(tag, "width") === null || attr(tag, "height") === null,
      );
      expect(semDimensao, `imagens sem width/height em ${route}`).toEqual([]);

      const semAlt = tags.filter((tag) => attr(tag, "alt") === null);
      expect(semAlt, `imagens sem alt em ${route}`).toEqual([]);
    }, 20_000);
  }
});
