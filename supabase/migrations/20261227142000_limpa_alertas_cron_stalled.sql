-- Apaga os alertas de cron que a regra antiga gravou e que ficaram para tras.
--
-- Medido em producao em 27/12/2026 13:50 UTC, depois da #176 entrar:
-- `cron_problems()` devolve zero linhas — nenhum job tem problema —, e ainda
-- assim `security_events` guardava 26 linhas `cron_stalled` e a campainha dos
-- administradores 26 avisos nao lidos, todos entre 26/12 15:00 e 27/12 11:30.
--
-- Por que sobraram duas coisas:
--
-- 1. A 20261226233000 (`limpa_alertas_cron_falsos`) apagou `cron_failed` e
--    `cron_never_ran` (3.108 eventos), mas nao tocou em `cron_stalled`: os 26
--    de job pausado nasceram depois dela.
-- 2. A propria 20261226233000 nunca chegou a rodar aqui. O historico desta
--    base comeca em 20261202120000, com carimbo de 12:00:00 em ponto, e os
--    3.108 eventos que ela deveria apagar nao existiam mais em 27/12 — foram
--    apagados no dashboard. Migration e dado foram para o banco por fora da
--    PR, e a `supabase_migrations` foi marcada como aplicada. Por isso
--    `supabase db push` nao tem efeito sobre esses 26.
--
-- Nenhum alerta real e tocado: `cron_stalled` que chegar a partir de agora ja
-- nasce pela regra da #176 (job pausado nao conta). O recorte e por id, nao
-- por data, para nao apagar alerta de job ativo que venha a existir.
--
-- `cron_stalled` de `product-views-daily-purge` e `storage-cleanup-worker`
-- sao do job que o dono pausou de proposito (20261226210000). Os outros seis
-- (company-stats-refresh, refresh-facet-term-counts, expire-conversation-mutes,
-- cron-watchdog, cron-history-purge-daily, web-vitals-rollup-daily) rodaram
-- normalmente na hora seguinte ao alerta — o histórico mostra todos os
-- `cron.job_run_details` como 'succeeded'. Zero falha real.

DELETE FROM public.notifications
 WHERE kind = 'system'
   AND metadata->>'problem' = 'stalled'
   AND metadata->>'jobname' IS NOT NULL
   AND created_at < timestamptz '2026-12-27 12:30:00+00';

DELETE FROM public.security_events
 WHERE event_type = 'cron_stalled'
   AND created_at < timestamptz '2026-12-27 12:30:00+00';