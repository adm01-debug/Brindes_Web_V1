-- Série diária de visualizações e leads de uma empresa, agregada no banco.
--
-- O dashboard do vendedor montava esse gráfico no CLIENTE: baixava até 5.000
-- linhas de `product_views` e 2.000 de `leads` dos últimos 30 dias e contava em
-- JavaScript. Dois problemas:
--
--  1. CUSTO. Até 7.000 linhas trafegadas a cada abertura do painel, só para
--     virarem 30 números. Numa empresa ativa isso é a diferença entre o painel
--     abrir na hora e demorar segundos.
--
--  2. NÚMERO ERRADO. Os totais exibidos eram `views.length` e `leads.length` —
--     ou seja, TRUNCADOS pelos próprios `.limit(5000)` e `.limit(2000)`. Uma
--     empresa com mais de 5.000 visualizações em 30 dias via exatamente
--     "5.000", para sempre, e nunca saberia que o número é um teto do código.
--
-- A agregação vai para o banco, que tem os índices. Autorização igual à de
-- `get_company_stats`: dono da empresa ou admin.
--
-- Diferente de `get_company_stats`, esta função lê as tabelas diretamente (e
-- não a materialized view), porque série por dia precisa de dado corrente — o
-- refresh da view roda a cada 30 minutos.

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
  v_from date := (now() AT TIME ZONE 'UTC')::date - (v_days - 1);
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
      SELECT generate_series(v_from, (now() AT TIME ZONE 'UTC')::date, '1 day')::date AS day
    ),
    v AS (
      SELECT (pv.viewed_at AT TIME ZONE 'UTC')::date AS day, count(*) AS n
        FROM public.product_views pv
        JOIN public.products p ON p.id = pv.product_id
       WHERE p.company_id = _company_id
         AND pv.viewed_at >= v_from
       GROUP BY 1
    ),
    l AS (
      SELECT (ld.created_at AT TIME ZONE 'UTC')::date AS day, count(*) AS n
        FROM public.leads ld
       WHERE ld.company_id = _company_id
         AND ld.created_at >= v_from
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

REVOKE ALL ON FUNCTION public.get_company_daily_series(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_daily_series(uuid, integer) TO authenticated;

-- Índice que a agregação usa: filtro por data em product_views.
CREATE INDEX IF NOT EXISTS idx_product_views_product_viewed_at
  ON public.product_views (product_id, viewed_at DESC);
