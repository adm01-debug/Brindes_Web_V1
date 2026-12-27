-- Job recem-agendado nao e job travado
--
-- Causa (medida em 27/12/2026, minutos depois do deploy da #177):
-- `cron_problems()` respondeu 1 problema real de dados e um falso:
--
--   notifications_purge_job | 10 4 * * 0 | never_ran |
--   'Nunca executou desde o agendamento.'
--
-- O job tinha acabado de ser criado pela #177 (semanal, domingo 04:10) e o
-- relogio de producao era sabado 27/12 14:56 UTC. Ou seja: zero execucoes
-- perdidas, porque a primeira ainda nao tinha chegado.
--
-- `never_ran` so significa alguma coisa depois que passou uma ocorrencia
-- esperada do horario. Se um job falhar antes disso, quem pega e `stalled`
-- (a ocorrencia passou e nao terminou). A tolerancia vem da propria
-- `cron_schedule_max_age()`; se ela nao souber ler o horario, nao esconde o
-- problema (fallback: continua alarmando).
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
      j.active         AS ativo,
      j.installed_on   AS agendado_em,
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
      WHEN c.run_id IS NULL AND COALESCE(c.agendado_em, 'infinity'::timestamptz) >= now() - public.cron_schedule_max_age(c.schedule::text)
        THEN 'recem_agendado'
      WHEN c.run_id IS NULL THEN 'never_ran'
      WHEN c.status = 'failed' THEN 'failed'
      ELSE 'stalled'
    END,
    CASE
      WHEN c.run_id IS NULL AND COALESCE(c.agendado_em, 'infinity'::timestamptz) >= now() - public.cron_schedule_max_age(c.schedule::text)
        THEN 'Agendado em ' || to_char(c.agendado_em, 'YYYY-MM-DD HH24:MI') || '; a primeira execucao ainda nao chegou.'
      WHEN c.run_id IS NULL THEN 'Nunca executou desde o agendamento.'
      WHEN c.status = 'failed' THEN left(COALESCE(c.return_message, c.status), 500)
      ELSE 'Sem execucao concluida desde ' || to_char(c.start_time, 'YYYY-MM-DD HH24:MI') ||
           ' (tolerancia ' || public.cron_schedule_max_age(c.schedule)::text || ').'
    END,
    c.start_time
  FROM classificado c
  WHERE
    c.status = 'failed'
    OR (c.ativo
        AND ((c.run_id IS NULL
              AND COALESCE(c.agendado_em, '-infinity'::timestamptz) < now() - public.cron_schedule_max_age(c.schedule::text))
             OR (NOT c.em_curso
                 AND (c.end_time IS NULL
                      OR c.start_time < now() - public.cron_schedule_max_age(c.schedule::text)))));
$function$;

COMMENT ON FUNCTION public.cron_problems() IS
  'Jobs de pg_cron com problema real: falha, parada acima da tolerancia do horario, ou que nunca rodaram e ja passaram da primeira ocorrencia esperada desde o agendamento.';

GRANT EXECUTE ON FUNCTION public.cron_problems() TO anon, authenticated, service_role;

-- CUIDADO: os parenteses do bloco final nao sao enfeite. Em SQL o AND cola
-- antes do OR; sem o par que fecha "run_id IS NULL E agendado cedo demais",
-- a condicao do run antigo escapa do "em_curso" e job vivo vira travado.
-- Medido em banco descartavel: sem o par, job com run em curso e cadencia
-- curta era classificado como stalled.
-- CUIDADO, tres armadilhas ja medidas neste projeto:
-- 1. O AND cola antes do OR em SQL. Sem o par que fecha "run_id IS NULL E
--    agendado cedo demais", a condicao do run antigo escapa do "em_curso" e
--    job vivo vira travado.
-- 2. installed_on pode vir NULL. Qualquer comparacao com NULL da NULL, e um
--    NOT em volta disso vira silencio: o job sumia do relatorio. Por isso o
--    COALESCE nos dois sentidos.
-- 3. Job recem-agendado nao e noticia. O watchdog so cria evento quando o
--    problema e failed/never_ran/stalled, entao 'recem_agendado' nao vira
--    alerta no painel nem no historico.