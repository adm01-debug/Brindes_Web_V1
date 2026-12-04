-- Série diária de leads e produtos novos para o dashboard admin.
--
-- O dashboard montava esse gráfico no CLIENTE: baixava `created_at` de leads e
-- de produtos com `.limit()` e contava em JavaScript — o mesmo padrão que já
-- truncava os números do painel do vendedor. E descartava o erro da consulta,
-- então queda de banco virava gráfico zerado em vez de erro.
--
-- Por que não usar `metrics_daily` / `get_admin_metrics_range` aqui: aquele
-- snapshot tem `leads_created` por dia, mas de produtos guarda apenas o TOTAL
-- cumulativo — "produtos novos por dia" sairia de subtração entre dias, que
-- quebra em qualquer dia sem snapshot. Além disso o snapshot só existe a partir
-- do dia em que o cron começou.
--
-- O lugar de `metrics_daily` é outro, e legítimo: `leads_purge_job` e
-- `product-views-daily-purge` apagam dado antigo das tabelas cruas, então para
-- janelas LONGAS o snapshot é a única fonte. Para 30 dias, agregar as tabelas
-- cruas é mais exato.

CREATE OR REPLACE FUNCTION public.get_admin_daily_series(_days integer DEFAULT 30)
RETURNS TABLE (day date, leads bigint, products bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_from date := (now() AT TIME ZONE 'UTC')::date - (v_days - 1);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH dias AS (
      SELECT generate_series(v_from, (now() AT TIME ZONE 'UTC')::date, '1 day')::date AS day
    ),
    l AS (
      SELECT (created_at AT TIME ZONE 'UTC')::date AS day, count(*) AS n
        FROM public.leads
       WHERE created_at >= v_from
       GROUP BY 1
    ),
    p AS (
      SELECT (created_at AT TIME ZONE 'UTC')::date AS day, count(*) AS n
        FROM public.products
       WHERE created_at >= v_from
         AND deleted_at IS NULL
       GROUP BY 1
    )
    SELECT d.day,
           COALESCE(l.n, 0)::bigint AS leads,
           COALESCE(p.n, 0)::bigint AS products
      FROM dias d
      LEFT JOIN l ON l.day = d.day
      LEFT JOIN p ON p.day = d.day
     ORDER BY d.day;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_daily_series(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_daily_series(integer) TO authenticated;
