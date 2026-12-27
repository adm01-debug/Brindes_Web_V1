-- `cron_problems()` varria `cron.job_run_details` duas vezes por chamada, 96
-- vezes por dia dentro do `cron-watchdog`, para devolver uma linha por tarefa.
--
-- Medido em 27/12/2026 no projeto de producao, com a funcao como estava:
--   Execution Time: 48,6 ms   (Seq Scan de 79.185 linhas, duas vezes)
--   job_run_details nao tem indice em jobid/start_time: so a chave de runid,
--   e a tabela pertence a `supabase_admin`, entao quem aplica migration nao
--   pode criar indice nela (`42501: must be owner of table job_run_details`).
--
-- A correcao nao depende de indice. A tabela so tem 18 tarefas, entao a ultima
-- execucao de cada uma esta entre as 18 linhas mais recentes da tabela. O corte
-- passa a ser `start_time >= menor start_time entre as N ultimas linhas`, com
-- N = numero de tarefas -- o mesmo numero de linhas que o `DISTINCT ON` puro
-- tinha de guardar de qualquer jeito. Sem indice, isso ainda custa uma varredura
-- completa UMA vez, e o `DISTINCT ON`/`LATERAL` roda sobre ~18 linhas em memoria
-- em vez de ordenar 79 mil. Com indice em `start_time`, a varredura some.
--
-- Medido em Postgres descartavel com as 18 tarefas reais e 77.765 linhas
-- (o volume de producao):
--
--   como estava (DISTINCT ON sobre a tabela inteira)     68-95 ms  (media 82)
--   busca por LATERAL por tarefa, SEM indice            556-586 ms  (18 varreduras)
--   esta versao (varredura recente + DISTINCT ON)        17-32 ms  (media 27)
--   esta versao COM indice em start_time                ~4-8 ms
--
-- A busca por LATERAL por tarefa (PR #184) so compensa com o indice; sem ele e
-- 8x pior que o estado anterior. Por isso nao entrou.
--
-- Os tipos de retorno sao os mesmos da versao anterior (text, text, text, text,
-- timestamp with time zone): `get_cron_problems()` e a tela do painel continuam
-- funcionando sem alteracao.
--
-- Regra do AGENTS.md respeitada: nao usa `status` para saber se um run esta em
-- curso; `em_curso` continua exigindo `end_time IS NULL` e a carencia de 1
-- minuto continua no ramo de `end_time IS NULL`.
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
  -- Corte por start_time para nao ordenar o historico inteiro. A folga e
  -- necessaria, nao decorativa: cortar exatamente pelas N linhas mais recentes
  -- (N = numero de tarefas) perde a ultima execucao de quem roda menos.
  --
  -- Medido em producao em 27/12/2026: a tarefa que roda a cada 1 minuto tinha
  -- 44.300 das 79.230 linhas. As 18 linhas mais recentes eram TODAS dela e da
  -- de 2 em 2 minutos, entao `company-stats-refresh` (a cada 30 min, 1.477
  -- execucoes) sumia do recorte e a funcao alarmava `never_ran`, falso: num
  -- job tinha rodado 18 minutos antes. N x 25 cobre qualquer combinacao de
  -- agenda: a mais frequente possivel e 1 execucao por minuto.
  WITH recentes AS (
    SELECT d.jobid, d.start_time, d.end_time, d.status, d.return_message
      FROM cron.job_run_details d
     WHERE d.start_time >= (
       SELECT min(x.start_time)
         FROM (SELECT d2.start_time
                 FROM cron.job_run_details d2
                 ORDER BY d2.start_time DESC
                LIMIT (SELECT 25 * count(*) FROM cron.job)) x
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