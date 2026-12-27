-- Watchdog de cron para de alarmar job pausado de proposito.
--
-- Causa medida em producao (27/12/2026 13:20 UTC): a
-- 20261226210000_pausa_rotinas_de_expurgo desativou 9 jobs (`active = false`)
-- para parar de apagar dado. `cron_problems` olha so o ultimo run registrado e
-- nao sabe disso, entao todo job pausado fica eternamente "sem execucao
-- concluida desde <dia da pausa>". Resultado: `product-views-daily-purge`
-- (ultimo run 25/12 03:30) e `storage-cleanup-worker` (ultimo run 25/12 13:20)
-- entravam como 'stalled' a cada 6h, gravando 26 eventos `cron_stalled` e 26
-- notificacoes nao lidas para admin entre 26/12 e 27/12. `cron.job_run_details`
-- tem 78.462 linhas e todas as 78.462 sao 'succeeded': nao existe falha real.
--
-- Regra nova: o que o dono desligou no pg_cron nao e falha. A lista sai da
-- propria migration de pausa (`pausa_rotinas_de_expurgo`), nao de um nome solto
-- aqui, para as duas nao divergirem no futuro.
--
-- Mesma assinatura, mesmas colunas e mesma ordem do resultado: `get_cron_problems()`
-- e o painel de observabilidade continuam funcionando sem mudanca.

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
  WHERE
    -- Falha de verdade nao se esconde: o pg_cron marcou o ultimo run como
    -- 'failed'. Vale mesmo para job pausado — pode ter falhado antes de pausar.
    c.status = 'failed'
    -- Pausado de proposito: quem desligou ja sabe que nao roda, e o ultimo run
    -- antigo (ou a ausencia dele) nao e sinal de nada. Só job ativo conta.
    OR (c.ativo
        AND (c.run_id IS NULL
             OR (NOT c.em_curso
                 AND (c.end_time IS NULL
                      OR c.start_time < now() - public.cron_schedule_max_age(c.schedule)))));
$function$;

REVOKE ALL ON FUNCTION public.cron_problems() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cron_problems() TO service_role;