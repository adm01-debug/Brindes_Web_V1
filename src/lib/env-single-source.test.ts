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
 *
 * Este teste nasceu na branch `claude/resgate-stash-form-validation-261210`
 * apontando para `lib/supabase-env.ts`, que não existe mais: a fonte única hoje
 * é `integrations/supabase/env.server.ts`. A lista de permitidos acompanha isso.
 */
const PERMITIDOS = new Set([
  // A fonte única da resolução no servidor.
  "integrations/supabase/env.server.ts",
  // O cliente do navegador tem a própria resolução (mesma precedência).
  "integrations/supabase/client.ts",
  // service_role é segredo: NUNCA pode ser embutida no bundle, então aqui
  // `process.env` é o certo.
  "integrations/supabase/client.server.ts",
  // OAuth nativo do Google: roda nos dois runtimes e prefere as `VITE_*`.
  "lib/google-oauth.ts",
  // Origem do Supabase para CSP/middleware: prefere a `VITE_*`.
  "routes/__root.tsx",
  // Teste de contrato: lê o ambiente para decidir se pula.
  "lib/rls-contract.test.ts",
  "lib/preload-contract.test.ts",
  "lib/env-single-source.test.ts",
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

    expect(
      infratores,
      "use serverSupabaseUrl/serverSupabaseKey de @/integrations/supabase/env.server",
    ).toEqual([]);
  });

  it("a chave de serviço não é lida por import.meta.env (seria embutida no bundle)", () => {
    const raiz = resolve(process.cwd(), "src");
    const vazando = arquivos(raiz)
      .filter((p) => /import\.meta\.env\.[A-Z_]*SERVICE_ROLE/.test(readFileSync(p, "utf8")))
      .map((p) => p.slice(raiz.length + 1));
    expect(vazando, "service_role no bundle do cliente é vazamento de segredo").toEqual([]);
  });
});
