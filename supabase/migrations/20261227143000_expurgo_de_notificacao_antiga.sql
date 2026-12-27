-- Expurgo de notificacao de sistema antiga.
--
-- `security_events_purge` (180 dias, job `security_events_purge_job`) cuida do
-- historico de seguranca, mas `notifications` nunca teve expurgo: toda
-- notificacao gerada por rotina automatica fica para sempre na campainha do
-- usuario, mesmo que o fato nao exista mais. Em 27/12/2026 eram 26 avisos de
-- cron preso, todos nao lidos, de um problema que ja tinha sido corrigido.
--
-- Regra executada pelo DELETE abaixo, unica fonte de verdade:
--   kind = 'system' E created_at mais antigo que _older_than_days  ->  sai
-- Tudo mais fica: `lead`, `question`, `message` e `review` sao conversa e nao
-- alerta, e notificacao ja lida continua registrada como historico do usuario.
-- Expurgo fora dessa condicao e decisao de negocio, nao de manutencao. (O
-- cabecalho anterior dizia que "as lidas tambem" saiam; o DELETE nunca fez
-- isso - nao existe filtro de leitura na funcao.)
--
-- Idade 90 dias escolhida porque o aviso mais util no painel e o da semana;
-- 90 da margem para investigar com calma sem encher a campainha.

CREATE OR REPLACE FUNCTION public.notifications_purge(_older_than_days int DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.notifications
   WHERE kind = 'system'
     AND created_at < now() - make_interval(days => _older_than_days);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$;

REVOKE ALL ON FUNCTION public.notifications_purge(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notifications_purge(int) TO service_role;

-- Mesmo horario e dia do expurgo de security_events (domingo 04:00), para nao
-- acordar o banco a toa. `cron.schedule` com o mesmo nome atualiza o job se ele
-- ja existir, entao rodar duas vezes nao duplica.
SELECT cron.schedule(
  'notifications_purge_job',
  '10 4 * * 0',
  $$SELECT public.notifications_purge(90);$$
);
