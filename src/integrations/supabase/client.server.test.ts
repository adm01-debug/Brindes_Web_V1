import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * A chave administrativa do Supabase tem dois nomes possíveis em produção.
 *
 * `SUPABASE_SERVICE_ROLE_KEY` é a chave *legacy* (`eyJ...`), que só pode ser
 * revogada no painel junto com todas as outras — e revogá-la derruba também a
 * `anon` embutida no bundle. `SUPABASE_SECRET_KEY` (`sb_secret_...`) é a chave
 * moderna, rotacionável sem tocar no código.
 *
 * Ler apenas a legacy significava que rotacionar a chave exigia um deploy
 * casado. Se alguém voltar a remover a preferência, este teste acusa.
 */
const RAIZ = resolve(__dirname, "../../..");
const FONTE = readFileSync(join(RAIZ, "src/integrations/supabase/client.server.ts"), "utf8");

describe("chave administrativa do Supabase", () => {
  it("prefere a chave moderna e mantém a legacy como fallback", () => {
    expect(FONTE).toContain("process.env.SUPABASE_SECRET_KEY");
    const leitura = FONTE.match(/const\s+SUPABASE_SERVICE_ROLE_KEY\s*=\s*([\s\S]{0,120}?);/);
    expect(leitura, "leitura da chave administrativa não encontrada").not.toBeNull();
    const corpo = leitura![1].replace(/\s+/g, " ");
    expect(corpo, "a chave moderna precisa vir antes da legacy").toMatch(
      /SUPABASE_SECRET_KEY\s*\|\|\s*process\.env\.SUPABASE_SERVICE_ROLE_KEY/,
    );
  });

  it("nenhuma rota de servidor lê a chave administrativa direto do ambiente", () => {
    // Quem precisa de acesso sem RLS usa `supabaseAdmin`; ler a variável à mão
    // espalha a decisão de qual chave usar e recria o problema acima.
    const fora = FONTE.replace(/^[\s\S]*function createSupabaseAdminClient[\s\S]*$/m, "");
    expect(fora).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(fora).not.toContain("SUPABASE_SECRET_KEY");
  });
});
