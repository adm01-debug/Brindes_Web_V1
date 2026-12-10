-- Dois objetos sem nenhum chamador do app, remanescentes de quando
-- `metrics_daily`/`get_admin_metrics_range` eram a fonte do painel admin,
-- antes de `get_admin_daily_series` (RPC que calcula ao vivo) substituir o
-- caminho inteiro. Já documentado em `docs/AUDITORIA-2026-12.md` (linha 148
-- e seção "Auditoria complementar de 10/12/2026"), mas ambos continuavam
-- rodando/expostos sem propósito -- a definição de órfão que a auditoria de
-- 10/12/2026 pediu para eliminar.
--
-- `get_admin_metrics_range(date, date)`: zero chamadas em `src/` ou
-- `supabase/functions/` (confirmado por grep). `REVOKE`d de `anon`, só
-- `authenticated` tinha `EXECUTE` -- sem risco de dado exposto, é código
-- morto puro. Apagada.
--
-- `metrics_daily_snapshot(date)` + job `metrics-daily-snapshot` (`cron.job`,
-- `0 3 * * *`): a função só grava em `metrics_daily`; `metrics_daily` só é
-- referenciada em `rls-contract.test.ts` (teste de RLS) -- nenhuma rota, nenhum
-- componente, nenhuma RPC lê a tabela. Continuar rodando o job é fabricar
-- mais linha órfã todo dia. Job desagendado e função apagada.
--
-- A TABELA `metrics_daily` (e as linhas já gravadas) **não é apagada aqui**:
-- apagar dado histórico já persistido é uma decisão diferente de apagar
-- código morto, e esta sessão não conseguiu verificar o conteúdo da tabela
-- ao vivo (Management API do Supabase indisponível no momento da auditoria)
-- antes de propor um DROP TABLE. Ela fica como arquivo histórico congelado
-- -- sem escritor nem leitor a partir desta migration, mas consultável
-- manualmente se um dia fizer falta. Se o dono preferir remover a tabela
-- também, é seguro (confirmado sem nenhum leitor): avise que uma migration
-- de DROP TABLE é criada à parte.

DO $mig$
DECLARE
  v_jobid bigint;
BEGIN
  SELECT jobid INTO v_jobid FROM cron.job WHERE jobname = 'metrics-daily-snapshot';
  IF v_jobid IS NOT NULL THEN PERFORM cron.unschedule(v_jobid); END IF;
END
$mig$;

DROP FUNCTION IF EXISTS public.metrics_daily_snapshot(date);
DROP FUNCTION IF EXISTS public.get_admin_metrics_range(date, date);
