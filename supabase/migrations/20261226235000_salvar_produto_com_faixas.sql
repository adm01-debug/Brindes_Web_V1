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
--   products                      UPDATE (quando _product_id vem) ou INSERT
--   product_price_tiers           troca conforme `_tiers`
--   product_variants              troca conforme `_variants`
--   product_facets                troca conforme `_facets`
--   product_commemorative_dates   troca conforme `_dates`
-- Qualquer exceção desfaz TUDO: o produto volta ao estado anterior, com as
-- faixas que já estavam lá.
--
-- NULL x lista vazia nas quatro listas (antes tudo caía em '[]' e apagava):
--   NULL (o padrão)  → não mexe; as linhas que estão lá continuam.
--   '[]'             → limpa de propósito (o formulário mandou lista vazia).
--   [ ... ]          → troca: atualiza o que já existe e apaga o que sobrou.
--
-- A troca NÃO recria o id das linhas filhas. Hoje nada aponta para
-- `product_price_tiers` nem para `product_variants` (nenhuma FK, nenhum id
-- guardado em orçamento, pedido ou carrinho — conferido nas migrations e no
-- código nesta PR), mas DELETE + INSERT daria id novo a cada salvamento e
-- quebraria qualquer ligação futura — ou apagaria em cascata quem apontasse
-- para a linha apagada. Por isso cada item de `_tiers` e `_variants` aceita
-- um `id`:
--   com `id`  → UPDATE naquela linha (o formulário já tem os ids da tela);
--   sem `id`  → INSERT de linha nova;
--   o que não veio → DELETE.
-- `created_at`, `updated_at` e `attributes` das variações também sobrevivem,
-- coisa que o DELETE + INSERT perdia.
--
-- SECURITY INVOKER de propósito: a autorização é a mesma de hoje (dono da
-- empresa, ou admin — como a RPC de reenvio para análise) — o RLS das
-- cinco tabelas (policy do dono da empresa) e a trigger
-- `products_guard_owner_update` continuam valendo para quem chama. Nada aqui
-- amplia o que o vendedor já pode fazer. A checagem de dono no início é só
-- para a recusa ser legível; quem decide de verdade é o RLS.
--
-- UPDATE que não atinge linha nenhuma (RLS, produto de outro dono, empresa
-- alheia) é erro, não sucesso calado: a função confere ROW_COUNT em cada
-- UPDATE e no INSERT do produto novo.
--
-- Caminho de volta: `scripts/sql/ensaio-salvar-produto/volta.sql` — fora de
-- `supabase/migrations` de propósito, porque com número de migração quem
-- aplicasse as pendentes criaria a função e a apagaria logo depois.

CREATE OR REPLACE FUNCTION public.save_product_with_tiers(
  _product_id uuid,
  _product jsonb,
  _tiers jsonb DEFAULT NULL,
  _variants jsonb DEFAULT NULL,
  _facets jsonb DEFAULT NULL,
  _dates jsonb DEFAULT NULL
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
  v_linhas integer;
BEGIN
  IF _product IS NULL OR jsonb_typeof(_product) <> 'object' THEN
    RAISE EXCEPTION 'Dados do produto ausentes' USING ERRCODE = '22023';
  END IF;

  IF _tiers IS NOT NULL AND jsonb_typeof(_tiers) <> 'array' THEN
    RAISE EXCEPTION 'Faixas de preço devem vir como lista' USING ERRCODE = '22023';
  END IF;
  IF _variants IS NOT NULL AND jsonb_typeof(_variants) <> 'array' THEN
    RAISE EXCEPTION 'Variações devem vir como lista' USING ERRCODE = '22023';
  END IF;
  IF _facets IS NOT NULL AND jsonb_typeof(_facets) <> 'array' THEN
    RAISE EXCEPTION 'Facetas devem vir como lista' USING ERRCODE = '22023';
  END IF;
  IF _dates IS NOT NULL AND jsonb_typeof(_dates) <> 'array' THEN
    RAISE EXCEPTION 'Datas comemorativas devem vir como lista' USING ERRCODE = '22023';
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

    -- Produto que existe mas o banco não deixou gravar não pode voltar como
    -- "salvo".
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    IF v_linhas <> 1 THEN
      RAISE EXCEPTION 'Produto não foi atualizado: nenhuma linha atingida' USING ERRCODE = 'P0002';
    END IF;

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

    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    IF v_linhas <> 1 THEN
      RAISE EXCEPTION 'Produto não foi criado: nenhuma linha gravada' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- ------------------------------------------------ faixas de preço
  -- As faixas existentes são gravadas com o id que o formulário mandou (id NULL
  -- = linha nova) e o resto é apagado. O DELETE vem antes: o trigger
  -- `product_price_tiers_validate` olha as OUTRAS linhas do produto como estão
  -- na hora e recusaria estado transitório (a faixa que sai ainda sobre a que
  -- entra). Quem casa a linha antiga com a nova é o navegador, que já tem os
  -- ids da tela; aqui o id chega pronto.
  IF jsonb_typeof(_tiers) = 'array' THEN
    DELETE FROM public.product_price_tiers t
     WHERE t.product_id = v_id
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(_tiers) AS j
          WHERE j ? 'id'
            AND (j->>'id')::uuid = t.id
       );

    UPDATE public.product_price_tiers t
       SET min_qty    = (j->>'min_qty')::integer,
           max_qty    = NULLIF(j->>'max_qty', '')::integer,
           unit_price = (j->>'unit_price')::numeric
      FROM jsonb_array_elements(_tiers) AS j
     WHERE t.product_id = v_id
       AND j ? 'id'
       AND (j->>'id')::uuid = t.id;

    INSERT INTO public.product_price_tiers (product_id, min_qty, max_qty, unit_price)
    SELECT v_id,
           (j->>'min_qty')::integer,
           NULLIF(j->>'max_qty', '')::integer,
           (j->>'unit_price')::numeric
      FROM jsonb_array_elements(_tiers) AS j
     WHERE NOT (j ? 'id')
        OR NOT EXISTS (
             SELECT 1 FROM public.product_price_tiers t
              WHERE t.product_id = v_id
                AND t.id = (j->>'id')::uuid
           );
  END IF;

  -- ------------------------------------------------ variações
  -- Mesma regra das faixas: id vindo do formulário = UPDATE naquela linha
  -- (nome, acréscimo e ordem); id NULL = linha nova; o que não veio sai.
  -- `created_at` e `attributes` ficam como estavam. O trigger
  -- `trg_product_variants_sanitize` limpa o nome no UPDATE e no INSERT, como
  -- hoje.
  IF jsonb_typeof(_variants) = 'array' THEN
    DELETE FROM public.product_variants v
     WHERE v.product_id = v_id
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(_variants) AS j
          WHERE j ? 'id'
            AND (j->>'id')::uuid = v.id
       );

    UPDATE public.product_variants v
       SET name             = j->>'name',
           price_adjustment = NULLIF(j->>'price_adjustment', '')::numeric,
           sort_order       = COALESCE((j->>'sort_order')::integer, 0)
      FROM jsonb_array_elements(_variants) AS j
     WHERE v.product_id = v_id
       AND j ? 'id'
       AND (j->>'id')::uuid = v.id;

    INSERT INTO public.product_variants (product_id, name, price_adjustment, sort_order, attributes)
    SELECT v_id,
           j->>'name',
           NULLIF(j->>'price_adjustment', '')::numeric,
           COALESCE((j->>'sort_order')::integer, 0),
           COALESCE(j->'attributes', '{}'::jsonb)
      FROM jsonb_array_elements(_variants) AS j
     WHERE NOT (j ? 'id')
        OR NOT EXISTS (
             SELECT 1 FROM public.product_variants v
              WHERE v.product_id = v_id
                AND v.id = (j->>'id')::uuid
           );
  END IF;

  -- ------------------------------------------------ facetas
  IF jsonb_typeof(_facets) = 'array' THEN
    DELETE FROM public.product_facets f
     WHERE f.product_id = v_id
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(_facets) AS j
          WHERE (j #>> '{}')::uuid = f.term_id
       );

    INSERT INTO public.product_facets (product_id, term_id)
    SELECT v_id, (j #>> '{}')::uuid
      FROM jsonb_array_elements(_facets) AS j
     WHERE NOT EXISTS (
             SELECT 1 FROM public.product_facets f
              WHERE f.product_id = v_id
                AND f.term_id = (j #>> '{}')::uuid
           );
  END IF;

  -- ------------------------------------------------ datas comemorativas
  IF jsonb_typeof(_dates) = 'array' THEN
    DELETE FROM public.product_commemorative_dates d
     WHERE d.product_id = v_id
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(_dates) AS j
          WHERE (j #>> '{}')::uuid = d.date_id
       );

    INSERT INTO public.product_commemorative_dates (product_id, date_id)
    SELECT v_id, (j #>> '{}')::uuid
      FROM jsonb_array_elements(_dates) AS j
     WHERE NOT EXISTS (
             SELECT 1 FROM public.product_commemorative_dates d
              WHERE d.product_id = v_id
                AND d.date_id = (j #>> '{}')::uuid
           );
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_product_with_tiers(uuid, jsonb, jsonb, jsonb, jsonb, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product_with_tiers(uuid, jsonb, jsonb, jsonb, jsonb, jsonb)
  TO authenticated;
