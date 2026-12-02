import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Lint estático da configuração do Supabase — roda offline.
 *
 * Existe por causa de um achado real: a edge function `migrate-helper` ficou
 * no repositório com `verify_jwt = false` (ou seja, chamável por qualquer um na
 * internet), protegida apenas por uma `ACCESS_KEY` COMITADA no próprio
 * arquivo, e com uma ação `?action=credentials` que devolvia
 * `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_DB_URL` em texto puro. A service_role
 * ignora RLS por completo: era acesso total ao banco para quem lesse o repo.
 *
 * O cabeçalho do arquivo dizia "Após a migração, remova esta função" — e ela
 * ficou. Porta temporária esquecida é padrão comum o bastante para merecer um
 * teste permanente.
 */

const RAIZ = join(import.meta.dirname, "..", "..", "supabase");
const FUNCTIONS = join(RAIZ, "functions");

function arquivosDeFuncoes(): { caminho: string; conteudo: string }[] {
  if (!existsSync(FUNCTIONS)) return [];
  const saida: { caminho: string; conteudo: string }[] = [];
  const andar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const p = join(dir, nome);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(ts|js|tsx|mjs)$/.test(nome))
        saida.push({ caminho: p.replace(RAIZ, "supabase"), conteudo: readFileSync(p, "utf8") });
    }
  };
  andar(FUNCTIONS);
  return saida;
}

const FUNCOES = arquivosDeFuncoes();
const CONFIG = existsSync(join(RAIZ, "config.toml"))
  ? readFileSync(join(RAIZ, "config.toml"), "utf8")
  : "";

describe("config.toml do Supabase", () => {
  it("nenhuma edge function dispensa verificação de JWT", () => {
    // `verify_jwt = false` abre a função para a internet inteira. Se alguma
    // função precisar disso (webhook de terceiro), ela tem de validar
    // assinatura própria — e este teste deve ser revisto junto, de propósito.
    expect(CONFIG).not.toMatch(/verify_jwt\s*=\s*false/i);
  });
});

describe("edge functions", () => {
  it("nenhuma devolve a service_role ou a URL do banco na resposta", () => {
    for (const { caminho, conteudo } of FUNCOES) {
      expect(
        conteudo,
        `${caminho} referencia SUPABASE_SERVICE_ROLE_KEY — essa chave ignora RLS e jamais pode sair numa resposta`,
      ).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
      expect(conteudo, `${caminho} referencia SUPABASE_DB_URL`).not.toMatch(/SUPABASE_DB_URL/);
    }
  });

  it("nenhuma usa segredo fixo no código como autenticação", () => {
    for (const { caminho, conteudo } of FUNCOES) {
      // Hex longo literal em edge function é, na prática, sempre uma chave.
      expect(conteudo, `${caminho} tem o que parece um segredo fixo no código`).not.toMatch(
        /["'][0-9a-f]{32,}["']/i,
      );
    }
  });

  it("nenhuma libera CORS para qualquer origem junto com autenticação por header", () => {
    for (const { caminho, conteudo } of FUNCOES) {
      const corsAberto = /Access-Control-Allow-Origin["']?\s*:\s*["']\*["']/.test(conteudo);
      const authPorHeader = /x-access-key|x-api-key|x-secret/i.test(conteudo);
      expect(
        corsAberto && authPorHeader,
        `${caminho} combina CORS "*" com autenticação por header: qualquer página pode chamar`,
      ).toBe(false);
    }
  });
});
