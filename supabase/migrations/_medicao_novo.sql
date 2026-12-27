CREATE OR REPLACE FUNCTION public.cron_problems()
RETURNS TABLE(jobname text, schedule text, problem text, detail text, last_run timestamp with time zone)
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'cron'
AS $function$
BEGIN
  INSERT INTO public.cron_job_primeira_visao (jobid, jobname)
  SELECT j.jobid, j.jobname::text FROM cron.job j
  ON CONFLICT (jobid) DO NOTHING;

  RETURN QUERY
  WITH recentes AS (
    SELECT d.jobid, d.start_time, d.end_time, d.status, d.return_message
      FROM cron.job_run_details d
     WHERE d.start_time >= (
       SELECT min(x.start_time)
         FROM (SELECT d2.start_time
                 FROM cron.job_run_details d2
                 ORDER BY d2.start_time DESC
                LIMIT (SELECT count(*) FROM cron.job)) x
     )
  ),
  latest AS (
    SELECT DISTINCT ON (r.jobid)
      r.jobid, r.start_time, r.end_time, r.status, r.return_message
    FROM recentes r
    ORDER BY r.jobid, r.start_time DESC
  ),
  classificado AS (
    SELECT
      j.jobname::text  AS jobname,
      j.schedule::text AS schedule,
      j.active         AS ativo,
      COALESCE(v.visto_em, clock_timestamp()) AS referencia,
      l.jobid          AS run_id,
      l.start_time     AS start_time,
      l.end_time       AS end_time,
      l.status         AS status,
      l.return_message AS return_message,
      (l.jobid IS NOT NULL
       AND l.end_time IS NULL
       AND l.status = 'scheduled'
       AND l.start_time >= now() - public.cron_schedule_max_age(j.schedule::text)) AS em_curso
    FROM cron.job j
    LEFT JOIN latest l ON l.jobid = j.jobid
    LEFT JOIN public.cron_job_primeira_visao v ON v.jobid = j.jobid
  )
  SELECT
    c.jobname,
    c.schedule,
    CASE
      WHEN c.status = 'failed' THEN 'failed'
      WHEN c.run_id IS NULL THEN 'never_ran'
      ELSE 'stalled'
    END,
    CASE
      WHEN c.status = 'failed' THEN left(COALESCE(c.return_message, c.status), 500)
      WHEN c.run_id IS NULL THEN 'Nunca executou; ja se passaram duas ocorrencias esperadas do horario.'
      ELSE 'Sem execucao concluida desde ' || to_char(c.start_time, 'YYYY-MM-DD HH24:MI') ||
           ' (tolerancia ' || public.cron_schedule_max_age(c.schedule)::text || ').'
    END,
    c.start_time
  FROM classificado c
  WHERE
    c.status = 'failed'
    OR (c.ativo
        AND CASE
              WHEN c.run_id IS NULL
                THEN c.referencia < clock_timestamp() - 2 * public.cron_schedule_max_age(c.schedule)
              WHEN c.em_curso
                THEN false
              WHEN c.end_time IS NULL
                THEN c.start_time < clock_timestamp() - interval '1 minute'
              ELSE c.start_time < clock_timestamp() - public.cron_schedule_max_age(c.schedule)
            END);
END;
$function$;