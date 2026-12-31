-- Desde quando existe histórico de audiência (NEG-12, etapa E124)
--
-- As telas de audiência oferecem 30, 90 e 365 dias, mas o número da janela
-- maior só cobre o período em que `product_views` tem linha: a rotina
-- `product_views_purge(90)` (job `product_views_purge_job`) apagou o histórico
-- mais antigo que 90 dias até 26/12/2026, quando as rotinas de expurgo foram
-- pausadas. Medido em produção em 31/12/2026: o registro mais antigo é de
-- 08/12/2026, enquanto os produtos existem desde 05/09/2026 — "12 meses"
-- mostrava 3 semanas de dado.
--
-- A função devolve UMA data, sem baixar linha: a busca usa o índice
-- `idx_product_views_date` (viewed_at). Não recebe parâmetro e não expõe
-- nenhum dado de quem visitou — só o instante da visita mais antiga.
--
-- `authenticated` executa porque as quatro telas de audiência (painel do
-- vendedor e do admin) são páginas de usuário logado; `anon` não.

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
