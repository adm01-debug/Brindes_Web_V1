-- Agenda a notificação de indexação (IndexNow), que nunca rodou.
--
-- O endpoint `/api/public/hooks/indexnow` existe, a chave de verificação está
-- publicada em `public/<chave>.txt`, e o comentário do próprio arquivo dizia
-- "Chamado por pg_cron". Mas NENHUMA migration criava o `cron.schedule` —
-- conferido em todas as 113. Ou seja: a feature existia inteira, sem gatilho,
-- e o Bing/Yandex nunca foram avisados de produto novo. Para um catálogo que
-- vive de busca orgânica, é recrawl esperando dias em vez de minutos.
--
-- O endpoint é idempotente e, sem `INDEXNOW_HOOK_SECRET` configurado no host,
-- aceita chamada anônima com rate limit de 4/hora por IP e janela fixa de 25h —
-- compatível com uma execução diária. Se o segredo for configurado depois, o
-- endpoint passa a exigi-lo e este job precisa levar o header; está anotado na
-- função.

CREATE OR REPLACE FUNCTION public.cron_ping_indexnow(
  _base_url text DEFAULT 'https://brinde-gallery.lovable.app'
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

-- Uma vez por dia, de madrugada. A janela padrão do endpoint é de 25h, com
-- folga de uma hora sobre o intervalo, para nenhuma alteração escapar.
SELECT cron.unschedule('indexnow-daily')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'indexnow-daily');

SELECT cron.schedule('indexnow-daily', '20 4 * * *', $cmd$ SELECT public.cron_ping_indexnow(); $cmd$);
