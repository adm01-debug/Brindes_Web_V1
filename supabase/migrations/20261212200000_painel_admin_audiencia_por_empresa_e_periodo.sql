-- Audiência por empresa e ranking por período no painel do admin
--
-- Dois buracos deixados pela PR #93:
--
-- 1. O ranking "produtos mais vistos" usava `products.views_count`, que é
--    acumulado desde o cadastro do produto. Quem foi campeão de audiência em
--    janeiro continua no topo em dezembro mesmo sem uma visita no mês — e o
--    admin lê isso como "produto popular hoje". Ranking de audiência precisa de
--    janela de tempo, e a fonte com data é `product_views`.
--
-- 2. A empresa só aparecia na lista de moderação. Não havia como abrir uma
--    empresa e ver a audiência dela: quais produtos o público procura, em que
--    dias houve tráfego, e se o problema é o produto ou a empresa inteira.
--    Produto com muita visita e nenhum lead passava invisível pela decisão.
--
-- As três funções seguem o padrão do painel admin (`get_admin_lead_ranking`):
-- SECURITY DEFINER com `search_path` fixo, gate de `admin` com ERRCODE 42501,
-- janela limitada a 1..365 dias e resultado já agregado e limitado no banco.

CREATE OR REPLACE FUNCTION public.get_admin_top_product_views(_days integer DEFAULT 30, _limit integer DEFAULT 10)
RETURNS TABLE(product_id uuid, name text, slug text, company_name text, total_views bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_limit integer := LEAST(GREATEST(COALESCE(_limit, 10), 1), 50);
  v_from timestamptz := now() - make_interval(days => v_days);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT p.id,
           p.name::text,
           p.slug::text,
           c.name::text,
           count(*)::bigint
      FROM public.product_views pv
      JOIN public.products p ON p.id = pv.product_id
      LEFT JOIN public.companies c ON c.id = p.company_id
     WHERE pv.viewed_at >= v_from
       AND p.deleted_at IS NULL
     GROUP BY p.id, p.name, p.slug, c.name
     ORDER BY count(*) DESC, p.name ASC
     LIMIT v_limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_company_product_views(_company_id uuid, _days integer DEFAULT 30)
RETURNS TABLE(product_id uuid, name text, slug text, total_views bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365);
  v_from timestamptz := now() - make_interval(days => v_days);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT p.id,
           p.name::text,
           p.slug::text,
           count(*)::bigint
      FROM public.product_views pv
      JOIN public.products p ON p.id = pv.product_id
     WHERE pv.viewed_at >= v_from
       AND p.company_id = _company_id
       AND p.deleted_at IS NULL
     GROUP BY p.id, p.name, p.slug
     ORDER BY count(*) DESC, p.name ASC
     LIMIT 50;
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
  v_today date := (now() AT TIME ZONE 'UTC')::date;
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
           AND (pv.viewed_at AT TIME ZONE 'UTC')::date = d::date
      ) s ON true
     ORDER BY d;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_top_product_views(integer, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_company_product_views(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_company_view_series(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_top_product_views(integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_company_product_views(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_company_view_series(uuid, integer) TO authenticated, service_role;