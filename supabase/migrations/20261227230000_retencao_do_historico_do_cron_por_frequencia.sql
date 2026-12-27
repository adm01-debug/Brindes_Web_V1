-- Historico do cron: retencao fixa de 30 dias custa 610 ms de DELETE por dia e
-- so cresce com o numero de jobs.
--
-- Medido em 27/12/2026 no projeto de producao:
--   cron.job_run_details  79.159 linhas / 16 MB, 30 dias de historico
--   cron-history-purge-daily: 610 ms de media (pico 1.649 ms) para apagar
--     ~1.900 linhas por dia
--   Quem grava o historico sao tres jobs de minuto em minuto:
--     expire-conversation-mutes  10.080 rodadas/semana
--     refresh-facet-term-counts   5.040 rodadas/semana
--     cron-watchdog                 672 rodadas/semana
--   = 15.792 das 17.515 linhas semanais (90%).
--
-- Nenhuma decisao neste painel usa 30 dias de cada job de minuto: o watchdog
-- olha a ultima rodada de cada job, e a serie que vale a pena (quantas vezes
-- falhou, quanto tempo levou) cabe em 2 semanas. Os jobs diarios e semanais,
-- que sao raros e onde o historico longo importa, ficam com os 30 dias.
--
-- Regra final: 14 dias para job que roda de minuto em minuto, 30 dias para o
-- resto. DELETE unico, sem indice novo: o que cai de 30 para 14 dias deixa de
-- ser gravado no dia seguinte e o custo diario cai junto.

CREATE OR REPLACE FUNCTION public.cron_history_purge(_older_than_days integer DEFAULT 30)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'cron'
AS $function$
DECLARE
  v_deleted integer;
  -- Jobs de minuto em minuto: o valor deles no historico esta na ultima hora,
  -- nao no mes. Lista por nome de proposito: e legivel e nao depende de o
  -- agendamento continuar sendo "* * * * *".
  v_frequentes constant text[] := ARRAY[
    'expire-conversation-mutes',
    'refresh-facet-term-counts',
    'cron-watchdog'
  ];
  v_padrao integer := GREATEST(COALESCE(_older_than_days, 30), 7);
  v_curto  integer := GREATEST(LEAST(COALESCE(_older_than_days, 30), 14), 7);
BEGIN
  DELETE FROM cron.job_run_details d
   WHERE (d.jobid IN (SELECT jobid FROM cron.job WHERE jobname = ANY (v_frequentes))
          AND d.start_time < now() - make_interval(days => v_curto))
      OR (d.jobid NOT IN (SELECT jobid FROM cron.job WHERE jobname = ANY (v_frequentes))
          AND d.start_time < now() - make_interval(days => v_padrao));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$;