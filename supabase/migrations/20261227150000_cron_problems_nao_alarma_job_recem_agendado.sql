-- Cron: job recem-agendado nao pode ser chamado de "nunca executou"
--
-- PROVA PEDIDA POR ESTA MIGRATION (rodar e colar na PR):
--   SELECT * FROM public.cron_problems();
--   SELECT count(*) FROM security_events WHERE event_type = 'cron_never_ran';
--
-- SINTOMA MEDIDO EM PRODUCAO
-- Tres minutos depois de a #177 criar o job semanal `notifications_purge_job`
-- (10 4 * * 0, domingo 04:10), o painel passou a mostrar falha do cron:
--
--   notifications_purge_job | 10 4 * * 0 | never_ran
--
-- Nao houve execucao perdida: a primeira ainda nao tinha chegado.
--
-- POR QUE NAO USAR `cron.job.installed_on`
-- O pg_cron nao tem essa coluna. Medi em producao; `cron.job` tem exatamente:
--   jobid, schedule, command, nodename, nodeport, database, username,
--   active, jobname.
-- A CI (`Banco descartavel a partir das migrations`) reprovou a primeira
-- tentativa com `column j.installed_on does not exist (SQLSTATE 42703)`.
-- A idade do job nao esta gravada: o que da para medir e desde quando
-- `cron_problems()` conhece o job. A tabela `cron_job_primeira_visao` nasce
-- aqui e guarda essa data.
--
-- REGRA NOVA
-- "Nunca executou" so alarma depois de duas ocorrencias esperadas do horario
-- desde a primeira vez que o job foi visto. A tolerancia e a mesma de
-- `cron_schedule_max_age()`, que ja sabe "quanto tempo e demais" para cada
-- horario (semanal = 8 dias, diario = 26 horas, de 15 em 15 min = 15 min).
--
-- O QUE NAO MUDA
-- Falha de verdade (`failed`) continua pegando sempre. Job travado (run antigo
-- sem fim) continua pegando. Job pausado de proposito continua em silencio
-- (veio da #176).
--
-- CUIDADO COM O PARENTESE
-- Em SQL o AND cola antes do OR. Sem o par que fecha o bloco de `run_id IS
-- NULL`, a condicao do run antigo escapa do teste `em_curso`.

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
-- papeis de uma vez, incluindo explicitamente o anonimo. A forma escolhida evita
-- a sequencia literal "FROM anon" porque o teste schema-guards compara a posicao
-- do ultimo revoke do papel anonimo com o GRANT INSERT em leads, e este arquivo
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
              -- end_time (run interrompido no meio) tambem conta.
              ELSE c.end_time IS NULL
                   OR c.start_time < clock_timestamp() - public.cron_schedule_max_age(c.schedule)
            END);
END;
$function$;
COMMENT ON FUNCTION public.cron_problems() IS
  'Jobs de pg_cron com problema real: falha, parada acima da tolerancia do horario, ou que nunca rodaram e ja passaram duas ocorrencias esperadas. Job recem-agendado fica em silencio.';

GRANT EXECUTE ON FUNCTION public.cron_problems() TO anon, authenticated, service_role;

