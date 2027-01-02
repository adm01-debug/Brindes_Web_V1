-- VOLTA: DROP FUNCTION IF EXISTS public.audiencia_historico_inicio();
-- A migration de audiência (E124) nasceu com o carimbo `20261231210000`, que
-- já existe na main (E119, "pedido mínimo no carrinho"): a mesma versão do
-- Supabase recusaria ("duplicate key value violates unique constraint
-- schema_migrations_name_key") e a de audiência não seria aplicada.
--
-- Esta migration recria `audiencia_historico_inicio()` com o mesmo SQL,
-- já no carimbo seguinte ao da outra (20261231210001). O texto é idêntico ao
-- da PR #217 (arquivo removido da branch para não repetir a versão).

CREATE OR REPLACE FUNCTION public.audiencia_historico_inicio()
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT min(pv.viewed_at) FROM public.product_views pv;
$$;

REVOKE ALL ON FUNCTION public.audiencia_historico_inicio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.audiencia_historico_inicio() TO authenticated, service_role;

COMMENT ON FUNCTION public.audiencia_historico_inicio() IS
  'Instante da visita mais antiga registrada em product_views. As telas de audiência usam para avisar "dados a partir de" quando a janela pedida excede o histórico.';