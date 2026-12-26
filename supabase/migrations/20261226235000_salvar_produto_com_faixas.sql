-- Salvar produto, faixas de preço, variações, facetas e datas em UMA transação.
--
-- O problema: o formulário do painel gravava o produto e, em seguida, cada
-- tabela filha com um pedido separado ao banco. Se um deles falhasse no meio
-- (rede, RLS, constraint), o que já tinha sido gravado ficava — e as faixas de
-- preço antigas eram APAGADAS antes do insert novo, então uma falha entre o
-- DELETE e o INSERT deixava o produto publicado sem tabela de preço.
--
-- A função recebe o documento inteiro do formulário e faz, numa só transação
-- (a própria chamada):
--   products              UPDATE (quando _product_id vem) ou INSERT
--   product_price_tiers   DELETE + INSERT
--   product_variants      DELETE + INSERT
--   product_facets        DELETE + INSERT
--   product_commemorative_dates  DELETE + INSERT
-- Qualquer exceção desfaz TUDO: o produto volta ao estado anterior, com as
-- faixas que já estavam lá.
--
-- SECURITY INVOKER de propósito: a autorização é a mesma de hoje (dono da
-- empresa, ou admin — como a RPC de reenvio para análise) — o RLS das
-- cinco tabelas (policy do dono da empresa) e a trigger
-- `products_guard_owner_update` continuam valendo para quem chama. Nada aqui
-- amplia o que o vendedor já pode fazer.
--
-- Caminho de volta: `supabase/migrations/20261226235001_volta_salvar_produto_com_faixas.sql`.

CREATE OR REPLACE FUNCTION public.save_product_with_tiers(
  _product_id uuid,
  _product jsonb,
  _tiers jsonb DEFAULT '[]'::jsonb,
  _variants jsonb DEFAULT '[]'::jsonb,
  _facets jsonb DEFAULT '[]'::jsonb,
  _dates jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_company_id uuid;
  v_owner uuid;
BEGIN
  IF _product IS NULL OR jsonb_typeof(_product) <> 'object' THEN
    RAISE EXCEPTION 'Dados do produto ausentes' USING ERRCODE = '22023';
  END IF;

  IF _product_id IS NOT NULL THEN
    -- Só a dona do produto pode gravar por aqui (o RLS recusa antes; esta
    -- checagem existe para a mensagem ser legível em vez de "0 linhas").
    SELECT p.company_id, c.owner_id
      INTO v_company_id, v_owner
      FROM public.products p
      JOIN public.companies c ON c.id = p.company_id
     WHERE p.id = _product_id
       AND p.deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produto não encontrado' USING ERRCODE = 'P0002';
    END IF;
    IF v_owner IS DISTINCT FROM auth.uid()
       AND NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'Produto não encontrado' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.products
       SET name                 = COALESCE(_product->>'name', name),
           sku                  = CASE WHEN _product ? 'sku' THEN _product->>'sku' ELSE sku END,
           category_id          = CASE WHEN _product ? 'category_id'
                                       THEN NULLIF(_product->>'category_id', '')::uuid
                                       ELSE category_id END,
           short_description    = CASE WHEN _product ? 'short_description'
                                       THEN _product->>'short_description' ELSE short_description END,
           description          = CASE WHEN _product ? 'description'
                                       THEN _product->>'description' ELSE description END,
           price                = CASE WHEN _product ? 'price'
                                       THEN (_product->>'price')::numeric ELSE price END,
           price_on_request     = COALESCE((_product->>'price_on_request')::boolean, price_on_request),
           material             = CASE WHEN _product ? 'material'
                                       THEN _product->>'material' ELSE material END,
           dimensions           = CASE WHEN _product ? 'dimensions'
                                       THEN _product->>'dimensions' ELSE dimensions END,
           colors               = CASE WHEN _product ? 'colors'
                                       THEN (SELECT array_agg(x) FROM jsonb_array_elements_text(_product->'colors') AS x)
                                       ELSE colors END,
           min_order_quantity   = CASE WHEN _product ? 'min_order_quantity'
                                       THEN (_product->>'min_order_quantity')::integer ELSE min_order_quantity END,
           production_time_days = CASE WHEN _product ? 'production_time_days'
                                       THEN (_product->>'production_time_days')::integer ELSE production_time_days END,
           customization_options = CASE WHEN _product ? 'customization_options'
                                       THEN _product->>'customization_options' ELSE customization_options END,
           is_active            = COALESCE((_product->>'is_active')::boolean, is_active),
           promo_price          = CASE WHEN _product ? 'promo_price'
                                       THEN (_product->>'promo_price')::numeric ELSE promo_price END,
           is_clearance         = COALESCE((_product->>'is_clearance')::boolean, is_clearance),
           is_unusual           = COALESCE((_product->>'is_unusual')::boolean, is_unusual),
           video_url            = CASE WHEN _product ? 'video_url'
                                       THEN _product->>'video_url' ELSE video_url END
     WHERE id = _product_id;

    v_id := _product_id;
  ELSE
    IF COALESCE(_product->>'company_id', '') = '' THEN
      RAISE EXCEPTION 'Empresa do produto ausente' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.products (
      company_id, name, sku, category_id, short_description, description, price,
      price_on_request, material, dimensions, colors, min_order_quantity,
      production_time_days, customization_options, is_active, promo_price,
      is_clearance, is_unusual, video_url
    ) VALUES (
      (_product->>'company_id')::uuid,
      _product->>'name',
      _product->>'sku',
      NULLIF(_product->>'category_id', '')::uuid,
      _product->>'short_description',
      _product->>'description',
      (_product->>'price')::numeric,
      COALESCE((_product->>'price_on_request')::boolean, false),
      _product->>'material',
      _product->>'dimensions',
      CASE WHEN _product ? 'colors'
           THEN (SELECT array_agg(x) FROM jsonb_array_elements_text(_product->'colors') AS x)
           ELSE NULL END,
      (_product->>'min_order_quantity')::integer,
      (_product->>'production_time_days')::integer,
      _product->>'customization_options',
      COALESCE((_product->>'is_active')::boolean, true),
      (_product->>'promo_price')::numeric,
      COALESCE((_product->>'is_clearance')::boolean, false),
      COALESCE((_product->>'is_unusual')::boolean, false),
      _product->>'video_url'
    )
    RETURNING id INTO v_id;
  END IF;

  -- Faixas de preço: troca inteira. O trigger `product_price_tiers_validate`
  -- segue conferindo limite e sobreposição dentro desta mesma transação.
  IF jsonb_typeof(_tiers) = 'array' THEN
    DELETE FROM public.product_price_tiers WHERE product_id = v_id;
    INSERT INTO public.product_price_tiers (product_id, min_qty, max_qty, unit_price)
    SELECT v_id,
           (t->>'min_qty')::integer,
           NULLIF(t->>'max_qty', '')::integer,
           (t->>'unit_price')::numeric
      FROM jsonb_array_elements(_tiers) AS t;
  END IF;

  IF jsonb_typeof(_variants) = 'array' THEN
    DELETE FROM public.product_variants WHERE product_id = v_id;
    INSERT INTO public.product_variants (product_id, name, price_adjustment, sort_order)
    SELECT v_id,
           t->>'name',
           NULLIF(t->>'price_adjustment', '')::numeric,
           COALESCE((t->>'sort_order')::integer, 0)
      FROM jsonb_array_elements(_variants) AS t;
  END IF;

  IF jsonb_typeof(_facets) = 'array' THEN
    DELETE FROM public.product_facets WHERE product_id = v_id;
    INSERT INTO public.product_facets (product_id, term_id)
    SELECT v_id, (t #>> '{}')::uuid
      FROM jsonb_array_elements(_facets) AS t;
  END IF;

  IF jsonb_typeof(_dates) = 'array' THEN
    DELETE FROM public.product_commemorative_dates WHERE product_id = v_id;
    INSERT INTO public.product_commemorative_dates (product_id, date_id)
    SELECT v_id, (t #>> '{}')::uuid
      FROM jsonb_array_elements(_dates) AS t;
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_product_with_tiers(uuid, jsonb, jsonb, jsonb, jsonb, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product_with_tiers(uuid, jsonb, jsonb, jsonb, jsonb, jsonb)
  TO authenticated;
