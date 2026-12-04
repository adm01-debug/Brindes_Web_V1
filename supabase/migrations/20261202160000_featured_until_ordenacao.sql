-- `featured_until` passa a valer no caminho de LEITURA.
--
-- O admin define plano pago + validade do destaque, mas a validade só apagava
-- o selo na UI: o ranking continuava colocando a empresa à frente para sempre.
-- Semântica adotada (a mesma de `isFeatured()` no cliente): destaque vencido
-- equivale a plano gratuito para fins de ordenação. Nada é reescrito no dado —
-- o histórico do plano pago é preservado, e renovar a validade restaura a
-- posição na hora.

-- 1) search_companies: a ordem por plano ignorava o vencimento. Uma premium
--    com destaque vencido continuava acima de uma gratuita.
CREATE OR REPLACE FUNCTION public.plan_rank(_plan TEXT, _featured_until TIMESTAMPTZ)
RETURNS INTEGER
LANGUAGE sql
-- STABLE, não IMMUTABLE: depende de now().
STABLE
AS $$
  -- Maior = melhor posição. Vencido cai para 1, o mesmo de 'free'.
  SELECT CASE
    WHEN _featured_until IS NOT NULL AND _featured_until <= now() THEN 1
    WHEN _plan = 'premium' THEN 3
    WHEN _plan = 'pro' THEN 2
    ELSE 1
  END
$$;

COMMENT ON FUNCTION public.plan_rank(TEXT, TIMESTAMPTZ) IS
  'Peso do plano na ordenação pública, já descontando destaque vencido.';
GRANT EXECUTE ON FUNCTION public.plan_rank(TEXT, TIMESTAMPTZ) TO anon, authenticated;

-- 2) compare_suppliers_by_category tinha o mesmo buraco no ORDER BY.
CREATE OR REPLACE FUNCTION public.compare_suppliers_by_category(_category_slug text)
 RETURNS TABLE(company_id uuid, slug text, name text, tagline text, city text, state text, plan text, featured_until timestamp with time zone, product_count bigint, avg_rating numeric, review_count bigint, min_price numeric, logo_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH cat AS (
    SELECT id FROM public.categories WHERE slug = _category_slug LIMIT 1
  ),
  prods AS (
    SELECT p.company_id,
           COUNT(*)::bigint AS product_count,
           MIN(NULLIF(p.price, 0)) AS min_price
    FROM public.products p
    WHERE p.category_id = (SELECT id FROM cat)
      AND p.is_active = true
      AND p.deleted_at IS NULL
      AND p.moderation_status = 'approved'
    GROUP BY p.company_id
  ),
  revs AS (
    SELECT r.company_id,
           ROUND(AVG(r.rating)::numeric, 2) AS avg_rating,
           COUNT(*)::bigint AS review_count
    FROM public.company_reviews r
    WHERE r.status = 'approved'
    GROUP BY r.company_id
  )
  SELECT c.id, c.slug, c.name, c.tagline, c.city, c.state,
         c.plan::text, c.featured_until,
         COALESCE(prods.product_count, 0),
         COALESCE(revs.avg_rating, 0),
         COALESCE(revs.review_count, 0),
         prods.min_price,
         c.logo_url
  FROM public.companies c
  JOIN prods ON prods.company_id = c.id
  LEFT JOIN revs ON revs.company_id = c.id
  WHERE c.status = 'approved'
  ORDER BY
    -- plan_rank desconta destaque vencido; antes, premium vencida ficava no
    -- topo para sempre.
    public.plan_rank(c.plan::text, c.featured_until) DESC,
    COALESCE(revs.avg_rating, 0) DESC,
    prods.product_count DESC
  LIMIT 50;
$function$;

-- 3) search_companies: reaplica a definição já com plan_rank (a migration
--    20261202140300 foi corrigida na origem, mas bancos que a aplicaram antes
--    desta precisam da versão nova).
DROP FUNCTION IF EXISTS public.search_companies(TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER);

CREATE FUNCTION public.search_companies(
  _q TEXT DEFAULT NULL,
  _state TEXT DEFAULT NULL,
  _city TEXT DEFAULT NULL,
  _sort TEXT DEFAULT 'relevance',
  _page INTEGER DEFAULT 1,
  _page_size INTEGER DEFAULT 24
)
RETURNS TABLE (
  id UUID,
  slug TEXT,
  name TEXT,
  tagline TEXT,
  logo_url TEXT,
  banner_url TEXT,
  city TEXT,
  state TEXT,
  plan public.company_plan,
  featured_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  products_count BIGINT,
  total_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_offset INT;
  v_limit INT;
  v_q TEXT;
BEGIN
  v_limit := least(greatest(coalesce(_page_size, 24), 1), 60);
  v_offset := greatest((coalesce(_page, 1) - 1) * v_limit, 0);
  v_q := NULLIF(trim(coalesce(_q, '')), '');

  RETURN QUERY
  WITH base AS (
    SELECT
      c.id, c.slug, c.name, c.tagline, c.logo_url, c.banner_url,
      c.city, c.state, c.plan, c.featured_until, c.created_at,
      CASE
        WHEN v_q IS NOT NULL
        THEN similarity(public.unaccent_safe(c.name), public.unaccent_safe(v_q))
        ELSE 0
      END AS sim
    FROM public.companies c
    WHERE c.status = 'approved'
      AND (v_q IS NULL
           OR public.unaccent_safe(c.name) ILIKE '%' || public.unaccent_safe(v_q) || '%'
           OR similarity(public.unaccent_safe(c.name), public.unaccent_safe(v_q)) > 0.15)
      AND (_state IS NULL OR c.state = _state)
      AND (_city IS NULL OR c.city = _city)
  ),
  counted AS (SELECT b.*, count(*) OVER () AS total_count FROM base b)
  SELECT
    b.id, b.slug, b.name, b.tagline, b.logo_url, b.banner_url,
    b.city, b.state, b.plan, b.featured_until, b.created_at,
    (SELECT count(*) FROM public.products p
       WHERE p.company_id = b.id
         AND p.deleted_at IS NULL
         AND p.is_active = true
         AND p.moderation_status = 'approved') AS products_count,
    b.total_count
  FROM counted b
  ORDER BY
    -- Plano pago primeiro, só no modo 'plan'. `plan_rank` desconta destaque
    -- vencido: premium com validade expirada ordena como gratuita, igual ao
    -- que `isFeatured()` já fazia no selo da UI.
    CASE WHEN _sort = 'plan' THEN public.plan_rank(b.plan::text, b.featured_until) END DESC NULLS LAST,
    CASE WHEN _sort = 'relevance' AND v_q IS NOT NULL THEN b.sim END DESC NULLS LAST,
    CASE WHEN _sort IN ('name', 'plan') THEN b.name END ASC NULLS LAST,
    b.created_at DESC
  LIMIT v_limit OFFSET v_offset;
END;
$$;

REVOKE ALL ON FUNCTION public.search_companies(TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_companies(TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER) TO anon, authenticated;
