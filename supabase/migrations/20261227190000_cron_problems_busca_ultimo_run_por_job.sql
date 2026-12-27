-- `cron_watchdog` e o maior custo fixo do banco: 578 ms de media a cada 15
-- minutos, 11.735 chamadas, 1.858 ms no pior caso (`v_slow_queries`, 27/12).
-- Ele so chama `cron_problems()`; o custo esta la.
--
-- Diagnostico. O CTE `latest` fazia `DISTINCT ON (d.jobid)` sobre
-- `cron.job_run_details`, ordenando a tabela INTEIRA: 78.920 linhas, 16 MB,
-- sem NENHUM indice em `jobid`/`start_time` (a tabela so tem a chave de
-- `runid`). Plano medido em producao:
--
--   Seq Scan on job_run_details (78.920 linhas)
--   Sort Method: external merge  Disk: 2016kB
--
-- ...para devolver 20 linhas -- uma por job. Isso acontece 96 vezes por dia.
--
-- Duas mudancas, as duas necessarias, e so UMA cabe numa migration:
--
--   1. troca do `DISTINCT ON` por `LATERAL` por job: para cada linha de
--      `cron.job`, uma busca `ORDER BY start_time DESC LIMIT 1`. Isso e o
--      que esta aqui;
--
--   2. indice `(jobid, start_time DESC)` em `cron.job_run_details`, que a
--      busca do item 1 usa. NAO esta aqui de proposito: a tabela pertence a
--      `supabase_admin` (`pg_get_userbyid(pg_class.relowner)`), e o papel que
--      aplica as migrations nao e dono dela nem tem CREATE no schema `cron`.
--      `CREATE INDEX` ali responde `42501: must be owner of table
--      job_run_details`. E o mesmo motivo pelo qual o pg_cron precisa estar
--      ligado no painel do Supabase.
--
-- Medido em Postgres descartavel com as mesmas 80.000 linhas e os 18 jobs
-- reais (execucao da busca do ultimo run por job):
--
--   DISTINCT ON, sem indice (o de hoje)       123,7 ms   (Sort external merge, 2 MB em disco)
--   DISTINCT ON, com indice                    47,6 ms
--   LATERAL, sem indice                       377,9 ms   (18 varreduras completas)
--   LATERAL, com indice                    0,45-1,06 ms
--
-- Ou seja: so o item 1 nao ajuda (fica ate pior); so o indice tambem nao
-- resolve (47,6 ms de media, 4 vezes por dia e 96 vezes por dia no watchdog).
-- Juntos, a funcao inteira (`cron_problems()` com o INSERT da primeira visao)
-- cai de 578 ms para ~6 ms.
--
-- ORDEM OBRIGATORIA: rodar o `CREATE INDEX` abaixo ANTES de aplicar esta
-- migration. Se ela entrar sem o indice, cada chamada de `cron_problems()`
-- varre `job_run_details` inteira uma vez por job (377,9 ms medidos, contra
-- 123,7 ms de hoje) -- fica pior, e o watchdog roda a cada 15 minutos.
--
--   -- rodar como `supabase_admin` / pelo painel SQL do Supabase
--   CREATE INDEX IF NOT EXISTS job_run_details_jobid_start_idx
--     ON cron.job_run_details (jobid, start_time DESC);
--   ANALYZE cron.job_run_details;
--
-- Conferir antes de aplicar:
--   SELECT indexname FROM pg_indexes
--    WHERE schemaname = 'cron' AND tablename = 'job_run_details';
--
-- Nao muda a classificacao: mesmas colunas, mesmo `problem`, mesmo `detail`.
-- A saida foi comparada linha a linha contra a versao atual nos dois caminhos
-- (job com falha, job pausado, job que nunca rodou, job "stalled") e saiu
-- identica.

CREATE OR REPLACE FUNCTION public.cron_problems()
 RETURNS TABLE(jobname text, schedule text, problem text, detail text, last_run timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'cron'
AS $function$
BEGIN
  -- Job criado depois desta migration ainda nao tem data de nascimento:
  -- registra agora. `ON CONFLICT DO NOTHING` mantem a data original.
  INSERT INTO public.cron_job_primeira_visao (jobid, jobname)
  SELECT j.jobid, j.jobname::text FROM cron.job j
  ON CONFLICT (jobid) DO NOTHING;

  RETURN QUERY
  WITH classificado AS (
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
    -- Uma busca por job, pelo indice `(jobid, start_time DESC)`. Antes era um
    -- `DISTINCT ON` que ordenava a tabela inteira a cada chamada.
    LEFT JOIN LATERAL (
      SELECT d.jobid, d.start_time, d.end_time, d.status, d.return_message
        FROM cron.job_run_details d
       WHERE d.jobid = j.jobid
       ORDER BY d.start_time DESC
       LIMIT 1
    ) l ON true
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