-- Audiência por período no painel do vendedor
--
-- A PR #91 passou a mostrar `products.views_count` na lista de produtos do
-- vendedor, mas `views_count` é acumulado desde o cadastro: um produto que
-- teve 40 visitas em janeiro e nenhuma depois aparece igual a um que recebeu
-- 40 visitas esta semana. A #94 resolveu o mesmo problema para o admin, com
-- recorte de 30/90/365 dias, mas o vendedor ficou sem o recorte.
--
-- A função NÃO recebe o id da empresa por parâmetro. Aceitar o id deixaria
-- qualquer usuário logado ler a audiência de outra empresa: a policy
-- "Public can view approved companies" vale para `authenticated` e só filtra
-- `status = 'approved'`. A empresa vem de `companies.owner_id = auth.uid()`,
-- que é a mesma coluna que `useMyCompany` usa para saber quem é o dono.
--
-- Sem empresa (usuário logado que ainda não cadastrou a dele) a função
-- devolve zero linhas, não erro: o painel já trata lista vazia.

CREATE OR REPLACE FUNCTION public.get_my_company_product_views(_days integer DEFAULT 30)
RETURNS TABLE (
  product_id uuid,
  name text,
  slug text,
  total_views bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := GREATEST(1, LEAST(COALESCE(_days, 30), 365));
  v_since timestamptz := now() - (v_days::text || ' days')::interval;
  v_company uuid;
BEGIN
  SELECT c.id INTO v_company
    FROM companies c
   WHERE c.owner_id = auth.uid()
   LIMIT 1;

  IF v_company IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.id,
         p.name,
         p.slug,
         count(pv.id) AS total_views
    FROM products p
    LEFT JOIN product_views pv
           ON pv.product_id = p.id
          AND pv.viewed_at >= v_since
   WHERE p.company_id = v_company
     AND p.deleted_at IS NULL
   GROUP BY p.id, p.name, p.slug
   ORDER BY count(pv.id) DESC, p.name
   LIMIT 100;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_company_product_views(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_company_product_views(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.get_my_company_product_views(integer) IS
  'Audiência por produto da empresa do usuário logado, na janela de N dias (1..365).';
