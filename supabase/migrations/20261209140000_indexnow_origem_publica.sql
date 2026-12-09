-- O cron diário do IndexNow mandava o ping para o host morto do Lovable.
--
-- `20261202140100_schedule_indexnow.sql` agendou `cron_ping_indexnow()` sem
-- argumento, e o parâmetro `_base_url` tem default
-- `https://brinde-gallery.lovable.app`. Esse host responde 500 desde 07/12,
-- quando o site passou a ser servido pelo Vercel — ou seja, desde então o job
-- "indexnow-daily" faz um POST para um 500 todos os dias às 04:20 UTC, com
-- sucesso do ponto de vista do pg_net (o cron não falha, só o alvo é que não
-- existe). Bing e Yandex nunca foram avisados de produto novo.
--
-- O default passa a ser a mesma origem que o resto do site anuncia
-- (`SITE_URL` em `src/lib/site-url.ts`, com `VITE_SITE_URL` por cima quando
-- configurado). Continuamos passando a URL por argumento no cron para que a
-- origem fique visível em `cron.job` — quem auditar não precisa abrir a função.

CREATE OR REPLACE FUNCTION public.cron_ping_indexnow(
  _base_url text DEFAULT 'https://brindes-web-v1.vercel.app'
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id bigint;
BEGIN
  -- pg_net é assíncrono: devolve o id da requisição e não bloqueia o cron.
  -- A resposta pode ser inspecionada em net._http_response.
  --
  -- Se `INDEXNOW_HOOK_SECRET` passar a existir no host, acrescentar aqui:
  --   'x-indexnow-secret', '<segredo>'
  -- nos headers — de preferência lido de supabase_vault, não escrito aqui.
  SELECT net.http_post(
    url := _base_url || '/api/public/hooks/indexnow',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cron_ping_indexnow(text) FROM PUBLIC, anon, authenticated;

-- Reagenda com a origem explícita: mesma janela de 25h do endpoint, uma vez
-- por dia de madrugada (o endpoint tem janela fixa e rate limit de 4/hora por
-- IP, então uma execução diária é o desenho previsto).
SELECT cron.unschedule('indexnow-daily')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'indexnow-daily');

SELECT cron.schedule(
  'indexnow-daily',
  '20 4 * * *',
  $cmd$ SELECT public.cron_ping_indexnow('https://brindes-web-v1.vercel.app'); $cmd$
);
