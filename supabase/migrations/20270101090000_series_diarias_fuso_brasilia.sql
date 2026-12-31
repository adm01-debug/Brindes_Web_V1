-- Series diarias passam a cortar o dia no horario de Brasilia (NEG-13 / E125).
--
-- Quatro funcoes de painel cortavam o dia em UTC: pedido ou visita entre 21h e
-- meia-noite de Brasilia (00h-03h UTC do dia seguinte) contava no dia errado.
-- Recria as quatro com o mesmo corpo, trocando UTC por America/Sao_Paulo no
-- corte do dia e no dia de cada evento. A janela de leitura passa a comecar a
-- meia-noite de Brasilia do primeiro dia (ate agora filtrava desde 00:00 UTC):
-- sem isso, o evento das 21h a meia-noite do primeiro dia da janela seria
-- contado no dia certo e descartado por estar antes de v_from.
-- Assinatura, SECURITY DEFINER, search_path e grants ficam identicos: o site no
-- ar continua chamando as mesmas funcoes.
--
-- VOLTA: reaplicar as definicoes anteriores, que estao inteiras em
--   supabase/migrations/20261202130300_company_daily_series.sql,
--   20261202140200_admin_daily_series.sql, 20261212190000_painel_admin_metricas_no_banco.sql
--   e 20261212200000_painel_admin_audiencia_por_empresa_e_periodo.sql. Nenhum dado
--   historico e gravado por estas funcoes: elas so agregam na leitura.
--
-- Sem recalculo de historico e sem mexer em web_vitals_rollup nem em cron.
-- Idempotente: CREATE OR REPLACE, pode rodar mais de uma vez.

CREATE OR REPLACE FUNCTION public.get_company_daily_series(
  _company_id uuid,
  _days integer DEFAULT 30
)
RETURNS TABLE (day date, views bigint, leads bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id uuid;
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_from date := (now() AT TIME ZONE 'America/Sao_Paulo')::date - (v_days - 1);
BEGIN
  SELECT c.owner_id INTO v_owner_id
    FROM public.companies c WHERE c.id = _company_id;

  IF v_owner_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT (public.has_role(auth.uid(), 'admin') OR auth.uid() = v_owner_id) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH dias AS (
      SELECT generate_series(v_from, (now() AT TIME ZONE 'America/Sao_Paulo')::date, '1 day')::date AS day
    ),
    v AS (
      SELECT (pv.viewed_at AT TIME ZONE 'America/Sao_Paulo')::date AS day, count(*) AS n
        FROM public.product_views pv
        JOIN public.products p ON p.id = pv.product_id
       WHERE p.company_id = _company_id
         AND pv.viewed_at >= (v_from::timestamp AT TIME ZONE 'America/Sao_Paulo')
       GROUP BY 1
    ),
    l AS (
      SELECT (ld.created_at AT TIME ZONE 'America/Sao_Paulo')::date AS day, count(*) AS n
        FROM public.leads ld
       WHERE ld.company_id = _company_id
         AND ld.created_at >= (v_from::timestamp AT TIME ZONE 'America/Sao_Paulo')
       GROUP BY 1
    )
    SELECT d.day,
           COALESCE(v.n, 0)::bigint AS views,
           COALESCE(l.n, 0)::bigint AS leads
      FROM dias d
      LEFT JOIN v ON v.day = d.day
      LEFT JOIN l ON l.day = d.day
     ORDER BY d.day;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_daily_series(_days integer DEFAULT 30)
RETURNS TABLE (day date, leads bigint, products bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_from date := (now() AT TIME ZONE 'America/Sao_Paulo')::date - (v_days - 1);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH dias AS (
      SELECT generate_series(v_from, (now() AT TIME ZONE 'America/Sao_Paulo')::date, '1 day')::date AS day
    ),
    l AS (
      SELECT (created_at AT TIME ZONE 'America/Sao_Paulo')::date AS day, count(*) AS n
        FROM public.leads
       WHERE created_at >= (v_from::timestamp AT TIME ZONE 'America/Sao_Paulo')
       GROUP BY 1
    ),
    p AS (
      SELECT (created_at AT TIME ZONE 'America/Sao_Paulo')::date AS day, count(*) AS n
        FROM public.products
       WHERE created_at >= (v_from::timestamp AT TIME ZONE 'America/Sao_Paulo')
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

CREATE OR REPLACE FUNCTION public.get_admin_views_series(_days integer DEFAULT 30)
RETURNS TABLE(day date, views bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_from date := (now() AT TIME ZONE 'America/Sao_Paulo')::date - (v_days - 1);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH dias AS (
      SELECT generate_series(v_from, (now() AT TIME ZONE 'America/Sao_Paulo')::date, '1 day')::date AS dia
    ),
    v AS (
      SELECT (pv.viewed_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia, count(*) AS n
        FROM public.product_views pv
       WHERE pv.viewed_at >= (v_from::timestamp AT TIME ZONE 'America/Sao_Paulo')
       GROUP BY 1
    )
    SELECT d.dia,
           COALESCE(v.n, 0)::bigint AS views
      FROM dias d
      LEFT JOIN v ON v.dia = d.dia
     ORDER BY d.dia;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_company_view_series(_company_id uuid, _days integer DEFAULT 30)
RETURNS TABLE(day date, views bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT d::date,
           COALESCE(s.views, 0)::bigint
      FROM generate_series(v_today - (v_days - 1), v_today, interval '1 day') AS d
      LEFT JOIN LATERAL (
        SELECT count(*)::bigint AS views
          FROM public.product_views pv
          JOIN public.products p ON p.id = pv.product_id
         WHERE p.company_id = _company_id
           AND p.deleted_at IS NULL
           AND (pv.viewed_at AT TIME ZONE 'America/Sao_Paulo')::date = d::date
      ) s ON true
     ORDER BY d;
END;
$$;

-- Grants reconferidos (iguais aos das definicoes originais): nada para anon.
REVOKE EXECUTE ON FUNCTION public.get_company_daily_series(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_daily_series(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_views_series(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_company_view_series(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_daily_series(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_daily_series(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_views_series(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_company_view_series(uuid, integer) TO authenticated, service_role;
