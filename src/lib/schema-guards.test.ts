import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Lint estático das migrations — roda sem banco.
 *
 * Existe por causa de uma regressão real: a trigger
 * `companies_guard_owner_update` nasceu bloqueando status, rejection_reason,
 * owner_id e slug; uma migration posterior adicionou as colunas `plan` e
 * `featured_until` (que são o que o ranking público usa para colocar a empresa
 * no topo) e ninguém estendeu a guarda. O dono de uma empresa aprovada podia
 * se auto-promover a premium com um único UPDATE.
 *
 * O teste de RLS de verdade (`rls-contract.test.ts`) bate no PostgREST e só
 * roda com o backend de pé. Este aqui lê o SQL versionado, então pega a classe
 * de bug "coluna sensível adicionada depois, guarda esquecida" no commit em que
 * ela acontece — que é quando custa barato.
 */

const DIR = join(import.meta.dirname, "..", "..", "supabase", "migrations");

/** Migrations na ordem em que o Postgres as aplica (nome = timestamp). */
function sqlConcatenado(): string {
  const arquivos = readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  expect(arquivos.length, "nenhuma migration encontrada").toBeGreaterThan(0);
  return arquivos.map((f) => readFileSync(join(DIR, f), "utf8")).join("\n");
}

/**
 * Corpo da ÚLTIMA definição da função — é ela que vale no banco, já que as
 * anteriores foram substituídas por CREATE OR REPLACE.
 */
function corpoDaUltimaDefinicao(sql: string, fn: string): string {
  const re = new RegExp(
    String.raw`CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.` +
      fn +
      String.raw`\s*\([^)]*\)([\s\S]*?)\$\$;`,
    "gi",
  );
  const todas = [...sql.matchAll(re)];
  expect(todas.length, `função ${fn} não encontrada nas migrations`).toBeGreaterThan(0);
  return todas[todas.length - 1][1];
}

const SQL = sqlConcatenado();

describe("guardas de UPDATE nas migrations", () => {
  const CASOS = [
    {
      fn: "companies_guard_owner_update",
      colunas: ["status", "rejection_reason", "owner_id", "slug", "plan", "featured_until"],
      porque:
        "plan e featured_until decidem o ranking público (home-queries, /empresas, selos de plano): sem guarda, o dono compra destaque de graça",
    },
    {
      fn: "products_guard_owner_update",
      colunas: [
        "moderation_status",
        "moderation_reason",
        "moderated_by",
        "moderated_at",
        "company_id",
      ],
      porque: "deixariam o dono aprovar o próprio produto ou movê-lo para outra empresa",
    },
  ];

  for (const caso of CASOS) {
    describe(caso.fn, () => {
      const corpo = corpoDaUltimaDefinicao(SQL, caso.fn);

      it("só libera quem é admin", () => {
        expect(corpo).toMatch(/has_role\(\s*auth\.uid\(\)\s*,\s*'admin'\s*\)/);
      });

      it.each(caso.colunas)("bloqueia alteração de %s", (coluna) => {
        const re = new RegExp(
          String.raw`NEW\.` + coluna + String.raw`\s+IS\s+DISTINCT\s+FROM\s+OLD\.` + coluna,
          "i",
        );
        expect(
          corpo,
          `${caso.fn} não protege "${coluna}". ${caso.porque}. Adicione o IF ... RAISE EXCEPTION numa migration nova.`,
        ).toMatch(re);
      });

      it("roda como SECURITY DEFINER com search_path fixo", () => {
        expect(corpo).toMatch(/SECURITY\s+DEFINER/i);
        expect(corpo).toMatch(/SET\s+search_path\s*=\s*public/i);
      });
    });
  }
});

describe("handle_new_user — geração do slug da empresa", () => {
  const corpo = corpoDaUltimaDefinicao(SQL, "handle_new_user");

  /**
   * O bug: `lower(regexp_replace(unaccent_safe(nome), '[^a-z0-9]+', '-', 'g'))`.
   * A classe `[^a-z0-9]` não inclui maiúsculas, então com o `lower()` por fora
   * toda maiúscula era tratada como separador e apagada — "Brindes ABC" virava
   * "rindes" e "ACME" virava "empresa". O slug é a URL pública da empresa.
   */
  it("minuscula ANTES de aplicar a classe [^a-z0-9]", () => {
    expect(
      corpo,
      "o lower() tem de ficar DENTRO do regexp_replace; por fora, maiúsculas são apagadas do slug",
    ).toMatch(/regexp_replace\(\s*lower\(/i);
  });

  it("não volta ao padrão quebrado de lower() por fora", () => {
    expect(corpo).not.toMatch(/lower\(\s*regexp_replace\(/i);
  });

  it("trata colisão de slug no INSERT, não num SELECT antes dele", () => {
    // `WHILE EXISTS (SELECT ...)` antes do INSERT é corrida: dois cadastros
    // simultâneos passam os dois e o segundo derruba o signup.
    expect(corpo).toMatch(/EXCEPTION\s+WHEN\s+unique_violation/i);
  });

  it("tem limite de tentativas para não girar para sempre", () => {
    expect(corpo).toMatch(/counter\s*>\s*\d+/);
  });
});

describe("buckets de storage", () => {
  /**
   * Regressão real: 40 policies em storage.objects referenciavam buckets por
   * nome e o código subia arquivo em três deles, mas nenhuma migration criava
   * bucket algum. Num banco novo o schema sobe "sem erro" e todo upload falha.
   */
  const referenciados = [
    ...new Set(
      [...SQL.matchAll(/bucket_id\s*=\s*'([a-z0-9-]+)'/gi)].map((m) => m[1].toLowerCase()),
    ),
  ];

  it("há buckets referenciados por policy", () => {
    expect(referenciados.length).toBeGreaterThan(0);
  });

  it.each(referenciados)("bucket %s é criado por alguma migration", (bucket) => {
    const re = new RegExp(String.raw`'` + bucket + String.raw`'`, "i");
    const criaBuckets = /INSERT\s+INTO\s+storage\.buckets[\s\S]*?;/gi;
    const inserts = [...SQL.matchAll(criaBuckets)].map((m) => m[0]).join("\n");
    expect(
      inserts,
      `o bucket "${bucket}" é usado em policy/código mas nenhuma migration o cria — todo upload nele falha num banco novo`,
    ).toMatch(re);
  });

  it("nenhum bucket é público (as imagens são servidas pelo proxy /i assinado)", () => {
    const inserts = [...SQL.matchAll(/INSERT\s+INTO\s+storage\.buckets[\s\S]*?;/gi)]
      .map((m) => m[0])
      .join("\n");
    expect(inserts).not.toMatch(/,\s*true\s*,/);
  });
});

describe("RLS habilitada em toda tabela de public", () => {
  const criadas = [
    ...SQL.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?"?([a-z_]+)"?/gi),
  ].map((m) => m[1].toLowerCase());
  const tabelas = [...new Set(criadas)];

  it("há tabelas para verificar", () => {
    expect(tabelas.length).toBeGreaterThan(10);
  });

  it.each(tabelas)("%s tem ENABLE ROW LEVEL SECURITY", (t) => {
    const re = new RegExp(
      String.raw`ALTER\s+TABLE\s+(?:public\.)?"?` +
        t +
        String.raw`"?\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY`,
      "i",
    );
    expect(SQL, `tabela "${t}" criada sem RLS habilitada`).toMatch(re);
  });
});
