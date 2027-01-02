-- VOLTA: DROP FUNCTION IF EXISTS public.admin_category_product_counts();
-- (script completo em scripts/sql/contagem-categoria/volta.sql)
-- E160 (PERF-03): contagem de produtos por categoria para o painel admin.
-- Antes a tela baixava category_id de TODOS os produtos; acima do teto de
-- 1.000 linhas do PostgREST o numero saia errado sem erro.
-- Só de leitura, STABLE, SECURITY INVOKER (vale o RLS de quem chama): o admin
-- já enxerga todas as linhas; não amplia privilégio de ninguém.
CREATE OR REPLACE FUNCTION public.admin_category_product_counts()
RETURNS TABLE(category_id uuid, total bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
  SELECT p.category_id, count(*)::bigint AS total
    FROM public.products p
   WHERE p.deleted_at IS NULL
     AND p.category_id IS NOT NULL
   GROUP BY p.category_id;
$function$;

REVOKE ALL ON FUNCTION public.admin_category_product_counts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_category_product_counts() FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_category_product_counts() TO authenticated, service_role;
