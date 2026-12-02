import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Contrato de acessibilidade verificável estaticamente — roda offline.
 *
 * O `__root.tsx` renderiza o link "Pular para o conteúdo" apontando para
 * `#conteudo`. Ele é o mecanismo de WCAG 2.4.1 (Bypass Blocks): quem navega por
 * teclado ou leitor de tela usa esse link para não percorrer o cabeçalho e o
 * menu inteiros em cada página.
 *
 * O link estava quebrado em 14 das rotas públicas, que renderizavam `<main>`
 * sem o `id`. Um link de pular para âncora inexistente é pior que não ter
 * link: ele consome o primeiro Tab e não leva a lugar nenhum.
 */

const ROTAS = join(import.meta.dirname, "..", "routes");

function arquivosDeRota(dir: string, prefixo = ""): { nome: string; conteudo: string }[] {
  const saida: { nome: string; conteudo: string }[] = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    if (entrada.isDirectory()) {
      saida.push(...arquivosDeRota(join(dir, entrada.name), `${prefixo}${entrada.name}/`));
    } else if (entrada.name.endsWith(".tsx") && entrada.name !== "__root.tsx") {
      saida.push({
        nome: prefixo + entrada.name,
        conteudo: readFileSync(join(dir, entrada.name), "utf8"),
      });
    }
  }
  return saida;
}

const ARQUIVOS = arquivosDeRota(ROTAS);
const COM_MAIN = ARQUIVOS.filter((a) => a.conteudo.includes("<main"));

describe("link 'Pular para o conteúdo'", () => {
  it("o __root ainda aponta para #conteudo (se mudar, este teste precisa mudar junto)", () => {
    const root = readFileSync(join(ROTAS, "__root.tsx"), "utf8");
    expect(root).toContain('href="#conteudo"');
  });

  it("há rotas com <main> para verificar", () => {
    expect(COM_MAIN.length).toBeGreaterThan(10);
  });

  it.each(COM_MAIN.map((a) => a.nome))('%s dá ao <main> o id="conteudo"', (nome) => {
    const arquivo = COM_MAIN.find((a) => a.nome === nome)!;
    expect(
      arquivo.conteudo,
      `${nome} renderiza <main> sem id="conteudo": o link de pular do __root não tem destino nesta página`,
    ).toContain('id="conteudo"');
  });
});

describe("shell das páginas públicas", () => {
  /**
   * Seis páginas institucionais (/sobre, /como-funciona, /contato, /faq,
   * /privacidade, /termos) renderizavam apenas `<main>`: sem cabeçalho e sem
   * rodapé. Quem chegava nelas pela busca do Google ficava num beco sem saída
   * — nenhum caminho para o catálogo, para as empresas ou para o orçamento.
   *
   * Rotas sob `_authenticated` ficam fora: o painel tem layout próprio, com
   * navegação lateral.
   */
  const PUBLICAS_COM_MAIN = COM_MAIN.filter((a) => !a.nome.startsWith("_authenticated/"));

  it("há páginas públicas para verificar", () => {
    expect(PUBLICAS_COM_MAIN.length).toBeGreaterThan(10);
  });

  it.each(PUBLICAS_COM_MAIN.map((a) => a.nome))("%s renderiza cabeçalho e rodapé", (nome) => {
    const arquivo = PUBLICAS_COM_MAIN.find((a) => a.nome === nome)!;
    expect(arquivo.conteudo, `${nome} sem SiteHeader: página pública sem navegação`).toContain(
      "SiteHeader",
    );
    expect(arquivo.conteudo, `${nome} sem SiteFooter`).toContain("SiteFooter");
  });
});

describe("vitrines de faceta paginadas", () => {
  /**
   * `/tipos-de-brinde/$slug` tinha ficado sem paginação enquanto as outras três
   * vitrines do mesmo componente já tinham. O `FacetTermPage` renderizava os
   * botões Anterior/Próxima, mas a rota não validava o `?page=` nem passava a
   * prop — então clicar em "Próxima" trocava a URL e a lista continuava igual,
   * e todo produto além do primeiro lote ficava inalcançável por aquela
   * vitrine, inclusive para o buscador.
   */
  const ROTAS_DE_FACETA = ARQUIVOS.filter((a) => a.conteudo.includes("<FacetTermPage"));

  it("há rotas de vitrine para verificar", () => {
    expect(ROTAS_DE_FACETA.length).toBeGreaterThanOrEqual(4);
  });

  it.each(ROTAS_DE_FACETA.map((a) => a.nome))("%s valida ?page= e repassa a página", (nome) => {
    const arquivo = ROTAS_DE_FACETA.find((a) => a.nome === nome)!;
    expect(arquivo.conteudo, `${nome} não valida o search param page`).toContain("validateSearch");
    expect(arquivo.conteudo, `${nome} não declara loaderDeps com a página`).toContain("loaderDeps");
    expect(arquivo.conteudo, `${nome} não repassa page ao FacetTermPage`).toMatch(/page=\{/);
  });
});
