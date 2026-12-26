-- Remove os alertas de cron que a regra antiga gravou por engano.
--
-- A migration 20261226230000 corrigiu a causa: `cron_problems` tratava como
-- falha qualquer run cujo status não fosse 'succeeded', mas o pg_cron grava a
-- linha como 'scheduled' enquanto executa. Isso gerou 3.108 alertas falsos
-- entre 27/08/2026 e 26/12/2026 (2.963 `cron_failed` + 145 `cron_never_ran`),
-- que continuam visíveis no painel admin como se fossem falha real.
--
-- Cada um foi conferido antes desta limpeza:
--
-- `cron_failed` (2.963) -- o `detail` é sempre um estado em curso do pg_cron
--   ('running' 1.420, 'connecting' 1.081, 'sending' 462). `cron.job_run_details`
--   nunca teve um run com status de falha: as 78.955 linhas do histórico são
--   todas 'succeeded'. Zero falha real.
--
-- `cron_never_ran` (145) -- todos se resolveram. Dos 17 jobs citados, 12 ainda
--   existem e rodaram depois do primeiro alerta (ex.: `cron-history-purge-daily`
--   com 31 execuções, `web-vitals-rollup-daily` com 30); os outros 5 são jobs
--   órfãos já removidos de propósito pela 20261210120000_remove_metrics_orfas
--   (`metrics_daily_snapshot_job`, `audit_log_purge_job`,
--   `product_views_purge_job` e as duas grafias de `metrics-daily-snapshot`).
--
-- As notificações de admin geradas por esses alertas (2.843 linhas em
-- `notifications`, casadas por `metadata->>'problem'` em 'failed'/'never_ran')
-- saem junto: sem isso o alerta some da tela de eventos e continua na campainha.
--
-- Nada mais é tocado. `csp_violation`, `cron_history` e qualquer evento de cron
-- criado a partir de agora (pela regra corrigida) ficam intactos. Rodar mais de
-- uma vez não apaga nada a mais.

DELETE FROM public.notifications
 WHERE metadata->>'problem' IN ('failed', 'never_ran')
   AND metadata->>'jobname' IS NOT NULL;

DELETE FROM public.security_events
 WHERE event_type IN ('cron_failed', 'cron_never_ran');
