/**
 * Arquivos de SEO servidos pela origem.
 *
 * `robots.txt`, `opensearch.xml` e `security.txt` nasceram como estáticos em
 * `public/`, com o host escrito à mão. Arquivo estático não sabe onde está
 * hospedado: sobreviveu à migração do Lovable para o Vercel anunciando um
 * domínio que responde 500 — robots apontando para sitemap inexistente,
 * mecanismo de busca do navegador buscando no host morto e canal de reporte
 * de falha num endereço de e-mail impossível.
 *
 * Estes casos travam a única regra que importa: todo arquivo de SEO tem de
 * anunciar a MESMA origem do canonical e dos sitemaps.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { SITE_URL } from "./site-url";
import { appDisponivel, SERVER_BASE, SERVIDOR_AUSENTE } from "./contract-test-server";

const BASE = SERVER_BASE;

async function fetchText(path: string): Promise<{ status: number; text: string }> {
  const res = await fetch(`${BASE}${path}`, { headers: { "user-agent": "brindeshub-seo/1.0" } });
  return { status: res.status, text: await res.text() };
}

// Contrato HTTP: sem o app no ar o erro precisa dizer isso, nao "ECONNREFUSED".
beforeAll(async () => {
  if (!(await appDisponivel())) throw new Error(SERVIDOR_AUSENTE);
});

describe("arquivos de SEO anunciam a origem pública", () => {
  it("robots.txt aponta o sitemap para a origem do site", async () => {
    const robots = await fetchText("/robots.txt");
    expect(robots.status).toBe(200);
    expect(robots.text).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  }, 30_000);

  it("opensearch.xml usa URLs absolutas da origem do site", async () => {
    const os = await fetchText("/opensearch.xml");
    expect(os.status).toBe(200);
    expect(os.text).toContain("<OpenSearchDescription");
    const urls = [...os.text.matchAll(/>\s*(https?:\/\/[^<\s]+)\s*</g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url.startsWith(`${SITE_URL}/`), `${url} fora da origem`).toBe(true);
    }
  }, 30_000);

  it("security.txt serve o caminho canônico e o atalho com o mesmo conteúdo", async () => {
    const canonico = await fetchText("/.well-known/security.txt");
    const atalho = await fetchText("/security.txt");
    expect(canonico.status).toBe(200);
    expect(atalho.status).toBe(200);
    expect(canonico.text).toBe(atalho.text);
    expect(canonico.text).toContain(`Canonical: ${SITE_URL}/.well-known/security.txt`);
    expect(canonico.text).toContain("Contact: mailto:");
  }, 30_000);
});
