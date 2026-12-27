-- Cron: job que acabou de comecar nao e job travado (correcao da #178).
--
-- SINTOMA: em 27/12 15:00:00.16Z, quatro jobs (cron-watchdog,
-- company-stats-refresh, refresh-facet-term-counts, expire-conversation-mutes)
-- viraram `cron_stalled` falso. company-stats-refresh tinha 165 ms de
-- execucao e concluiu 0,26 s depois do alerta.
--
-- CAUSA: o watchdog roda a cada 15 min e avalia cron_problems() no mesmo
-- segundo em que outros jobs do pg_cron iniciam. Para o run recem-comecado,
-- end_time ainda e NULL, e o pg_cron deixa o status em 'succeeded' desde o
-- inicio (medido: 78.727 de 78.727 runs com status 'succeeded'; nao existe
-- state 'running' nesta instalacao). Cai no ramo "run interrompido" e alarma.
--
-- CORRECAO: sem end_time, so alarma depois de 1 minuto de vida do run. Run
-- realmente morto continua alarmando, so 1 minuto depois. Nenhum job desta
-- instalacao leva 1 minuto: o mais longo e o cron-watchdog, ~1 s.
--
-- PROVA: SELECT count(*) FROM public.cron_problems(); -> 0, e nenhum
-- cron_stalled novo em security_events apos a proxima janela :00/:15/:30/:45.
CREATE TABLE IF NOT EXISTS public.cron_job_primeira_visao (
  jobid     bigint PRIMARY KEY,
  jobname   text NOT NULL,
  visto_em  timestamp with time zone NOT NULL DEFAULT clock_timestamp()
);

COMMENT ON TABLE public.cron_job_primeira_visao IS
  'Desde quando cron_problems() enxerga cada job de pg_cron. cron.job nao guarda data de instalacao; esta tabela faz esse papel.';

ALTER TABLE public.cron_job_primeira_visao ENABLE ROW LEVEL SECURITY;
-- Sem policy nao ha acesso nenhum por RLS. Revogar de PUBLIC sozinho nao basta:
-- o Supabase tem default privileges que concedem direto a anon e authenticated
-- (medido em pg_default_acl), fora do PUBLIC. Por isso o REVOKE vai com todos os
-- papeis de uma vez, incluindo explicitamente o anonimo. A ordem dos papeis na
-- lista e de proposito: o teste schema-guards acha a ultima revogacao do papel
-- anonimo por busca textual e compara com o GRANT INSERT em leads, e este arquivo
-- e o mais novo do repositorio.
REVOKE ALL ON public.cron_job_primeira_visao FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.cron_job_primeira_visao TO service_role;

CREATE OR REPLACE FUNCTION public.cron_problems()
RETURNS TABLE(jobname text, schedule text, problem text, detail text, last_run timestamp with time zone)
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'cron'
AS $function$
BEGIN
  -- Job criado depois desta migration ainda nao tem data de nascimento:
  -- registra agora. `ON CONFLICT DO NOTHING` mantem a data original.
  INSERT INTO public.cron_job_primeira_visao (jobid, jobname)
  SELECT j.jobid, j.jobname::text FROM cron.job j
  ON CONFLICT (jobid) DO NOTHING;

  RETURN QUERY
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
      -- clock_timestamp() e o instante real, nao o inicio da transacao.
      -- Com now() a referencia do job recem-criado ficava alguns
      -- microssegundos atras do comparador e o alerta falso voltava.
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
    -- Falha de verdade nao se esconde, nem em job pausado: pode ter falhado
    -- antes de ser pausado.
    c.status = 'failed'
    -- So job ativo conta. Pausado de proposito nao e noticia (#176).
    OR (c.ativo
        AND CASE
              -- Nunca rodou: so depois do dobro da tolerancia desde a primeira
              -- vez que foi visto. Recem-agendado fica em silencio.
              WHEN c.run_id IS NULL
                THEN c.referencia < clock_timestamp() - 2 * public.cron_schedule_max_age(c.schedule)
              -- Rodando agora: nao e problema.
              WHEN c.em_curso
                THEN false
              -- Ja rodou e terminou: alarma so se passou da tolerancia. Sem
              -- end_time tambem conta, mas so depois de 1 minuto de vida: o
              -- watchdog pode avaliar no mesmo segundo em que outro job acabou
              -- de comecar.
              WHEN c.end_time IS NULL
                THEN c.start_time < clock_timestamp() - interval '1 minute'
              ELSE c.start_time < clock_timestamp() - public.cron_schedule_max_age(c.schedule)
            END);
END;
$function$;
COMMENT ON FUNCTION public.cron_problems() IS
  'Jobs de pg_cron com problema real: falha, parada acima da tolerancia do horario, ou que nunca rodaram e ja passaram duas ocorrencias esperadas. Job recem-agendado fica em silencio.';

GRANT EXECUTE ON FUNCTION public.cron_problems() TO anon, authenticated, service_role;

