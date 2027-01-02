import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FACET_AXES, FACET_AXIS_HUB, FACET_AXIS_TERM_PATH } from "@/lib/facets";
import { companySchema } from "@/lib/schemas";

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
    String.raw`CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.` + fn + String.raw`[\s\S]*?END;`,
    "gi",
  );
  const todas = [...sql.matchAll(re)];
  expect(todas.length, `função ${fn} não encontrada nas migrations`).toBeGreaterThan(0);
  return todas[todas.length - 1][0];
}

/**
 * Trechos de SQL versionado, separados por `;` — comentários são removidos
 * antes, senão o `;` dentro de um comentário parte o comando ao meio.
 */
function comandos(sql: string): string[] {
  const semComentario = sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
  return semComentario
    .split(";")
    .map((c) => c.trim())
    .filter(Boolean);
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

describe("canal público de lead — INSERT de anon em leads sobrevive ao laço de revogação", () => {
  it("o último GRANT INSERT em leads vem depois do último REVOKE em anon", () => {
    const grant = SQL.lastIndexOf("GRANT INSERT ON public.leads TO anon");
    expect(
      grant,
      "nenhuma migration devolve INSERT em leads para anon: contato, amostra e orçamento voltam a dar 401",
    ).toBeGreaterThan(-1);
    // Só o laço que revoga em TABELA tira INSERT de anon de uma tabela. Revogar
    // EXECUTE de FUNÇÃO (`REVOKE ALL ON FUNCTION ... FROM anon`) não mexe em leads —
    // comparar com o último `FROM anon` do texto quebrava à toa quando uma migration
    // nova revogava função, e é isso que apagava a guarda.
    const lacoDeTabela = SQL.lastIndexOf(
      "REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon",
    );
    expect(grant).toBeGreaterThan(lacoDeTabela);
  });

  it("o laço que revoga escrita de anon não inclui leads", () => {
    const inicio = SQL.indexOf(
      "REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon",
    );
    expect(
      inicio,
      "a revogação em massa de anon sumiu das migrations — confira se ainda existe",
    ).toBeGreaterThan(-1);
    const laco = SQL.slice(Math.max(0, inicio - 1200), inicio);
    expect(
      laco,
      "o laço revoga INSERT de anon em TODA tabela de public, inclusive leads (o único INSERT anônimo direto). Exclua leads do SELECT do laço.",
    ).toMatch(/relname\s*<>\s*'leads'|relname\s*NOT\s+IN\s*\([^)]*'leads'/);
  });
});

describe("reenvio para análise (NEG-04) — a RPC precisa passar pela própria guarda", () => {
  const PARES = [
    {
      rpc: "request_product_remoderation",
      guarda: "products_guard_owner_update",
      status: "moderation_status",
    },
    {
      rpc: "request_company_remoderation",
      guarda: "companies_guard_owner_update",
      status: "status",
    },
  ];

  for (const { rpc, guarda, status } of PARES) {
    describe(rpc, () => {
      const corpoRpc = corpoDaUltimaDefinicao(SQL, rpc);
      const corpoGuarda = corpoDaUltimaDefinicao(SQL, guarda);

      it("marca a transação antes do UPDATE que a guarda bloqueia", () => {
        const marca = corpoRpc.search(
          /set_config\(\s*'app\.remoderacao'\s*,\s*'on'\s*,\s*true\s*\)/,
        );
        const update = corpoRpc.search(/UPDATE\s+public\./i);
        expect(
          marca,
          `${rpc} precisa de set_config('app.remoderacao','on',true) — sem isso a guarda recusa o reenvio e o rejeitado fica rejeitado para sempre`,
        ).toBeGreaterThan(-1);
        expect(update).toBeGreaterThan(-1);
        expect(marca).toBeLessThan(update);
      });

      it("só a transição rejected -> pending é aceita", () => {
        expect(corpoRpc).toMatch(new RegExp("v_status\\s*<>\\s*'rejected'", "i"));
        expect(corpoRpc).toMatch(new RegExp("SET\\s+" + status + "\\s*=\\s*'pending'", "i"));
      });

      it("a guarda abre a exceção exata, com a marca e sem trocar de empresa", () => {
        expect(corpoGuarda, `${guarda} não consulta a marca: o reenvio continua bloqueado`).toMatch(
          /current_setting\(\s*'app\.remoderacao'\s*,\s*true\s*\)\s*=\s*'on'/,
        );
        expect(corpoGuarda).toMatch(new RegExp("OLD\\." + status + "\\s*=\\s*'rejected'", "i"));
        expect(corpoGuarda).toMatch(new RegExp("NEW\\." + status + "\\s*=\\s*'pending'", "i"));
      });
    });
  }
});

describe("admin_set_user_role / admin_list_user_roles — gestão de papéis", () => {
  const corpoLista = corpoDaUltimaDefinicao(SQL, "admin_list_user_roles");
  const corpoSet = corpoDaUltimaDefinicao(SQL, "admin_set_user_role");

  it("admin_list_user_roles só libera quem é admin", () => {
    expect(corpoLista).toMatch(/has_role\(\s*auth\.uid\(\)\s*,\s*'admin'\s*\)/);
  });

  it("admin_set_user_role só libera quem é admin", () => {
    expect(corpoSet).toMatch(/has_role\(\s*auth\.uid\(\)\s*,\s*'admin'\s*\)/);
  });

  it("admin_set_user_role impede o admin de remover o próprio papel de admin (trava contra lockout)", () => {
    expect(corpoSet).toMatch(/_role\s*=\s*'admin'\s+AND\s+v_target\s*=\s*auth\.uid\(\)/);
  });

  it("admin_set_user_role grava em audit_log", () => {
    expect(corpoSet).toMatch(/INSERT\s+INTO\s+public\.audit_log/i);
  });

  it("as duas rodam como SECURITY DEFINER com search_path fixo", () => {
    for (const corpo of [corpoLista, corpoSet]) {
      expect(corpo).toMatch(/SECURITY\s+DEFINER/i);
      expect(corpo).toMatch(/SET\s+search_path\s*=\s*public/i);
    }
  });
});

describe("admin_storage_cleanup_queue_stats / admin_facet_counts_state — visibilidade de filas internas", () => {
  const corpoStorage = corpoDaUltimaDefinicao(SQL, "admin_storage_cleanup_queue_stats");
  const corpoFacets = corpoDaUltimaDefinicao(SQL, "admin_facet_counts_state");

  it("storage_cleanup_queue e facet_counts_state continuam sem policy para authenticated", () => {
    expect(SQL).toMatch(
      /CREATE POLICY "no direct access" ON public\.storage_cleanup_queue\s+FOR ALL TO authenticated USING \(false\)/,
    );
    expect(SQL).toMatch(/REVOKE ALL ON public\.facet_counts_state FROM anon, authenticated/);
  });

  it("as duas RPCs só liberam quem é admin", () => {
    for (const corpo of [corpoStorage, corpoFacets]) {
      expect(corpo).toMatch(/has_role\(\s*auth\.uid\(\)\s*,\s*'admin'\s*\)/);
    }
  });

  it("as duas rodam como SECURITY DEFINER com search_path fixo", () => {
    for (const corpo of [corpoStorage, corpoFacets]) {
      expect(corpo).toMatch(/SECURITY\s+DEFINER/i);
      expect(corpo).toMatch(/SET\s+search_path\s*=\s*public/i);
    }
  });
});

describe("get_admin_metrics_range / metrics_daily_snapshot — código morto removido", () => {
  it("get_admin_metrics_range: o DROP vem depois da última CREATE OR REPLACE", () => {
    const criado = SQL.lastIndexOf("CREATE OR REPLACE FUNCTION public.get_admin_metrics_range");
    const apagado = SQL.lastIndexOf(
      "DROP FUNCTION IF EXISTS public.get_admin_metrics_range(date, date)",
    );
    expect(criado, "função não foi criada em nenhuma migration").toBeGreaterThan(-1);
    expect(
      apagado,
      "DROP FUNCTION não encontrado — remova a função órfã numa migration",
    ).toBeGreaterThan(-1);
    expect(apagado).toBeGreaterThan(criado);
  });

  it("metrics_daily_snapshot(date): o DROP vem depois da última CREATE OR REPLACE", () => {
    const criado = SQL.lastIndexOf(
      "CREATE OR REPLACE FUNCTION public.metrics_daily_snapshot(_day DATE",
    );
    const apagado = SQL.lastIndexOf("DROP FUNCTION IF EXISTS public.metrics_daily_snapshot(date)");
    expect(criado, "função não foi criada em nenhuma migration").toBeGreaterThan(-1);
    expect(
      apagado,
      "DROP FUNCTION não encontrado — remova a função órfã numa migration",
    ).toBeGreaterThan(-1);
    expect(apagado).toBeGreaterThan(criado);
  });

  it("job metrics-daily-snapshot: o unschedule vem depois do último schedule", () => {
    const agendado = SQL.lastIndexOf("'metrics-daily-snapshot',");
    const desagendado = SQL.lastIndexOf(
      "WHERE jobname = 'metrics-daily-snapshot';\n  IF v_jobid IS NOT NULL THEN PERFORM cron.unschedule(v_jobid); END IF;",
    );
    expect(agendado, "job não foi agendado em nenhuma migration").toBeGreaterThan(-1);
    expect(desagendado, "unschedule condicional não encontrado").toBeGreaterThan(-1);
    expect(desagendado).toBeGreaterThan(agendado);
  });
});

describe("views_count — contador tem de andar junto com a linha inserida", () => {
  /**
   * O bug: `trg_product_views_increment` era AFTER INSERT e
   * `trg_product_views_dedupe` é BEFORE INSERT devolvendo NULL. Trigger BEFORE
   * que devolve NULL descarta a linha **sem abortar o comando** — e nenhum
   * AFTER daquela linha roda. O INSERT voltava como sucesso, o contador não
   * subia, e `products.views_count` virou histórico de tentativa: 5.231
   * marcados contra 3 linhas reais em `product_views`.
   *
   * A guarda é a ordem: incremento em BEFORE (senão o dedupe o anula) e o
   * dedupe antes dele por nome.
   */
  it("product_views_increment roda em BEFORE INSERT, não em AFTER", () => {
    const trigger = SQL.slice(SQL.lastIndexOf("CREATE TRIGGER trg_product_views_increment"));
    expect(trigger, "trigger do contador não encontrado").not.toBe("");
    expect(trigger.slice(0, 200)).toMatch(/BEFORE\s+INSERT/i);
    expect(trigger.slice(0, 200)).not.toMatch(/AFTER\s+INSERT/i);
  });

  it("o dedupe é executado antes do contador (ordem alfabética dos triggers)", () => {
    expect("trg_product_views_dedupe".localeCompare("trg_product_views_increment")).toBeLessThan(0);
  });

  it("a migration de correção recontou a partir de product_views", () => {
    expect(SQL).toMatch(
      /UPDATE\s+public\.products\s+p\s+SET\s+views_count\s*=\s*\(\s*SELECT\s+count\(\*\)\s+FROM\s+public\.product_views/i,
    );
  });
});

describe("metrics_daily — tabela removida depois de ficar sem escritor e sem leitor", () => {
  it("o DROP TABLE vem depois da última criação da tabela", () => {
    const criado = SQL.lastIndexOf("CREATE TABLE IF NOT EXISTS public.metrics_daily");
    const apagado = SQL.lastIndexOf("DROP TABLE IF EXISTS public.metrics_daily");
    expect(criado, "tabela não foi criada em nenhuma migration").toBeGreaterThan(-1);
    expect(apagado, "DROP TABLE não encontrado").toBeGreaterThan(-1);
    expect(
      apagado,
      "DROP TABLE antes da última CREATE — recriação deixaria a tabela viva",
    ).toBeGreaterThan(criado);
  });

  it("a migration do DROP explica a decisão com os números medidos", () => {
    const arquivos = readdirSync(DIR).filter((f) => f.endsWith("dropa_tabela_metrics_daily.sql"));
    expect(arquivos, "migration do DROP ausente").toHaveLength(1);
    const corpo = readFileSync(join(DIR, arquivos[0]), "utf8");
    expect(corpo).toMatch(/4\.521/);
    expect(corpo).toMatch(/get_admin_daily_series/);
  });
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

describe("eixos de faceta", () => {
  /**
   * Dois problemas reais vindos de trabalho incremental:
   *
   * 1. O eixo "tipo" foi adicionado por uma migration POSTERIOR já com
   *    `sort_order = 40`, valor que "data" usava. Com as consultas ordenando só
   *    por sort_order, a ordem dos filtros ficava indefinida — o Postgres
   *    devolve na ordem que quiser e ela muda entre execuções.
   * 2. O mapa eixo -> caminho público existe em TRÊS lugares: a coluna
   *    `facet_axes.hub_path`, a constante `FACET_AXIS_HUB` (que o app usa) e,
   *    antes, uma segunda constante literal no sitemap. O teste trava a
   *    divergência entre o código e o que as migrations semeiam.
   */

  /** Estado final de cada eixo: o seed, com os UPDATE posteriores aplicados. */
  function eixosDasMigrations(): Map<string, { hubPath: string; sortOrder: number }> {
    const eixos = new Map<string, { hubPath: string; sortOrder: number }>();

    // Tuplas do seed: ('slug', 'Nome', '/caminho', 'titulo', 'descricao', N[, bool])
    const tupla =
      /\(\s*'([a-z]+)'\s*,\s*'[^']*'\s*,\s*'(\/[a-z0-9-]+)'\s*,[\s\S]*?,\s*(\d+)\s*(?:,\s*(?:true|false)\s*)?\)/gi;
    for (const m of SQL.matchAll(tupla)) {
      eixos.set(m[1].toLowerCase(), { hubPath: m[2], sortOrder: Number(m[3]) });
    }

    // UPDATE de ordem aplicado depois.
    const upd =
      /UPDATE\s+public\.facet_axes\s+SET\s+sort_order\s*=\s*(\d+)[\s\S]*?slug\s*=\s*'([a-z]+)'/gi;
    for (const m of SQL.matchAll(upd)) {
      const atual = eixos.get(m[2].toLowerCase());
      if (atual) atual.sortOrder = Number(m[1]);
    }
    return eixos;
  }

  const EIXOS = eixosDasMigrations();

  it("as migrations semeiam os eixos esperados", () => {
    expect([...EIXOS.keys()].sort()).toEqual([...FACET_AXES].sort());
  });

  it.each([...FACET_AXES])("o hub_path de %s no banco casa com FACET_AXIS_HUB", (eixo) => {
    const doBanco = EIXOS.get(eixo);
    expect(doBanco, `eixo "${eixo}" não aparece no seed das migrations`).toBeDefined();
    expect(
      doBanco!.hubPath,
      `facet_axes.hub_path de "${eixo}" divergiu de FACET_AXIS_HUB em src/lib/facets.ts`,
    ).toBe(FACET_AXIS_HUB[eixo]);
  });

  it("nenhum par de eixos termina com o mesmo sort_order", () => {
    const ordens = [...EIXOS.entries()].map(([slug, v]) => ({ slug, ordem: v.sortOrder }));
    const repetidos = ordens.filter(
      (a, _i, todos) => todos.filter((b) => b.ordem === a.ordem).length > 1,
    );
    expect(
      repetidos.map((r) => `${r.slug}=${r.ordem}`),
      "eixos com sort_order repetido deixam a ordem dos filtros indefinida",
    ).toEqual([]);
  });

  /**
   * Regressão real: com o eixo `categoria` semeado, o link de faceta da página
   * de produto passou a ser montado com `FACET_AXIS_HUB["categoria"]`
   * (`/categorias`), gerando `/categorias/<slug>` — rota que não existe. A
   * vitrine de uma categoria é `/categoria/<slug>`.
   */
  it("a vitrine de categoria usa /categoria/<slug>, não o hub", () => {
    expect(FACET_AXIS_TERM_PATH.categoria).toBe("/categoria");
    for (const eixo of FACET_AXES) {
      if (eixo === "categoria") continue;
      expect(FACET_AXIS_TERM_PATH[eixo]).toBe(FACET_AXIS_HUB[eixo]);
    }
  });
});

describe("publicação realtime", () => {
  /**
   * Regressão real e silenciosa: três das cinco tabelas que o app assina via
   * `postgres_changes` (notifications, conversations, messages) tinham
   * `REPLICA IDENTITY FULL` configurado mas nunca entraram na publicação
   * `supabase_realtime`. Sem estar na publicação, o Postgres não emite as
   * mudanças: o `.subscribe()` conecta, não dá erro, e nada chega. O chat
   * interno não recebia mensagem em tempo real.
   *
   * O teste lê as tabelas assinadas no próprio código-fonte, então uma
   * subscrição nova sem a migration correspondente falha aqui.
   */
  const SRC = join(import.meta.dirname, "..");

  function tabelasAssinadasNoCodigo(): string[] {
    const encontradas = new Set<string>();
    const andar = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const caminho = join(dir, entrada.name);
        if (entrada.isDirectory()) {
          andar(caminho);
        } else if (/\.(ts|tsx)$/.test(entrada.name) && !entrada.name.includes(".test.")) {
          const conteudo = readFileSync(caminho, "utf8");
          if (!conteudo.includes("postgres_changes")) continue;
          for (const m of conteudo.matchAll(/table:\s*"([a-z_]+)"/g)) encontradas.add(m[1]);
        }
      }
    };
    andar(SRC);
    return [...encontradas].sort();
  }

  const ASSINADAS = tabelasAssinadasNoCodigo();

  it("há tabelas assinadas para verificar", () => {
    expect(ASSINADAS.length).toBeGreaterThanOrEqual(4);
  });

  it.each(ASSINADAS)("%s está na publicação supabase_realtime", (tabela) => {
    const naPublicacao =
      new RegExp(
        String.raw`ALTER\s+PUBLICATION\s+supabase_realtime\s+ADD\s+TABLE\s+public\.` + tabela,
        "i",
      ).test(SQL) ||
      // Forma com DO/IF e `format(... %I)`, usada para ser idempotente: a
      // tabela aparece numa lista de nomes.
      new RegExp(String.raw`'` + tabela + String.raw`'`).test(
        [...SQL.matchAll(/FOREACH[\s\S]*?END \$\$;/g)].map((m) => m[0]).join("\n"),
      );
    expect(
      naPublicacao,
      `o código assina mudanças de "${tabela}" via postgres_changes, mas nenhuma migration a adiciona à publicação supabase_realtime — a subscrição conecta e nunca recebe evento`,
    ).toBe(true);
  });

  it.each(ASSINADAS)("%s tem REPLICA IDENTITY FULL (necessário para filtro por coluna)", (t) => {
    expect(SQL).toMatch(
      new RegExp(
        String.raw`ALTER\s+TABLE\s+public\.` + t + String.raw`\s+REPLICA\s+IDENTITY\s+FULL`,
        "i",
      ),
    );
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

describe("types.ts não declara RPC apagada pela limpeza de métricas", () => {
  /**
   * `types.ts` é gerado a partir do banco, mas ninguém regenera a cada
   * migration: em 10/12/2026 `20261210120000` apagou `metrics_daily_snapshot` e
   * `get_admin_metrics_range`, e as duas continuaram declaradas nos tipos. Quem
   * confiasse na assinatura chamava `supabase.rpc(...)` para uma função
   * inexistente e só descobria em runtime.
   *
   * A comparação é nominal e de propósito: comparar assinatura por texto daria
   * falso positivo em toda função que teve overload removido e recriado.
   */
  const LIMPEZA = "20261210120000_remove_metrics_orfas.sql";
  const limpeza = readFileSync(join(DIR, LIMPEZA), "utf8");
  const apagadas = [
    ...limpeza.matchAll(/DROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?public\.([a-z0-9_]+)/gi),
  ].map((m) => m[1]);

  const types = readFileSync(
    join(import.meta.dirname, "..", "integrations", "supabase", "types.ts"),
    "utf8",
  );
  const inicio = types.indexOf("    Functions: {");
  const fim = types.indexOf("    Enums: {", inicio);
  const bloco = inicio >= 0 && fim > inicio ? types.slice(inicio, fim) : "";
  const declaradas = new Set([...bloco.matchAll(/^ {6}([a-z0-9_]+):\s*\{/gm)].map((m) => m[1]));

  it("a migration de limpeza ainda apaga funções", () => {
    expect(apagadas).toEqual(["metrics_daily_snapshot", "get_admin_metrics_range"]);
  });

  it("types.ts tem um bloco Functions: legível", () => {
    expect(inicio, "types.ts sem bloco Functions: — o gerador mudou?").toBeGreaterThan(-1);
    expect(declaradas.size, "nenhuma RPC declarada em types.ts").toBeGreaterThan(10);
  });

  it.each(apagadas)("%s não é declarada em types.ts", (fn) => {
    expect(
      declaradas.has(fn),
      `types.ts declara ${fn}, que a ${LIMPEZA} apagou — regeneração dos tipos ficou ` +
        `para trás e a assinatura mente sobre a existência da função`,
    ).toBe(false);
  });
});

describe("visualização de produto — escrita só pelo servidor", () => {
  /**
   * Regressão real em produção (12/12): `produto.$id.tsx` inseria em
   * `product_views` direto do navegador com a chave publicável, mas `anon`
   * nunca teve `INSERT` nessa tabela — o grant era só para `authenticated`.
   * Toda visita falhava com "permission denied" e o erro caía num
   * `.then(() => {}, () => {})`, então o contador `products.views_count`
   * ficava parado sem ninguém perceber.
   */
  const rota = readFileSync(
    join(import.meta.dirname, "..", "routes", "api", "public", "hooks", "product-view.ts"),
    "utf8",
  );
  const pagina = readFileSync(join(import.meta.dirname, "..", "routes", "produto.$id.tsx"), "utf8");
  const migration = readFileSync(
    join(DIR, "20261212150000_product_views_escrita_so_do_servidor.sql"),
    "utf8",
  );

  it("a página de produto não escreve mais direto em product_views", () => {
    expect(
      /from\(\s*["']product_views["']\s*\)/.test(pagina),
      "produto.$id.tsx voltou a chamar o PostgREST para gravar visualização — " +
        "`anon` não tem INSERT e a visita falha em silêncio",
    ).toBe(false);
  });

  it("a página de produto chama a rota de servidor", () => {
    expect(pagina).toContain("/api/public/hooks/product-view");
  });

  it("a rota é a única que grava, e grava com ip_hash", () => {
    expect(rota).toContain('from("product_views")');
    expect(
      rota,
      "a rota precisa mandar ip_hash: sem ele product_views_dedupe não descarta nada",
    ).toContain("ip_hash");
  });

  it("a migration fecha a policy de INSERT que nunca funcionou", () => {
    expect(migration).toMatch(/DROP POLICY IF EXISTS "Anyone can log a view for visible products"/);
    expect(migration).toMatch(/REVOKE INSERT[^;]*FROM authenticated/i);
  });
});

describe("dedupe de visualização — janela de um dia", () => {
  /**
   * Com janela de 1 hora o contador media recarga de página, não audiência: o
   * mesmo visitante que voltava duas horas depois entrava de novo, e o "Mais
   * vistos" de `/buscar` passava a ordenar por quem recarregou mais.
   *
   * A guarda olha a definição vigente da função (a última migration que a
   * declara), não o arquivo histórico de 07/2026 que trouxe a janela de 1h.
   */
  const definicoes = readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => ({ arquivo: f, sql: readFileSync(join(DIR, f), "utf8") }))
    .filter(({ sql }) => /FUNCTION\s+public\.product_views_dedupe/i.test(sql));
  const vigente = definicoes[definicoes.length - 1];

  it("a função de dedupe é redefinida em alguma migration", () => {
    expect(vigente, "nenhuma migration declara product_views_dedupe").toBeDefined();
  });

  it("a definição vigente usa janela de 1 dia, não de 1 hora", () => {
    expect(vigente.sql).toContain("interval '1 day'");
    expect(
      /interval\s+'1\s+hour'/.test(vigente.sql),
      `${vigente.arquivo} voltou a deduplicar por hora — o contador mede recarga de página`,
    ).toBe(false);
  });

  it("a dedupe continua exigindo ip_hash para descartar", () => {
    expect(vigente.sql).toMatch(/IF NEW\.ip_hash IS NOT NULL AND EXISTS/);
  });
});

describe("audiência do painel admin — vem de product_views", () => {
  /**
   * O painel administrativo media moderação, catálogo e leads, mas não
   * audiência: não havia nenhum número de tráfego na tela inicial do admin,
   * embora `product_views` já fosse a fonte certa desde que a escrita passou a
   * ser exclusiva do servidor e a dedupe virou diária.
   *
   * A guarda impede a volta de `products.views_count` como fonte de audiência
   * aqui: aquele contador é acumulado por produto e não tem recorte de período,
   * então "visualizações nos últimos 30 dias" calculado a partir dele seria
   * soma de toda a vida da empresa exibida com rótulo de 30 dias.
   */
  const painelAdmin = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.admin.index.tsx"),
    "utf8",
  );

  it("conta visualizações na tabela product_views, com janela de tempo", () => {
    expect(painelAdmin).toMatch(/from\(\s*["']product_views["']\s*\)/);
    expect(painelAdmin).toMatch(/gte\(\s*["']viewed_at["']/);
  });

  it("a contagem não baixa linha: usa head/count do PostgREST", () => {
    expect(
      /product_views["']\s*\)\s*\.select\(\s*["']id["']\s*,\s*COUNT\s*\)/.test(painelAdmin),
      "a contagem de visualizações do admin deixou de usar select com count exato — " +
        "qualquer outra forma traz as linhas de product_views para o navegador",
    ).toBe(true);
  });

  it("o painel admin não usa products.views_count como audiência", () => {
    // Comentários citam o contador para explicar por que ele NÃO é a fonte;
    // a guarda olha só o código.
    const codigo = painelAdmin
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .filter((linha) => !linha.trim().startsWith("//"))
      .join("\n");
    expect(
      /views_count/.test(codigo),
      "painel.admin.index.tsx voltou a ler `views_count`, que é acumulado por produto " +
        "e não tem recorte de período",
    ).toBe(false);
  });
});

describe("métricas do painel admin — agregação no banco, não no navegador", () => {
  /**
   * O ranking de top empresas/produtos contava leads em JavaScript sobre no
   * máximo 5.000 linhas; acima disso passava a ser uma amostra silenciosa dos
   * mais recentes. E o gráfico de 30 dias desenhava leads e produtos, mas não
   * audiência — a métrica que acabou de virar confiável.
   */
  const sql = SQL;
  const painelAdmin = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.admin.index.tsx"),
    "utf8",
  );

  it("existe RPC de ranking de leads com checagem de admin", () => {
    const corpo = corpoDaUltimaDefinicao(sql, "get_admin_lead_ranking");
    expect(corpo, "get_admin_lead_ranking não está definida em nenhuma migration").not.toBe("");
    expect(corpo).toMatch(/has_role\(\s*auth\.uid\(\s*\)\s*,\s*'admin'\s*\)/);
    expect(corpo).toMatch(/ERRCODE\s*=\s*'42501'/);
    expect(corpo).toMatch(/LIMIT\s+v_limit/);
  });

  it("existe RPC com a audiência diária vinda de product_views", () => {
    const corpo = corpoDaUltimaDefinicao(sql, "get_admin_views_series");
    expect(corpo, "get_admin_views_series não está definida em nenhuma migration").not.toBe("");
    expect(corpo).toMatch(/FROM\s+public\.product_views/);
    expect(corpo).toMatch(/COALESCE\(/);
  });

  it("o ranking não baixa mais a tabela de leads para o navegador", () => {
    const codigo = painelAdmin
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .filter((linha) => !linha.trim().startsWith("//"))
      .join("\n");
    expect(codigo).toMatch(/rpc\(\s*["']get_admin_lead_ranking["']/);
    expect(
      /limit\(\s*5000\s*\)/.test(codigo),
      "painel.admin.index.tsx voltou a baixar leads com .limit(5000) e contar em JS — " +
        "acima de 5.000 leads em 30 dias o ranking passa a ser uma amostra silenciosa",
    ).toBe(false);
  });

  it("a audiência diária é desenhada no gráfico de 30 dias", () => {
    expect(painelAdmin).toMatch(/rpc\(\s*["']get_admin_views_series["']/);
    expect(painelAdmin).toMatch(/dataKey="views"/);
  });
});

describe("lista de produtos do vendedor — contador de visualizações na tela", () => {
  /**
   * `views_count` era buscado no `select` e declarado no tipo da linha, mas não
   * aparecia em lugar nenhum do render: dado pago em toda requisição e nunca
   * usado, e o vendedor sem como saber qual produto recebe visita.
   */
  const lista = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.produtos.index.tsx"),
    "utf8",
  );

  it("a consulta continua trazendo views_count", () => {
    expect(lista).toMatch(/select\(\s*[\s\S]*?views_count/);
  });

  it("views_count é exibido, não só buscado", () => {
    const renderizado = lista
      .split("\n")
      .filter((linha) => /product\.views_count/.test(linha))
      .some((linha) => /toLocaleString|\{[^}]*views_count/.test(linha));
    expect(
      renderizado,
      "painel.produtos.index.tsx busca views_count mas não mostra — a informação " +
        "chega ao navegador e morre",
    ).toBe(true);
  });
});

describe("audiência por produto na moderação do admin", () => {
  /**
   * O top 10 do painel inicial é por leads. Produto com muita visita e nenhum
   * lead não aparecia em lugar nenhum, e o admin não tinha como saber o que o
   * público procura antes de decidir moderação. A tela de produtos do admin
   * passou a mostrar o contador de cada produto e um ranking dos mais vistos.
   *
   * O ranking é ordenado no banco com LIMIT: ordenar no navegador exigiria
   * baixar o catálogo inteiro (a lista já corta em 200 produtos, então "mais
   * vistos" calculado sobre ela seria só "mais vistos entre os 200 primeiros",
   * com resultado silenciosamente errado).
   */
  const adminProdutos = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.admin.produtos.tsx"),
    "utf8",
  );

  it("a consulta da moderação traz views_count", () => {
    expect(adminProdutos).toMatch(/views_count:\s*number/);
    expect(adminProdutos).toMatch(/select\([\s\S]*?views_count[\s\S]*?\)/);
  });

  it("views_count é exibido no cartão do produto", () => {
    expect(adminProdutos).toMatch(/product\.views_count/);
  });

  it("o contador é rotulado como total, não como período", () => {
    expect(adminProdutos).toMatch(/no total/);
  });

  it("o ranking é agregado e cortado no banco, por período", () => {
    // A ordenação saiu do PostgREST sobre `products` e virou RPC sobre
    // `product_views`: acumulado por produto não serve como audiência de janela.
    expect(adminProdutos).toMatch(/rpc\(\s*["']get_admin_top_product_views["']/);
    expect(adminProdutos).toMatch(/_limit:\s*10/);
    expect(adminProdutos).toMatch(/_days:/);
  });
});

describe("audiência por empresa e por período no admin", () => {
  /**
   * Duas lacunas que a primeira versão da audiência no admin deixou:
   *
   * 1. O ranking "produtos mais vistos" ordenava por `products.views_count`,
   *    que é acumulado desde o cadastro. Campeão de audiência em janeiro
   *    continuava no topo em dezembro sem uma visita no mês, exibido como "o
   *    que o público procura". Número com janela de tempo só pode sair de
   *    `product_views`, que tem data.
   * 2. Não existia tela de empresa com audiência: o admin via a empresa na
   *    lista de moderação e nada sobre procura real, então um produto muito
   *    visitado e sem lead não aparecia em lugar nenhum.
   *
   * As guardas amarram as três RPCs novas (existência, gate de admin, ACL,
   * assinatura em types.ts) e o caminho de navegação até a tela.
   */
  const sql = SQL;
  const adminProdutos = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.admin.produtos.tsx"),
    "utf8",
  );
  const adminEmpresas = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.admin.empresas.tsx"),
    "utf8",
  );
  const empresaDetalhe = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.admin.empresas.$id.tsx"),
    "utf8",
  );
  const tipos = readFileSync(
    join(import.meta.dirname, "..", "integrations", "supabase", "types.ts"),
    "utf8",
  );

  const RPCS = [
    "get_admin_top_product_views",
    "get_company_product_views",
    "get_company_view_series",
  ];

  it("as três RPCs existem na migration com gate de admin", () => {
    for (const rpc of RPCS) {
      const corpo = corpoDaUltimaDefinicao(sql, rpc);
      expect(corpo, `${rpc} não definida`).toBeTruthy();
      expect(corpo, `${rpc} sem checagem de admin`).toMatch(/has_role\(auth\.uid\(\), 'admin'\)/);
      expect(corpo, `${rpc} sem ERRCODE 42501`).toMatch(/ERRCODE = '42501'/);
      expect(corpo, `${rpc} sem search_path fixo`).toMatch(/SET search_path = public/);
    }
  });

  it("as RPCs novas não são executáveis por anon", () => {
    for (const rpc of RPCS) {
      expect(sql, `${rpc} exposta a PUBLIC/anon`).toMatch(
        new RegExp(`REVOKE EXECUTE ON FUNCTION public\\.${rpc}\\([^)]*\\) FROM PUBLIC, anon`),
      );
    }
  });

  it("as RPCs têm assinatura em types.ts", () => {
    for (const rpc of RPCS) {
      expect(tipos, `${rpc} ausente em types.ts`).toMatch(new RegExp(`${rpc}: \\{`));
    }
  });

  it("o ranking do admin usa a RPC por período, não views_count", () => {
    expect(adminProdutos).toMatch(/rpc\(\s*["']get_admin_top_product_views["']/);
    expect(adminProdutos).toMatch(/_days:\s*rankDias/);
    // A consulta antiga ordenava o catálogo por views_count e cortava em 10.
    expect(adminProdutos).not.toMatch(/gt\(\s*["']views_count["']/);
  });

  it("a lista de empresas leva ao detalhe de audiência", () => {
    expect(adminEmpresas).toMatch(/to="\/painel\/admin\/empresas\/\$id"/);
    expect(adminEmpresas).toMatch(/Audiência/);
  });

  it("o detalhe usa série e produtos por período, com views_count rotulado como total", () => {
    expect(empresaDetalhe).toMatch(/rpc\(\s*["']get_company_view_series["']/);
    expect(empresaDetalhe).toMatch(/rpc\(\s*["']get_company_product_views["']/);
    expect(empresaDetalhe).toMatch(/no total/);
    // Contador acumulado não pode virar métrica de período silenciosamente.
    expect(empresaDetalhe).toMatch(/noPeriodo/);
  });
});

describe("audiência por período no painel do vendedor", () => {
  /**
   * O vendedor via o gráfico da empresa e o total por produto, mas não a
   * audiência da janela: `views_count` é acumulado de toda a vida do produto,
   * então ele não conseguia ver quais produtos dele subiram no mês.
   *
   * A RPC nova não recebe `_company_id`: a RLS de `companies` deixa qualquer
   * `authenticated` ler as empresas aprovadas, então aceitar o id do cliente
   * seria entregar a audiência de qualquer empresa a qualquer login. A
   * empresa vem de `companies.owner_id = auth.uid()`.
   */
  const sql = SQL;
  const vendedorProdutos = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.produtos.index.tsx"),
    "utf8",
  );
  const tipos = readFileSync(
    join(import.meta.dirname, "..", "integrations", "supabase", "types.ts"),
    "utf8",
  );

  it("a RPC existe, escopa pelo dono e não aceita id de empresa", () => {
    const corpo = corpoDaUltimaDefinicao(sql, "get_my_company_product_views");
    expect(corpo, "get_my_company_product_views não definida").toBeTruthy();
    expect(corpo, "sem escopo por dono").toMatch(/owner_id\s*=\s*auth\.uid\(\)/);
    expect(corpo, "aceita _company_id do cliente").not.toMatch(/_company_id/);
    expect(corpo, "sem search_path fixo").toMatch(/SET search_path = public/);
    expect(sql).toMatch(
      /REVOKE EXECUTE ON FUNCTION public\.get_my_company_product_views\([^)]*\) FROM PUBLIC, anon/,
    );
  });

  it("a RPC tem assinatura em types.ts sem _company_id", () => {
    expect(tipos).toMatch(/get_my_company_product_views: \{/);
    const bloco = tipos.slice(tipos.indexOf("get_my_company_product_views: {"));
    expect(bloco.slice(0, 200)).not.toMatch(/_company_id/);
  });

  it("a tela do vendedor chama a RPC e oferece recorte de período", () => {
    expect(vendedorProdutos).toMatch(/rpc\(\s*["']get_my_company_product_views["']/);
    expect(vendedorProdutos).toMatch(/_days:\s*periodo/);
    for (const dias of ["30", "90", "365"]) {
      expect(vendedorProdutos, `sem opção de ${dias} dias`).toContain(`value="${dias}"`);
    }
  });

  it("a audiência aparece rotulada como período, distinta do total", () => {
    expect(vendedorProdutos).toMatch(/no período/);
    expect(vendedorProdutos).toMatch(/no total/);
  });
});

describe("audiência na edição do produto", () => {
  /**
   * A lista de produtos passou a mostrar a audiência do período, mas a tela em
   * que o vendedor decide preço, foto e descrição continuava sem nenhum número
   * de procura — ele editava no escuro e precisava voltar à lista para saber se
   * o item está em alta.
   *
   * Usa a RPC existente (empresa inteira) filtrada pelo produto da rota: não
   * existe RPC por produto, e criar uma exigiria DDL em produção só para
   * reduzir uma resposta que já é cortada em 100 linhas.
   */
  const editar = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.produtos.$id.editar.tsx"),
    "utf8",
  );

  it("a tela chama a RPC por período", () => {
    expect(editar).toMatch(/rpc\(\s*["']get_my_company_product_views["']/);
    expect(editar).toMatch(/_days:\s*periodo/);
  });

  it("o período é escolhido na tela, com os três recortes", () => {
    for (const dias of ["30", "90", "365"]) {
      expect(editar, `sem opção de ${dias} dias`).toContain(`value="${dias}"`);
    }
  });

  it("a audiência aparece separada do acumulado", () => {
    expect(editar).toMatch(/no período/);
    expect(editar).toMatch(/no total/);
    expect(editar).toMatch(/views_count/);
  });

  it("falha da audiência não derruba a edição", () => {
    // O formulário é o motivo da página existir: a query de audiência pode
    // terminar em erro (React Query guarda em `isError`), mas a tela não pode
    // transformar isso em tela de erro nem esconder o formulário.
    expect(editar).not.toMatch(/if\s*\(\s*viewsIndisponivel\s*\)\s*throw/);
    expect(editar).toMatch(/audiência indisponível/);
    // O throw de página continua sendo o do produto (404/rede), não o da audiência.
    expect(editar.match(/if \(isError\) throw error/g) ?? []).toHaveLength(1);
  });
});

describe("ícone da categoria na vitrine", () => {
  /**
   * Regressão real: `categories.icon` é editável no admin (campo "Ícone (emoji
   * ou texto)"), as duas queries públicas passavam a coluna adiante — e as duas
   * páginas renderizavam um `<Tag>` fixo. O vendedor preenchia o campo e não via
   * efeito nenhum, nem no hub nem na vitrine.
   */
  const rotas = join(import.meta.dirname, "..", "routes");
  const hub = readFileSync(join(rotas, "categorias.tsx"), "utf8");
  const vitrine = readFileSync(join(rotas, "categoria.$slug.tsx"), "utf8");

  it("a query traz a coluna icon", () => {
    for (const arquivo of [hub, vitrine]) {
      expect(arquivo).toMatch(/\.from\("categories"\)[\s\S]*?\.select\([^)]*icon/);
    }
  });

  it("as duas páginas renderizam o ícone gravado", () => {
    for (const arquivo of [hub, vitrine]) {
      expect(arquivo).toContain("CategoryIcon");
      expect(arquivo).toMatch(/<CategoryIcon icon=\{cat(egory)?\.icon\}/);
    }
  });

  it("o ícone fixo não volta ao cabeçalho", () => {
    // `<Tag>` continua legítimo em estado vazio/404; o que não pode voltar é
    // ele no círculo de destaque da página.
    for (const arquivo of [hub, vitrine]) {
      expect(arquivo).not.toMatch(/<Tag className="h-[56] w-[56]"/);
    }
  });
});

describe("capa do kit", () => {
  /**
   * Regressão real: `kits.cover_url` existia desde a criação da tabela e a
   * vitrine `/kits` já a lia — mas não havia bucket que a recebesse, o admin de
   * kits não tinha campo de capa e o proxy `/i/` recusava o bucket. A coluna
   * ficou nula em 100% das linhas e nenhum kit teve imagem.
   */
  const sql = sqlConcatenado();
  const rotas = join(import.meta.dirname, "..", "routes");

  it("o bucket kit-assets é criado e visível para leitura anônima", () => {
    expect(sql).toMatch(/INSERT INTO storage\.buckets[\s\S]*?'kit-assets'/);
    // Esquecer o WHEN deixa a imagem inacessível sem erro: o CASE devolve false.
    expect(sql).toMatch(/WHEN 'kit-assets' THEN/);
    expect(sql).toMatch(/bucket_id IN \('product-images', 'company-assets', 'kit-assets'\)/);
  });

  it("o proxy de mídia aceita o bucket", () => {
    const proxy = readFileSync(join(rotas, "i.$.ts"), "utf8");
    expect(proxy).toMatch(/ALLOWED_BUCKETS[\s\S]*"kit-assets"/);
  });

  it("a vitrine e o detalhe passam pelo proxy, não pela URL crua", () => {
    const lista = readFileSync(join(rotas, "kits.index.tsx"), "utf8");
    const detalhe = readFileSync(join(rotas, "kit.$slug.tsx"), "utf8");
    // Bucket é privado: `<img src={k.cover_url}>` aponta para um path que não
    // resolve fora de `/i/`.
    expect(lista).toContain('mediaUrl("kit-assets"');
    expect(detalhe).toContain('mediaUrl("kit-assets"');
    expect(lista).not.toMatch(/src=\{k\.cover_url\}/);
  });

  it("o admin consegue enviar e apagar a capa", () => {
    const admin = readFileSync(join(rotas, "_authenticated", "painel.admin.kits.tsx"), "utf8");
    expect(admin).toContain('uploadFile("kit-assets"');
    expect(admin).toContain('deleteFile("kit-assets"');
    expect(admin).toMatch(/id="kit-capa"/);
    expect(admin).toMatch(/cover_url: f\.cover_url/);
  });
});

/**
 * Contagem de repetição em regex de CHECK.
 *
 * Existe por causa de uma regressão real e cara: seis CHECKs de `companies`
 * (logo_url, banner_url, website, facebook, instagram, linkedin) nasceram com
 * `[^\s]{3,500}` na regex. O motor do Postgres limita a contagem de repetição a
 * 255, então `{3,500}` é regex INVÁLIDA — mas, como os CHECKs entraram como
 * NOT VALID, nada foi compilado na criação. A expressão só explodia no primeiro
 * valor não-nulo, com SQLSTATE 2201B, e o resultado foi que as seis colunas
 * ficaram impossíveis de salvar desde 2026-07: formulário de perfil, upload de
 * logo/banner e imagem de OG, tudo pronto e morto, com as colunas nulas em 100%
 * das linhas (e a auditoria anterior registrando isso como "ninguém preencheu").
 *
 * Esta guarda lê o SQL versionado e falha no commit que reintroduzir o padrão.
 */
describe("regex de migration não passa do teto de repetição do Postgres", () => {
  // A migration de 2026-07 que criou o padrão continua no histórico (migration
  // aplicada não se edita) — os seis CHECKs dela foram derrubados e recriados
  // por `20261218030000_corrige_checks_regex_invalida_companies.sql`, então o
  // estado final do banco está correto. A guarda vale para o que vier depois.
  const HISTORICO_JA_CORRIGIDO = "20260716143036_fb181b91-ba33-48b4-b015-61879581e913.sql";

  it("nenhum {m,n} com n acima de 255", () => {
    const arquivos = readdirSync(DIR)
      .filter((f) => f.endsWith(".sql") && f !== HISTORICO_JA_CORRIGIDO)
      .sort();

    const excedentes: string[] = [];
    for (const arquivo of arquivos) {
      // Sem os comentários: este repositório documenta o bug no cabeçalho da
      // migration que o conserta, e citar `{3,500}` em comentário não é regex.
      const sql = readFileSync(join(DIR, arquivo), "utf8").replace(/--[^\n]*/g, "");
      for (const [trecho, , max] of sql.matchAll(/\{\s*(\d+)\s*,\s*(\d+)\s*\}/g)) {
        if (Number(max) > 255) excedentes.push(`${arquivo}: ${trecho}`);
      }
    }

    expect(
      excedentes,
      "Postgres recusa {m,n} com n > 255 (SQLSTATE 2201B). Use char_length() para o limite.",
    ).toEqual([]);
  });
});

/**
 * Guarda da mensagem só-com-anexo.
 *
 * `messages_body_or_attachment_chk` (23/07/2026) declara que uma mensagem é
 * válida com texto OU com anexo. Mas a tabela nasceu com
 * `body TEXT NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000)` e
 * ninguém afrouxou esse par: o ramo `body IS NULL` da constraint ficou
 * inalcançável, e a tela, que libera o envio só-com-anexo e sobe o arquivo
 * ANTES do INSERT, falhava sempre e deixava órfão no bucket.
 *
 * `20261218050000` removeu o NOT NULL e trocou o CHECK por
 * `body IS NULL OR length(btrim(body)) BETWEEN 1 AND 4000`. Estas duas
 * guardas falham no commit que desfizer qualquer uma das duas pontas.
 */
describe("mensagem só com anexo continua possível", () => {
  it("nenhuma migration reintroduz NOT NULL em messages.body", () => {
    const posteriores = readdirSync(DIR)
      .filter((f) => f.endsWith(".sql") && f > "20261218050000")
      .sort();

    const reincidentes = posteriores.filter((arquivo) =>
      /ALTER\s+COLUMN\s+body\s+SET\s+NOT\s+NULL/i.test(
        readFileSync(join(DIR, arquivo), "utf8").replace(/--[^\n]*/g, ""),
      ),
    );

    expect(
      reincidentes,
      "messages.body precisa aceitar NULL: é assim que 'mensagem sem texto, só anexo' se representa.",
    ).toEqual([]);
  });

  it("o chat envia NULL, e não string vazia, quando não há texto", () => {
    const rota = readFileSync(
      join(process.cwd(), "src/routes/_authenticated/painel.mensagens.$id.tsx"),
      "utf8",
    );

    expect(rota).toMatch(/body:\s*trimmed\.length\s*>\s*0\s*\?\s*trimmed\s*:\s*null/);
    expect(
      /body:\s*trimmed\.length\s*>\s*0\s*\?\s*trimmed\s*:\s*""/.test(rota),
      "String vazia viola messages_body_check (exige 1..4000 quando há corpo).",
    ).toBe(false);
  });
});

/**
 * Guarda das CHECKs duplicadas sobre a mesma coluna.
 *
 * `leads.status` ficou cinco meses com duas CHECKs ativas: a inline da criação
 * da tabela (que o Postgres nomeia `leads_status_check`, sem `archived`) e a de
 * 16/07/2026 (`leads_status_chk`, com `archived`). Toda CHECK vale em CONJUNTO,
 * então o estado novo passava numa e morria na outra — arquivar um lead era
 * impossível, e o trabalho de quem acrescentou o estado ficou pela metade no
 * mesmo commit em que foi feito. A causa: o `DROP CONSTRAINT IF EXISTS` do topo
 * da migration derrubou só o próprio nome novo.
 *
 * Por isso a guarda não olha migration por migration — olha o ESTADO FINAL. Ela
 * replica o histórico (o que cada migration acrescenta e o que derruba) e exige
 * que sobre no máximo uma CHECK de lista de valores por coluna. Rodada contra o
 * histórico anterior a `20261218070000`, ela acusa `leads.status`.
 */
describe("estado final não tem duas CHECKs de lista sobre a mesma coluna", () => {
  it("sobra no máximo uma CHECK de `coluna IN (...)` por tabela e coluna", () => {
    const arquivos = readdirSync(DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    /** Tabela do último CREATE/ALTER TABLE antes desta posição do arquivo. */
    const tabelaEm = (sql: string, posicao: number): string | undefined =>
      [
        ...sql
          .slice(0, posicao)
          .matchAll(/(?:CREATE|ALTER)\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?(\w+)/gi),
      ]
        .at(-1)?.[1]
        ?.toLowerCase();

    // "tabela.coluna" -> nomes de constraint ainda vivas
    const vivas = new Map<string, Set<string>>();
    const registra = (chave: string, nome: string) => {
      if (!vivas.has(chave)) vivas.set(chave, new Set());
      vivas.get(chave)!.add(nome.toLowerCase());
    };

    for (const arquivo of arquivos) {
      const sql = readFileSync(join(DIR, arquivo), "utf8").replace(/--[^\n]*/g, "");

      /*
       * Os eventos são aplicados na ORDEM EM QUE APARECEM no arquivo, e não
       * todos os ADD e depois todos os DROP. É isso que faz a guarda enxergar
       * o bug: a migration de 16/07 começa com
       * `DROP CONSTRAINT IF EXISTS leads_status_chk` e só então a acrescenta —
       * processar fora de ordem cancelaria o próprio ADD e a coluna pareceria
       * ter só uma CHECK.
       */
      type Evento = { pos: number; tipo: "add" | "drop"; chave?: string; nome: string };
      const eventos: Evento[] = [];

      // Nomeada: ADD CONSTRAINT <nome> CHECK (<coluna> IN (...))
      for (const achado of sql.matchAll(
        /ADD\s+CONSTRAINT\s+(\w+)\s+CHECK\s*\(\s*\(?\s*(\w+)\s+IN\s*\(/gi,
      )) {
        const tabela = tabelaEm(sql, achado.index ?? 0);
        if (tabela)
          eventos.push({
            pos: achado.index ?? 0,
            tipo: "add",
            chave: `${tabela}.${achado[2].toLowerCase()}`,
            nome: achado[1],
          });
      }

      // Inline na criação da tabela: <coluna> ... CHECK (<coluna> IN (...)).
      // O Postgres nomeia `<tabela>_<coluna>_check` — que é o nome que um DROP
      // posterior precisa usar, por isso a guarda o reconstrói.
      for (const achado of sql.matchAll(
        /^\s*(\w+)\s+[A-Za-z]+[^,;()]*\bCHECK\s*\(\s*\1\s+IN\s*\(/gim,
      )) {
        const coluna = achado[1].toLowerCase();
        const tabela = tabelaEm(sql, achado.index ?? 0);
        if (tabela)
          eventos.push({
            pos: achado.index ?? 0,
            tipo: "add",
            chave: `${tabela}.${coluna}`,
            nome: `${tabela}_${coluna}_check`,
          });
      }

      // Removidas (o nome de constraint é único na tabela, e aqui no banco todo).
      for (const achado of sql.matchAll(/DROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?(\w+)/gi)) {
        eventos.push({ pos: achado.index ?? 0, tipo: "drop", nome: achado[1] });
      }

      for (const evento of eventos.sort((x, y) => x.pos - y.pos)) {
        if (evento.tipo === "add") registra(evento.chave!, evento.nome);
        else for (const nomes of vivas.values()) nomes.delete(evento.nome.toLowerCase());
      }
    }

    const duplicadas = [...vivas.entries()]
      .filter(([, nomes]) => nomes.size > 1)
      .map(([chave, nomes]) => `${chave}: ${[...nomes].sort().join(" + ")}`)
      .sort();

    expect(
      duplicadas,
      "CHECKs valem em conjunto: duas listas de valores sobre a mesma coluna tornam impossível todo valor que só uma delas aceita.",
    ).toEqual([]);
  });
});

describe("todo bucket de storage tem limpeza de órfãos e agendamento", () => {
  /**
   * `storage_purge_orphans` nasceu genérica na assinatura e específica no
   * corpo: aceitava `_bucket text` mas recusava com `RAISE EXCEPTION` tudo que
   * não fosse `product-images` ou `company-assets`. Os outros dois buckets
   * (`kit-assets` e `chat-attachments`) ficaram sem varredura nenhuma, e sem
   * gatilho de remoção também — acumulavam arquivo para sempre.
   *
   * Pior: `chat-attachments` recebe o upload ANTES do INSERT da mensagem, então
   * toda tentativa falhada deixava rastro. Entre 23/07 e 18/12 a mensagem
   * só-com-anexo era impossível, ou seja, *toda* tentativa falhava.
   *
   * A guarda vale para o bucket seguinte: criar bucket sem fechar o ciclo
   * (ramo na varredura + linha no cron) reprova aqui, no commit em que
   * acontece.
   */
  it("cada bucket criado em migration aparece na varredura e no cron", () => {
    const sql = sqlConcatenado();

    const buckets = new Set<string>();
    const insercao = /INSERT\s+INTO\s+storage\.buckets[\s\S]*?;/gi;
    for (const bloco of sql.match(insercao) ?? []) {
      for (const [, id] of bloco.matchAll(/\(\s*'([a-z0-9-]+)'\s*,\s*'\1'\s*,/gi)) {
        buckets.add(id);
      }
    }
    expect(buckets.size, "nenhum bucket encontrado nas migrations").toBeGreaterThan(0);

    // Último corpo da função é o que vale: ela é substituída, não sobrecarregada.
    const corpos = sql.match(
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.storage_purge_orphans[\s\S]*?\$function\$;/gi,
    );
    expect(corpos, "storage_purge_orphans não encontrada nas migrations").toBeTruthy();
    const varredura = corpos![corpos!.length - 1];

    const semVarredura: string[] = [];
    const semCron: string[] = [];
    for (const bucket of [...buckets].sort()) {
      if (!varredura.includes(`'${bucket}'`)) semVarredura.push(bucket);
      // Basta que ALGUM agendamento cite o bucket junto de storage_purge_orphans.
      const agendado = [...sql.matchAll(/cron\.schedule\([\s\S]*?\);/gi)].some(
        ([trecho]) => trecho.includes("storage_purge_orphans") && trecho.includes(`'${bucket}'`),
      );
      if (!agendado) semCron.push(bucket);
    }

    expect(
      semVarredura,
      "bucket sem ramo em storage_purge_orphans: a função recusa o nome e os órfãos ficam para sempre.",
    ).toEqual([]);
    expect(
      semCron,
      "bucket com ramo na varredura mas sem cron.schedule: a varredura existe e ninguém a chama.",
    ).toEqual([]);
  });
});

/**
 * Guarda nascida de uma regressão real: o CHECK de `messages.body` passou a exigir
 * `body IS NULL OR length(btrim(body)) BETWEEN 1 AND 4000`, mas a UI publicada envia
 * `body: ""` ao anexar arquivo. O banco foi para produção antes do frontend corrigido
 * e anexar arquivo no chat quebrou com check_violation.
 *
 * A regra de negócio é "texto de verdade OU anexo". O CHECK precisa expressá-la aceitando
 * as duas formas de corpo vazio que o frontend usa — NULL e string vazia — desde que haja anexo.
 */
describe("o CHECK de messages.body aceita o que o frontend realmente envia", () => {
  function ultimoCheckDeBody(sql: string): string {
    const todos = [
      ...sql.matchAll(/ADD\s+CONSTRAINT\s+messages_body_check\s+CHECK\s*\(([\s\S]*?)\)\s*;/gi),
    ];
    expect(todos.length, "messages_body_check não encontrado nas migrations").toBeGreaterThan(0);
    return todos[todos.length - 1][1];
  }

  it("mensagem só com anexo é expressável: o CHECK cita attachment_url", () => {
    const check = ultimoCheckDeBody(SQL);
    expect(
      check.toLowerCase(),
      "sem citar attachment_url o CHECK não distingue 'vazio com anexo' de 'vazio sem nada', " +
        "então ou proíbe mensagem só com anexo ou libera mensagem totalmente vazia.",
    ).toContain("attachment_url");
  });

  it("o CHECK tolera string vazia, não só NULL", () => {
    const check = ultimoCheckDeBody(SQL).toLowerCase().replace(/\s+/g, " ");
    const toleraVazio = check.includes("coalesce(body, '')") || check.includes("btrim(body) = ''");
    expect(
      toleraVazio,
      'a UI publicada envia body = "" ao anexar arquivo. Um CHECK que só admite NULL ' +
        "quebra o chat em produção enquanto o frontend corrigido não é publicado.",
    ).toBe(true);
  });

  it("todo corpo que a tela de chat envia é aceito pelo CHECK", () => {
    const tela = readFileSync(
      join(import.meta.dirname, "..", "routes", "_authenticated", "painel.mensagens.$id.tsx"),
      "utf8",
    );
    const atribuicao = tela.match(/body:\s*([^,\n]+)/);
    expect(atribuicao, "atribuição de `body` não encontrada na tela de chat").toBeTruthy();
    const enviado = atribuicao![1];

    // A tela pode mandar o texto digitado, NULL ou string vazia. Só as duas últimas
    // dependem do ramo de anexo do CHECK; se ela manda alguma delas, o ramo precisa existir.
    const mandaVazio = /""|''|null/i.test(enviado);
    if (mandaVazio) {
      const check = ultimoCheckDeBody(SQL).toLowerCase();
      expect(
        check.includes("attachment_url"),
        `a tela envia \`body: ${enviado.trim()}\`, que só é válido pelo ramo de anexo do CHECK.`,
      ).toBe(true);
    }
  });
});

/**
 * Guarda nascida do resgate do PR #54 (fechado sem merge): a coluna `customer_notes`, sua UI
 * e o contrato entre `notes` e `customer_notes` chegaram à main, mas o CHECK de comprimento
 * ficou só em produção, sem migration que o criasse. Um banco recriado nasceria sem o teto.
 *
 * O teto do banco e o `maxLength` do campo no drawer precisam ser o MESMO número: se o campo
 * aceitar mais que o banco, o comprador recebe erro cru do Postgres ao salvar; se aceitar
 * menos, o teto do banco vira letra morta.
 */
describe("o teto de customer_notes existe nas migrations e bate com a UI", () => {
  it("alguma migration cria qci_customer_notes_len", () => {
    expect(
      /qci_customer_notes_len/i.test(SQL),
      "a constraint existe em produção mas nenhuma migration a cria: um banco recriado " +
        "(CI, restauração, preview) nasce sem o teto de caracteres.",
    ).toBe(true);
  });

  it("o teto do banco é igual ao maxLength do campo no drawer", () => {
    const naSql = [...SQL.matchAll(/length\(customer_notes\)\s*<=\s*(\d+)/gi)].map(([, n]) =>
      Number(n),
    );
    expect(naSql.length, "teto de customer_notes não encontrado nas migrations").toBeGreaterThan(0);
    const tetoBanco = naSql[naSql.length - 1];

    const drawer = readFileSync(
      join(import.meta.dirname, "..", "components", "quote-cart-drawer.tsx"),
      "utf8",
    );
    const bloco = drawer.slice(drawer.indexOf("item.customer_notes"));
    const naUi = bloco.match(/maxLength=\{(\d+)\}/);
    expect(naUi, "maxLength não encontrado no campo de customer_notes do drawer").toBeTruthy();

    expect(
      Number(naUi![1]),
      `banco aceita ${tetoBanco} caracteres e o campo aceita ${naUi![1]}. ` +
        "Divergência vira erro cru do Postgres para o comprador ou teto inútil no banco.",
    ).toBe(tetoBanco);
  });
});

/**
 * Guarda nascida de um defeito que ficou QUATRO MESES em silêncio: em 16/08/2026 a plataforma
 * Supabase passou a recusar todo `DELETE` direto em `storage.objects` a menos que a GUC
 * `storage.allow_delete_query` esteja em 'true'. Nenhuma das funções de limpeza deste projeto
 * setava a GUC, então nenhum arquivo foi removido desde então — e ninguém percebeu, porque o
 * erro cai num `EXCEPTION WHEN OTHERS` e a operação do usuário completa normalmente.
 *
 * Qualquer `DELETE` novo em `storage.objects` precisa do mesmo par de `set_config` em volta,
 * e o reset precisa vir DEPOIS de um eventual `GET DIAGNOSTICS ... ROW_COUNT`, porque `PERFORM`
 * sobrescreve `ROW_COUNT` e a função passaria a ler a contagem errada.
 */
describe("todo DELETE em storage.objects libera a GUC da plataforma", () => {
  /**
   * Último trecho de cada função, por nome. Segmenta por fronteira de `CREATE OR REPLACE
   * FUNCTION` em vez de casar até um delimitador de corpo: as migrations usam ora `$$`, ora
   * `$function$`, e um regex que procura um único delimitador atravessa funções vizinhas.
   * Como os arquivos são lidos em ordem, a última gravação de cada nome é a que vale no banco.
   */
  function trechosFinais(): Map<string, string> {
    const porNome = new Map<string, string>();
    for (const arquivo of readdirSync(DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      const texto = readFileSync(join(DIR, arquivo), "utf8");
      const inicios = [...texto.matchAll(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.(\w+)/gi)];
      inicios.forEach((m, i) => {
        const fim = i + 1 < inicios.length ? inicios[i + 1].index! : texto.length;
        porNome.set(m[1], texto.slice(m.index!, fim));
      });
    }
    return porNome;
  }

  it("nenhuma função apaga objeto sem setar storage.allow_delete_query", () => {
    const semGuc: string[] = [];
    for (const [nome, trecho] of trechosFinais()) {
      const sites = (trecho.match(/\bDELETE\s+FROM\s+storage\.objects\b/gi) ?? []).length;
      if (!sites) continue;
      const libera = (
        trecho.match(/set_config\(\s*'storage\.allow_delete_query'\s*,\s*'true'/gi) ?? []
      ).length;
      if (libera < sites) semGuc.push(`${nome} (${sites} DELETE, ${libera} liberações)`);
    }
    expect(
      semGuc,
      "a plataforma recusa DELETE direto em storage.objects sem a GUC; sem ela o apagamento " +
        "falha calado e o arquivo fica órfão para sempre.",
    ).toEqual([]);
  });

  it("o reset da GUC nunca vem antes de um GET DIAGNOSTICS ROW_COUNT", () => {
    const ordemErrada: string[] = [];
    for (const [nome, trecho] of trechosFinais()) {
      if (!/\bDELETE\s+FROM\s+storage\.objects\b/i.test(trecho)) continue;
      if (
        /set_config\(\s*'storage\.allow_delete_query'\s*,\s*'false'[\s\S]{0,80}?GET\s+DIAGNOSTICS[^;]*ROW_COUNT/i.test(
          trecho,
        )
      ) {
        ordemErrada.push(nome);
      }
    }
    expect(
      ordemErrada,
      "PERFORM sobrescreve ROW_COUNT: com o reset antes do GET DIAGNOSTICS a função lê a " +
        "contagem do set_config, não a do DELETE, e conclui o contrário do que aconteceu.",
    ).toEqual([]);
  });
});

describe("os campos de URL da empresa espelham os CHECKs do banco", () => {
  /*
   * `isHttpUrl` julga pelo construtor `URL`, que NORMALIZA antes de julgar; o
   * CHECK julga o texto cru que será gravado. Essas quatro formas passavam na
   * tela e morriam no banco com 23514 — e como o painel manda as 13 colunas
   * num único `.update()`, o perfil inteiro era perdido com uma mensagem
   * genérica, sem dizer qual campo errou.
   */
  const RECUSADAS = [
    "https:/exemplo.com.br",
    "https:exemplo.com.br",
    "https://exemplo.com/a b",
    "exemplo.com.br",
  ];
  const ACEITAS = ["https://exemplo.com.br", "HTTPS://EXEMPLO.COM", "http://exemplo.com/a%20b"];

  it("website recusa o que o CHECK companies_website_url recusa", () => {
    for (const v of RECUSADAS) {
      expect(
        companySchema.shape.website.safeParse(v).success,
        `website aceitou ${JSON.stringify(v)}, que o CHECK do banco recusa — o salvar do ` +
          'perfil morre com 23514 e o dono só vê "Valor não atende às regras de validação.".',
      ).toBe(false);
    }
  });

  it("website aceita URL que o CHECK aceita", () => {
    for (const v of ACEITAS) {
      expect(
        companySchema.shape.website.safeParse(v).success,
        `website recusou ${JSON.stringify(v)}, que o banco aceita — a tela ficou mais ` +
          "restrita que a regra real e bloqueia um endereço válido.",
      ).toBe(true);
    }
  });

  it("as redes sociais recusam URL malformada mas seguem aceitando handle", () => {
    for (const campo of ["instagram", "facebook", "linkedin"] as const) {
      const field = companySchema.shape[campo];
      for (const v of RECUSADAS.filter((x) => x.includes(":") || x.includes(" "))) {
        expect(
          field.safeParse(v).success,
          `${campo} aceitou ${JSON.stringify(v)}, que o CHECK do banco recusa.`,
        ).toBe(false);
      }
      expect(
        field.safeParse("@empresa").success,
        `${campo} recusou o handle @empresa, que o CHECK aceita de propósito — quem digita ` +
          "só o usuário não conseguiria salvar.",
      ).toBe(true);
    }
  });

  it("o espelho não aceita espaço em branco em nenhuma das formas", () => {
    // O CHECK usa `!~ '\s'`, que pega tab e quebra de linha, não só espaço.
    for (const v of ["https://exemplo.com\tx", "https://exemplo.com\nx", "@emp resa"]) {
      expect(
        companySchema.shape.instagram.safeParse(v).success,
        `instagram aceitou ${JSON.stringify(v)} com espaço em branco; o CHECK recusa.`,
      ).toBe(false);
    }
  });
});

describe("a tela de leads sobrevive a um status que ela não conhece", () => {
  const leads = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.leads.tsx"),
    "utf8",
  );

  it("nenhum acesso indexa STATUS_META direto", () => {
    /*
     * `leads.status` vem do banco, e o banco aceita o que a constraint
     * permitir. `20261218070000` liberou `archived`, que o frontend publicado
     * não sabia desenhar: `STATUS_META[lead.status].className` virava
     * `undefined.className`, e como o router define `defaultErrorComponent`
     * sem errorComponent por rota, a página inteira de leads era trocada pela
     * tela de erro — por causa de UM lead. O próximo status novo repetiria
     * isso, então o acesso tem que passar sempre pelo fallback.
     */
    const diretos = [...leads.matchAll(/STATUS_META\s*\[/g)].length;
    const naDefinicao = [...leads.matchAll(/STATUS_META\[status as LeadStatus\]/g)].length;
    expect(
      diretos - naDefinicao,
      "painel.leads.tsx voltou a indexar STATUS_META direto; use statusMeta(), que tem " +
        "fallback para status que a tela ainda não conhece.",
    ).toBe(0);
  });

  it("o fallback existe e não depende do union de tipos", () => {
    expect(
      /function statusMeta\(status: string\)/.test(leads),
      "statusMeta precisa receber `string`, não LeadStatus: tipar com o union faz o TypeScript " +
        "achar que o acesso é seguro e apaga justamente o caso que quebra em produção.",
    ).toBe(true);
    expect(
      /STATUS_META\[status as LeadStatus\]\s*\?\?/.test(leads),
      "statusMeta perdeu o `??` — sem ele um status desconhecido volta a virar undefined.",
    ).toBe(true);
  });
});

describe("a fila de perguntas é recortada pela empresa, não só pelo RLS", () => {
  const perguntas = readFileSync(
    join(import.meta.dirname, "..", "routes", "_authenticated", "painel.perguntas.tsx"),
    "utf8",
  );

  it("a consulta filtra por company_id", () => {
    /*
     * A tela dependia só do RLS. Desde que `20261218060000` deu ao autor da
     * pergunta o direito de ler a própria pergunta, o RLS deixou de ser o
     * recorte certo: a pergunta que o próprio dono fez na loja de outra
     * empresa passou a caber no SELECT dele e apareceria na fila de moderação
     * dele, sem que ele possa respondê-la.
     */
    expect(
      /\.eq\("company_id", companyId!\)/.test(perguntas),
      "painel.perguntas.tsx não recorta product_questions por company_id; a fila de " +
        "moderação passa a mostrar pergunta de outra empresa.",
    ).toBe(true);
  });

  it("a consulta espera o companyId antes de rodar", () => {
    expect(
      /enabled: !!user && !!companyId/.test(perguntas),
      "sem `enabled` esperando companyId, a primeira execução manda company_id=null e a " +
        "fila aparece vazia antes de carregar.",
    ).toBe(true);
    expect(
      /queryKey: \["painel-questions", companyId, filter\]/.test(perguntas),
      "a queryKey precisa conter companyId, senão o cache de uma empresa é servido para outra.",
    ).toBe(true);
  });
});

/**
 * NEG-03 e DAD-03, juntos porque um abre a porta do outro.
 *
 * `extract_storage_path` é chamada por índices funcionais de `product_images` e
 * `kits`; com o EXECUTE retirado de `authenticated`, dono e admin recebem 42501
 * ao publicar foto ou kit. A função em `public` NÃO pode ser liberada de novo:
 * ela é RPC (schema exposto). A guarda exige que o índice chame a cópia em
 * `private` e que a função em `public` continue fechada.
 *
 * Do outro lado, as duas funções de limpeza apagavam o caminho gravado na linha
 * sem conferir a pasta — a loja 2 apagava o logo da loja 1. A guarda exige que
 * cada `DELETE FROM storage.objects` delas esteja atrás da checagem de pasta.
 */
describe("foto, kit e dono do arquivo", () => {
  const indiceDe = (nome: string, sql: string) => {
    const achados = [
      ...sql.matchAll(
        new RegExp(
          String.raw`CREATE\s+INDEX\s+(?:IF NOT EXISTS\s+)?` + nome + String.raw`[\s\S]*?\)\)\);`,
          "gi",
        ),
      ),
    ];
    expect(achados.length, `índice ${nome} não encontrado nas migrations`).toBeGreaterThan(0);
    return achados[achados.length - 1][0];
  };

  it.each(["idx_product_images_storage_path", "idx_kits_cover_storage_path"])(
    "%s não depende do EXECUTE de uma função exposta como RPC",
    (nome) => {
      expect(
        indiceDe(nome, SQL),
        `${nome} chama public.extract_storage_path, cujo EXECUTE não existe para authenticated ` +
          "— todo INSERT/UPDATE na tabela falha com 42501 (NEG-03).",
      ).not.toMatch(/public\.extract_storage_path\s*\(/);
    },
  );

  it("a função em public segue sem EXECUTE para anon e authenticated", () => {
    // Só o que vem DEPOIS do último REVOKE vale: um GRANT antigo é histórico.
    const lista = comandos(SQL).filter(
      (c) =>
        /^GRANT\s+EXECUTE[\s\S]*ON\s+FUNCTION\s+public\.extract_storage_path/i.test(c) ||
        /^REVOKE[\s\S]*ON\s+FUNCTION\s+public\.extract_storage_path/i.test(c),
    );
    expect(lista.length, "nenhum REVOKE/GRANT de public.extract_storage_path").toBeGreaterThan(0);
    const ultimaRevogacao = lista.reduce((ultimo, c, i) => (/^REVOKE/i.test(c) ? i : ultimo), -1);
    expect(ultimaRevogacao, "nenhum REVOKE de public.extract_storage_path").toBeGreaterThanOrEqual(
      0,
    );
    for (const grant of lista.slice(ultimaRevogacao + 1)) {
      expect(
        grant,
        "extract_storage_path liberada para quem não é service_role vira RPC pública",
      ).not.toMatch(/TO\s+(?:[^;]*\s)?(?:anon|authenticated|PUBLIC)\b/i);
    }
  });

  it.each(["companies_cleanup_assets", "product_images_delete_storage"])(
    "%s só apaga arquivo dentro da pasta da empresa",
    (fn) => {
      const corpo = corpoDaUltimaDefinicao(SQL, fn);
      const apagadores = [...corpo.matchAll(/DELETE\s+FROM\s+storage\.objects/gi)];
      expect(apagadores.length, `${fn} não apaga mais nada — função esvaziada`).toBeGreaterThan(0);
      // Cada DELETE precisa estar dentro de um ramo que já comparou a pasta:
      // é o `IF left(v_path, length(v_prefix)) <> v_prefix THEN … ELSE <DELETE>`.
      const guardas = [
        ...corpo.matchAll(
          /left\s*\(\s*v_path\s*,\s*length\s*\(\s*v_prefix\s*\)\s*\)\s*<>\s*v_prefix/gi,
        ),
      ].length;
      expect(
        guardas,
        `${fn} apaga ${apagadores.length} vez(es) com ${guardas} checagem(ns) de pasta: ` +
          "sem a checagem, qualquer conta cadastrada apaga o arquivo de outra (DAD-03).",
      ).toBeGreaterThanOrEqual(apagadores.length);
    },
  );
});

/**
 * BD-03 / OPER-02 (E098): toda migration nova precisa dizer como voltar.
 *
 * O cabeçalho é um bloco `-- VOLTA:` com o SQL que desfaz a mudança, ou a
 * linha `-- VOLTA: sem volta` seguida do motivo. Sem isso, o caminho de volta
 * é improvisado no meio do incidente — e as 180 migrations antigas não têm,
 * por isso a regra vale só a partir da data de corte.
 */
const CORTE_VOLTA = "20261227240000";

function migrationsSemVolta(): string[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .filter((f) => f.slice(0, 14) > CORTE_VOLTA)
    .filter((f) => {
      const texto = readFileSync(join(DIR, f), "utf8");
      // O motivo tem de estar na mesma linha da frase "sem volta".
      if (/^--\s*VOLTA:\s*sem volta\s*\(.+\).*$/im.test(texto)) return false;
      // Ou um bloco com o SQL de volta (pelo menos uma instrução SQL junto).
      return !/^--\s*VOLTA:(?!\s*sem volta)[\s\S]*?\b(ALTER|DROP|CREATE|DELETE|UPDATE|INSERT|GRANT|REVOKE|COMMENT)\b/im.test(
        texto,
      );
    });
}

describe("toda migration nova diz como voltar (E098)", () => {
  it("nenhuma migration após o corte está sem o cabeçalho -- VOLTA:", () => {
    const semVolta = migrationsSemVolta();
    expect(
      semVolta,
      `migration sem cabeçalho "-- VOLTA:" (SQL de volta) ou "-- VOLTA: sem volta (motivo)": ${semVolta.join(", ")}`,
    ).toEqual([]);
  });

  it("as migrations atuais depois do corte já cumprem a regra", () => {
    // Guarda contra o filtro quebrar e passar sem olhar nenhum arquivo.
    const novas = readdirSync(DIR)
      .filter((f) => f.endsWith(".sql"))
      .filter((f) => f.slice(0, 14) > CORTE_VOLTA);
    expect(novas.length).toBeGreaterThan(0);
  });
});
