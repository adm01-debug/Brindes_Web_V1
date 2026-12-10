import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Trava a classe de defeito mais custosa já encontrada neste projeto.
 *
 * Rotas de servidor liam `process.env.SUPABASE_URL` /
 * `SUPABASE_PUBLISHABLE_KEY`, que NÃO existem no runtime de produção — só as
 * `VITE_*` chegam lá, embutidas no bundle. O resultado: sitemaps vazios no site
 * publicado (32 URLs local, 0 em produção), `/api/public/health` reportando
 * "db: down" para sempre, relatórios de CSP e Web Vitals nunca gravados, imagem
 * OG sempre em placeholder, e o middleware do carrinho persistente lançando em
 * toda chamada. Nada disso aparecia no navegador, porque as páginas usam o
 * cliente compartilhado, que já resolvia certo.
 */
const PERMITIDOS = new Set([
  // A fonte única da resolução.
  "lib/supabase-env.ts",
  // O cliente compartilhado tem a própria resolução (igual), de antes.
  "integrations/supabase/client.ts",
  // service_role é segredo: NUNCA pode ser embutida no bundle, então aqui
  // `process.env` é o certo.
  "integrations/supabase/client.server.ts",
  // Teste de contrato: lê o ambiente para decidir se pula.
  "lib/rls-contract.test.ts",
  "lib/supabase-env.test.ts",
]);

function arquivos(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) arquivos(p, acc);
    else if (/\.(ts|tsx)$/.test(nome)) acc.push(p);
  }
  return acc;
}

describe("credenciais públicas do Supabase", () => {
  it("ninguém lê process.env.SUPABASE_URL/PUBLISHABLE_KEY fora da fonte única", () => {
    const raiz = resolve(process.cwd(), "src");
    const infratores = arquivos(raiz)
      .filter((p) => !PERMITIDOS.has(p.slice(raiz.length + 1).replace(/\\/g, "/")))
      .filter((p) => /process\.env\.SUPABASE_(URL|PUBLISHABLE_KEY)/.test(readFileSync(p, "utf8")))
      .map((p) => p.slice(raiz.length + 1));

    expect(infratores, "use supabasePublicEnv() de @/lib/supabase-env").toEqual([]);
  });

  it("a chave de serviço não é lida por import.meta.env (seria embutida no bundle)", () => {
    const raiz = resolve(process.cwd(), "src");
    const vazando = arquivos(raiz)
      .filter((p) => /import\.meta\.env\.[A-Z_]*SERVICE_ROLE/.test(readFileSync(p, "utf8")))
      .map((p) => p.slice(raiz.length + 1));
    expect(vazando, "service_role no bundle do cliente é vazamento de segredo").toEqual([]);
  });
});
