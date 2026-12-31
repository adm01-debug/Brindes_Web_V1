import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { withRetry } from "@/lib/fetch-retry";
import { serverSupabaseKey, serverSupabaseUrl } from "@/integrations/supabase/env.server";

// Sonda sem retry próprio: a tentativa única já é a resposta e a causa vai para
// o log uma vez. Quem repete a chamada é o monitor.
const SONDAGEM = {
  retries: 0,
  timeoutMs: 2_000,
  totalBudgetMs: 3_000,
  label: "health.db",
} as const;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

/**
 * Consulta o banco com a chave pública. Devolve `true` só quando a resposta
 * chega sem erro — é a mesma sonda que o GET já fazia desde a criação.
 */
export async function bancoResponde(): Promise<boolean> {
  try {
    const supabase = createClient(serverSupabaseUrl()!, serverSupabaseKey()!, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    });
    await withRetry(
      async () => {
        const { error } = await supabase
          .from("companies")
          .select("id", { count: "exact", head: true })
          .limit(1);
        if (error) throw error;
      },
      { ...SONDAGEM },
    );
    return true;
  } catch (erro) {
    // Sem esta linha, `db: down` chegava ao monitor sem a causa: banco fora,
    // chave errada e projeto pausado ficavam indistinguíveis no log.
    console.error("[health] banco:", erro);
    return false;
  }
}

/**
 * A chave administrativa existe neste runtime? Mesma regra de
 * `src/integrations/supabase/client.server.ts`, sem instanciar o cliente e
 * sem devolver nome ou valor de variável — só o booleano.
 */
export function gravacaoDisponivel(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.SUPABASE_URL && (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY));
}

function versaoNoAr(): string | null {
  return process.env.APP_COMMIT ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null;
}

/** Monta o corpo do health. `bancoOk` vem de `bancoResponde()`. */
export function relatorioDeSaude(bancoOk: boolean, inicio: number): Record<string, unknown> {
  const status = bancoOk ? "ok" : "degraded";
  return {
    status,
    service: "brindeshub",
    time: new Date().toISOString(),
    db: bancoOk ? "ok" : "down",
    server_writes: gravacaoDisponivel(),
    commit: versaoNoAr(),
    latency_ms: Date.now() - inicio,
  };
}

// Endpoint público de health-check — usado por uptime monitors (UptimeRobot,
// BetterStack, Pingdom) e pelo workflow de deploy para verificar app + banco em
// uma chamada. HEAD devolve o mesmo status do GET, sem corpo: monitor que usa
// HEAD precisa acusar banco fora do ar.
export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: CORS }),
      HEAD: async () => {
        const inicio = Date.now();
        const bancoOk = await bancoResponde();
        // Sem corpo no HEAD, o relatório ainda é montado para o log do servidor
        // carregar a mesma versão e o mesmo estado do GET.
        console.log("[health] HEAD", JSON.stringify(relatorioDeSaude(bancoOk, inicio)));
        return new Response(null, {
          status: bancoOk ? 200 : 503,
          headers: { "X-Health-Db": bancoOk ? "ok" : "down", ...CORS },
        });
      },
      GET: async () => {
        const inicio = Date.now();
        const result = relatorioDeSaude(await bancoResponde(), inicio);

        return new Response(JSON.stringify(result), {
          status: result.status === "ok" ? 200 : 503,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});
