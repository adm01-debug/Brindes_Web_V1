-- Métricas do painel admin: ranking e audiência calculados no banco
--
-- Dois problemas na tela inicial do admin, ambos de agregação:
--
-- 1. O ranking de "top empresas" e "top produtos" era montado no navegador:
--    `.from("leads").select(...).gte("created_at", since).limit(5000)` trazia até
--    5.000 leads com dois joins embutidos e contava em JavaScript. Duas
--    consequências: (a) cada abertura do painel baixava milhares de linhas com
--    nome de empresa e de produto; (b) passando de 5.000 leads em 30 dias o
--    ranking passava a ser uma amostra silenciosa dos mais recentes, exibida
--    como se fosse o total — o mesmo truncamento que já foi corrigido nos KPIs
--    deste painel e no painel do vendedor.
--
-- 2. O gráfico de 30 dias mostrava leads e produtos novos, mas não audiência —
--    justamente a métrica que acabou de virar confiável. O KPI ao lado diz
--    quantas visualizações houve no período e o gráfico não mostrava quando.
--
-- As duas funções são SECURITY DEFINER com checagem de `admin` (mesmo padrão de
-- `get_admin_daily_series`) e devolvem só as linhas que a tela desenha: o
-- ranking já vem limitado e ordenado, a série já vem com os dias sem movimento
-- preenchidos com zero.

CREATE OR REPLACE FUNCTION public.get_admin_lead_ranking(_days integer DEFAULT 30, _limit integer DEFAULT 10)
RETURNS TABLE(kind text, entity_id uuid, label text, slug text, total_leads bigint)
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
    (
      SELECT 'company'::text AS kind,
             c.id AS entity_id,
             c.name::text AS label,
             c.slug::text AS slug,
             count(*)::bigint AS total_leads
        FROM public.leads l
        JOIN public.companies c ON c.id = l.company_id
       WHERE l.created_at >= v_from
       GROUP BY c.id, c.name, c.slug
       ORDER BY count(*) DESC, c.name ASC
       LIMIT v_limit
    )
    UNION ALL
    (
      SELECT 'product'::text,
             p.id,
             p.name::text,
             NULL::text,
             count(*)::bigint
        FROM public.leads l
        JOIN public.products p ON p.id = l.product_id
       WHERE l.created_at >= v_from
         AND p.deleted_at IS NULL
       GROUP BY p.id, p.name
       ORDER BY count(*) DESC, p.name ASC
       LIMIT v_limit
    );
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
  v_from date := (now() AT TIME ZONE 'UTC')::date - (v_days - 1);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    WITH dias AS (
      SELECT generate_series(v_from, (now() AT TIME ZONE 'UTC')::date, '1 day')::date AS dia
    ),
    v AS (
      SELECT (pv.viewed_at AT TIME ZONE 'UTC')::date AS dia, count(*) AS n
        FROM public.product_views pv
       WHERE pv.viewed_at >= v_from
       GROUP BY 1
    )
    SELECT d.dia,
           COALESCE(v.n, 0)::bigint AS views
      FROM dias d
      LEFT JOIN v ON v.dia = d.dia
     ORDER BY d.dia;
END;
$$;

-- Mesmo contrato de acesso das outras RPCs do painel: `authenticated` executa e
-- a checagem de `admin` acontece dentro da função; `anon` não executa.
REVOKE EXECUTE ON FUNCTION public.get_admin_lead_ranking(integer, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_views_series(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_lead_ranking(integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_views_series(integer) TO authenticated, service_role;