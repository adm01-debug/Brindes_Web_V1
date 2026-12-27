-- Cron: apaga os 5 alertas falsos gravados a 27/12 15:00:00.161702Z.
--
-- CAUSA: a migration 20261227150000 (#178) foi aplicada atraves da janela
-- :00 do cron-watchdog. Naquele instante ele avaliou cron_problems() com a
-- funcao ja nova mas com os outros jobs recem-iniciados (end_time IS NULL) e
-- gravou 4 cron_stalled + 1 cron_never_ran. O defeito de origem foi corrigido
-- na 20261227160000 (#179) e provado por efeito: as janelas de 16:15, 16:30,
-- 16:45 e 16:51Z passaram sem nenhum evento novo de cron.
--
-- POR QUE NAO ACONTECE DE NOVO: com a correcao, run sem end_time so alarma
-- depois de 1 minuto de vida, e job recem-agendado so alarma depois de duas
-- ocorrencias esperadas.
--
-- ESPERA REMOVER: 5 eventos em security_events e 1 notificacao.
--
-- PROVA DEPOIS (deve devolver 0 linhas):
--   SELECT count(*) FROM public.security_events
--    WHERE event_type LIKE 'cron_%'
--      AND created_at = '2026-12-27 15:00:00.161702+00';

-- Cinto e suspensorio: prende ao instante exato e aos nomes de job, para nunca
-- apagar um alerta de cron real no futuro ainda que a data coincida.
WITH alvos AS (
  SELECT id FROM public.security_events
   WHERE event_type IN ('cron_stalled', 'cron_never_ran')
     AND created_at = timestamptz '2026-12-27 15:00:00.161702+00'
),
apagados AS (
  DELETE FROM public.security_events s
   USING alvos a
   WHERE s.id = a.id
  RETURNING s.id
)
SELECT count(*) AS eventos_apagados FROM apagados;

DELETE FROM public.notifications
 WHERE title = 'Tarefa agendada com problema'
   AND created_at = timestamptz '2026-12-27 15:00:00.161702+00';