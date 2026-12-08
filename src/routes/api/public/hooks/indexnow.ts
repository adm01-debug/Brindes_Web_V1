import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL, sitemapSupabase } from "@/lib/sitemap-xml";
import { getClientIp } from "@/lib/client-ip";
import { fetchWithRetry } from "@/lib/fetch-retry";

/**
 * Notificação de indexação (IndexNow) para conteúdo novo ou atualizado.
 *
 * Contexto: o antigo "sitemap ping" do Google foi desativado em 2023, e o
 * Bing/Yandex/Seznam padronizaram o IndexNow. Em vez de esperar o recrawl
 * natural (dias a semanas para catálogos grandes), empurramos as URLs que
 * mudaram na janela recente.
 *
 * Roda sob `/api/public/*`, que não passa pelo gate de autenticação do site
 * publicado. O comentário original considerava isso aceitável porque o handler
 * "só faz leituras públicas" — mas ele não é barato nem sem efeito externo:
 * duas consultas de até 5.000 linhas e uma submissão de até 5.000 URLs a um
 * serviço de terceiros, com a JANELA escolhida por quem chama (até 30 dias).
 * Sem nenhuma barreira, qualquer um na internet podia repetir isso em laço:
 * carga no banco e, do lado do IndexNow, throttle e reputação ruim para o
 * nosso host.
 *
 * Proteção em duas camadas, sem exigir configuração para funcionar:
 *
 *  1. Se `INDEXNOW_HOOK_SECRET` estiver definido, o segredo passa a ser
 *     OBRIGATÓRIO (header `x-indexnow-secret`), comparado em tempo constante.
 *     É o modo recomendado.
 *  2. Sem o segredo configurado, o endpoint continua funcionando, mas com
 *     rate limit por IP e com a janela FIXA no padrão — quem chama deixa de
 *     poder amplificar o custo.
 *
 * Agendamento: `20261202140100_schedule_indexnow.sql` cria a função
 * `cron_ping_indexnow()` e o job `indexnow-daily` (04:20 UTC, diário). Antes
 * dela o comentário dizia "Chamado por pg_cron" sem nenhum `cron.schedule`
 * existente — a notificação nunca rodava. Verificado em produção em 06/12/2026:
 * o job existe e está `active = true`.
 */
const INDEXNOW_KEY = "9031f15c6939ccf1aea65b92be27ee3c";
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** Teto por requisição do protocolo é 10.000; usamos folga. */
const MAX_URLS = 5000;
/** Janela padrão em horas — deve cobrir o intervalo do agendamento. */
const DEFAULT_WINDOW_HOURS = 25;

const HOST = new URL(SITE_URL).host;

/** Rate limit do modo sem segredo: poucas execuções por hora bastam. */
const RATE_MAX = 4;
const RATE_WINDOW_MS = 60 * 60_000;
const MAX_BUCKETS = 1_000;
const buckets = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const fresh = (buckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX) {
    buckets.set(ip, fresh);
    return true;
  }
  fresh.push(now);
  buckets.set(ip, fresh);
  if (buckets.size > MAX_BUCKETS) {
    const cutoff = now - RATE_WINDOW_MS;
    for (const [k, v] of buckets) {
      const kept = v.filter((t) => t > cutoff);
      if (kept.length === 0) buckets.delete(k);
      else buckets.set(k, kept);
    }
  }
  return false;
}

/**
 * Comparação em tempo constante. `a === b` sai no primeiro byte diferente e
 * vaza, pelo tempo de resposta, quanto do segredo o atacante já acertou.
 * Feito à mão porque `node:crypto` não está disponível em todo target de
 * deploy (Worker).
 */
function segredoConfere(enviado: string, esperado: string): boolean {
  if (enviado.length !== esperado.length) return false;
  let diff = 0;
  for (let i = 0; i < esperado.length; i++) {
    diff |= enviado.charCodeAt(i) ^ esperado.charCodeAt(i);
  }
  return diff === 0;
}

export const Route = createFileRoute("/api/public/hooks/indexnow")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = (payload: unknown, status = 200) =>
          new Response(JSON.stringify(payload), {
            status,
            headers: { "Content-Type": "application/json" },
          });

        const esperado = process.env.INDEXNOW_HOOK_SECRET;
        const autenticado = Boolean(
          esperado && segredoConfere(request.headers.get("x-indexnow-secret") ?? "", esperado),
        );

        if (esperado && !autenticado) {
          return json({ ok: false, error: "não autorizado" }, 401);
        }

        if (!esperado && rateLimited(getClientIp(request))) {
          return json({ ok: false, error: "muitas requisições" }, 429);
        }

        let windowHours = DEFAULT_WINDOW_HOURS;
        // A janela só é configurável por quem provou ser o agendador: é ela que
        // define o custo da operação.
        if (autenticado) {
          try {
            const body = (await request.json()) as { windowHours?: number };
            if (typeof body?.windowHours === "number" && body.windowHours > 0) {
              // Limite superior evita reenviar o catálogo inteiro por engano.
              windowHours = Math.min(body.windowHours, 24 * 30);
            }
          } catch {
            // Corpo vazio ou inválido: seguimos com a janela padrão.
          }
        }

        const since = new Date(Date.now() - windowHours * 3600_000).toISOString();

        try {
          const supabase = sitemapSupabase();

          // Mesmos filtros do sitemap: nada que não seja indexável entra aqui.
          const [products, companies] = await Promise.all([
            supabase
              .from("products")
              .select("id")
              .eq("is_active", true)
              .is("deleted_at", null)
              .eq("moderation_status", "approved")
              .gte("updated_at", since)
              .limit(MAX_URLS),
            supabase
              .from("companies")
              .select("slug")
              .eq("status", "approved")
              .gte("updated_at", since)
              .limit(MAX_URLS),
          ]);

          // Erro de consulta NÃO pode virar "nenhuma alteração na janela".
          // Era o que acontecia: `products.data ?? []` descartava o erro, a
          // lista saía vazia e o endpoint respondia
          // `{ ok: true, submitted: 0, reason: "nenhuma alteração na janela" }`
          // — indistinguível de "deu tudo certo e não havia novidade". Numa
          // queda de banco, a indexação simplesmente parava em silêncio.
          if (products.error) throw products.error;
          if (companies.error) throw companies.error;

          const urlList = [
            ...(products.data ?? []).map((p) => `${SITE_URL}/produto/${p.id}`),
            ...(companies.data ?? [])
              .filter((c) => !!c.slug)
              .map((c) => `${SITE_URL}/empresa/${c.slug}`),
          ].slice(0, MAX_URLS);

          if (urlList.length === 0) {
            return json({ ok: true, submitted: 0, reason: "nenhuma alteração na janela" });
          }

          // `fetchWithRetry` respeita `Retry-After` em 429/503 e repete 5xx
          // transitório dentro do budget. Antes era `fetch` puro: um 429 do
          // IndexNow (throttle) fazia a submissão inteira ser perdida até o
          // ciclo diário seguinte.
          const res = await fetchWithRetry(
            INDEXNOW_ENDPOINT,
            {
              method: "POST",
              headers: { "Content-Type": "application/json; charset=utf-8" },
              body: JSON.stringify({
                host: HOST,
                key: INDEXNOW_KEY,
                keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
                urlList,
              }),
            },
            { label: "indexnow", totalBudgetMs: 8_000 },
          );

          // 200/202 = aceito; 4xx restante = recusa definitiva do IndexNow.
          return json({ ok: res.ok, status: res.status, submitted: urlList.length });
        } catch (err) {
          // Nunca propagamos 5xx para o agendador: ele apenas repetiria o ciclo.
          return json({ ok: false, error: (err as Error).message }, 200);
        }
      },
    },
  },
});
