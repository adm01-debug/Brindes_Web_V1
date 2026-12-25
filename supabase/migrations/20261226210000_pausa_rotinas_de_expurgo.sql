-- Pausa as rotinas de expurgo: a regra é guardar tudo, sempre auditável.
-- Nada é apagado, agendamento nenhum é removido e nenhuma tabela muda. Pode rodar mais de uma vez.
--
-- Para religar (só com ordem do dono):
--   SELECT cron.alter_job(jobid, active := true) FROM cron.job
--    WHERE jobname IN ('audit-log-purge-monthly', 'leads_purge_job', 'product-views-daily-purge', 'security_events_purge_job', 'storage-purge-chat-attachments', 'storage-purge-kit-assets', 'storage-purge-orphans-company-assets', 'storage-purge-orphans-product-images', 'storage-cleanup-worker');
--
-- Rotinas que continuam rodando e só deixam de apagar. Para religar, recriar a função
-- com o trecho retirado abaixo:
--   web_vitals_rollup: DELETE FROM public.web_vitals_events WHERE created_at < now() - INTERVAL '7 days';

DO $pausa$
DECLARE
  r record;
BEGIN
  -- Sem pg_cron (ensaio do zero no CI, banco local) não há o que pausar.
  IF to_regclass('cron.job') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'cron' AND p.proname = 'alter_job')
     OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('cron.job') AND attname = 'active') THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT jobid FROM cron.job
     WHERE active AND jobname IN (
       'audit-log-purge-monthly',
       'leads_purge_job',
       'product-views-daily-purge',
       'security_events_purge_job',
       'storage-purge-chat-attachments',
       'storage-purge-kit-assets',
       'storage-purge-orphans-company-assets',
       'storage-purge-orphans-product-images',
       'storage-cleanup-worker'
     )
  LOOP
    PERFORM cron.alter_job(r.jobid, active := false);
  END LOOP;
END
$pausa$;

CREATE OR REPLACE FUNCTION public.web_vitals_rollup(_day date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_end   DATE := COALESCE(_day, (now() AT TIME ZONE 'UTC')::date - 1);
  -- Quando chamado sem argumento (cron), reprocessa D-1..D-3 para fechar lacunas.
  v_start DATE := CASE WHEN _day IS NULL THEN v_end - 2 ELSE v_end END;
  v_rows  INTEGER := 0;
  v_n     INTEGER;
  v_day   DATE;
BEGIN
  FOR v_day IN SELECT generate_series(v_start, v_end, INTERVAL '1 day')::date LOOP
    INSERT INTO public.web_vitals_daily AS d (day, metric, route, samples, p75, updated_at)
    SELECT v_day, metric, route, count(*), percentile_cont(0.75) WITHIN GROUP (ORDER BY value), now()
    FROM public.web_vitals_events
    WHERE created_at >= v_day AND created_at < v_day + INTERVAL '1 day'
    GROUP BY metric, route
    ON CONFLICT (day, metric, route) DO UPDATE SET
      samples    = EXCLUDED.samples,
      p75        = EXCLUDED.p75,
      updated_at = now();
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_rows := v_rows + v_n;
  END LOOP;

  -- Retenção: eventos brutos vivem 7 dias (a janela de reprocesso cabe dentro disso).
  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.
  RETURN v_rows;
END;
$function$;
