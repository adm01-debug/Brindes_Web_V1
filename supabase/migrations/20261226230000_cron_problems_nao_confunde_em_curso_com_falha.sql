-- Corrige o falso-positivo do watchdog de cron.
--
-- Causa medida em produção: `cron_problems` tratava como 'failed' qualquer
-- status diferente de 'succeeded'. O pg_cron registra a linha do run com
-- status 'scheduled' e a atualiza quando a execução termina, então todo job
-- que estava rodando no instante do watchdog virava "falha".
--
-- Prova: no run de 26/12 14:30 o cron-watchdog gravou `cron_failed` para
-- `company-stats-refresh` com last_run = 14:30:00.304036, mas o run das 14:30
-- do próprio job terminou `succeeded` às 14:30:00.210971 — o watchdog olhou a
-- linha da execução seguinte, ainda em curso. Entre 27/08 e 26/12 a regra
-- antiga gerou 2.962 eventos `cron_failed` e 145 `cron_never_ran`, todos
-- falsos: `cron.job_run_details` nunca teve um run com status de falha, e
-- `cron_problems()` devolve zero linhas com o critério corrigido.
--
-- Regra nova: run sem `end_time` está EM CURSO, não falhou. Só vira problema
-- se ficou em curso além da tolerância do próprio agendamento
-- (`cron_schedule_max_age`), o que aí sim é run travado. Falha de verdade é o
-- que o pg_cron marcou como 'failed'.
--
-- Mesma assinatura e mesmas colunas: `get_cron_problems()` e o painel de
-- observabilidade continuam funcionando sem mudança.

CREATE OR REPLACE FUNCTION public.cron_problems()
RETURNS TABLE(jobname text, schedule text, problem text, detail text, last_run timestamp with time zone)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'cron'
AS $function$
  WITH latest AS (
    SELECT DISTINCT ON (d.jobid)
      d.jobid, d.start_time, d.end_time, d.status, d.return_message
    FROM cron.job_run_details d
    ORDER BY d.jobid, d.start_time DESC
  ),
  classificado AS (
    SELECT
      j.jobname::text  AS jobname,
      j.schedule::text AS schedule,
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
  )
  SELECT
    c.jobname,
    c.schedule,
    CASE
      WHEN c.run_id IS NULL THEN 'never_ran'
      WHEN c.status = 'failed' THEN 'failed'
      ELSE 'stalled'
    END,
    CASE
      WHEN c.run_id IS NULL THEN 'Nunca executou desde o agendamento.'
      WHEN c.status = 'failed' THEN left(COALESCE(c.return_message, c.status), 500)
      ELSE 'Sem execução concluída desde ' || to_char(c.start_time, 'YYYY-MM-DD HH24:MI') ||
           ' (tolerância ' || public.cron_schedule_max_age(c.schedule)::text || ').'
    END,
    c.start_time
  FROM classificado c
  WHERE c.run_id IS NULL
     OR c.status = 'failed'
     OR (NOT c.em_curso
         AND (c.end_time IS NULL
              OR c.start_time < now() - public.cron_schedule_max_age(c.schedule)));
$function$;

REVOKE ALL ON FUNCTION public.cron_problems() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cron_problems() TO service_role;
