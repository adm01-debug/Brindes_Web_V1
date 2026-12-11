-- Agenda o reindex automático da busca semântica (pgvector), que nunca rodou.
--
-- `ROADMAP.md` §3.1 registrava a pendência: "definir EMBEDDINGS_HOOK_SECRET e
-- SUPABASE_SERVICE_ROLE_KEY no Vercel e agendar o reindex". A chave de
-- serviço já existia no Vercel; o segredo do hook e o agendamento, não.
-- `POST /api/public/hooks/embeddings` existe desde a PR #28 e funciona
-- (testado manualmente), mas sem `cron.schedule` nenhum produto novo ou
-- editado entra na busca vetorial sem reindex manual pelo painel.
--
-- O segredo não entra em texto puro aqui: foi gravado em
-- `vault.secrets` (nome `embeddings_hook_secret`) via `execute_sql`, fora de
-- migration, com o mesmo valor configurado em `EMBEDDINGS_HOOK_SECRET` no
-- Vercel. Esta função só lê o valor decriptado pelo nome.

CREATE OR REPLACE FUNCTION public.cron_reindex_embeddings(
  _base_url text DEFAULT 'https://brindes-web-v1.vercel.app'
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id bigint;
  v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'embeddings_hook_secret'
  LIMIT 1;

  IF v_secret IS NULL THEN
    RAISE WARNING 'cron_reindex_embeddings: segredo embeddings_hook_secret não encontrado no vault; job pulado';
    RETURN NULL;
  END IF;

  -- pg_net é assíncrono: devolve o id da requisição e não bloqueia o cron.
  -- A resposta pode ser inspecionada em net._http_response. O endpoint é
  -- incremental (só regrava produto cujo texto indexado mudou) e processa até
  -- 100 produtos por chamada; com 12 produtos no catálogo atual uma chamada
  -- por execução basta.
  SELECT net.http_post(
    url := _base_url || '/api/public/hooks/embeddings',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-embeddings-secret', v_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cron_reindex_embeddings(text) FROM PUBLIC, anon, authenticated;

-- Uma vez por dia, de madrugada, fora do horário do indexnow (04:20) e do
-- rollup de web vitals (02:00) para não concorrer por `pg_net` no mesmo
-- minuto.
SELECT cron.unschedule('embeddings-reindex-daily')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'embeddings-reindex-daily');

SELECT cron.schedule(
  'embeddings-reindex-daily',
  '40 4 * * *',
  $cmd$ SELECT public.cron_reindex_embeddings(); $cmd$
);
