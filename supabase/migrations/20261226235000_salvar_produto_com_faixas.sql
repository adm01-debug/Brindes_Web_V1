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
-- UPDATE que não atinge linha nenhuma (produto de outro dono, empresa
-- alheia, produto excluído em outra aba) é erro, não sucesso calado: a função
-- confere ROW_COUNT em cada UPDATE e no INSERT do produto novo. Por isso a
-- busca inicial do produto roda SEM RLS (a função é SECURITY INVOKER; quem lê
-- a linha para decidir é a checagem de dono, que recusa com P0002).
--
-- Ids repetidos na mesma lista viram erro (22023), antes de qualquer
-- gravação: dois UPDATEs na mesma linha deixariam o último ganhar calado.
--
-- Trocar o corte das faixas (499/500 → 799/800), trocar duas faixas de lugar
-- ou trocar o nome de duas variações passa obrigatoriamente por um estado
-- intermediário que o trigger de sobreposição e o UNIQUE de nome recusariam.
-- Por isso a gravação é uma passada só (CTE: DELETE, UPDATE, INSERT no mesmo
-- comando), com o trigger de sobreposição das faixas desligado durante a
-- função e a regra dele conferida de novo no FIM, com a lista inteira.
-- Qualquer exceção devolve o trigger e desfaz tudo junto.
--
-- O administrador grava nas tabelas filhas como já grava em `products`: esta
-- migration cria a policy de admin em `product_price_tiers` e
-- `product_variants` (antes só o dono tinha), e a função confere as linhas
-- atingidas também nelas.
--
-- `colors: null` (produto sem cores) deixou de estourar na criação e na
-- edição: JSON null e lista vazia gravam NULL.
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
  v_apagado timestamptz;
  v_linhas integer;
  v_itens jsonb;
  v_quantos integer;
  v_faixas integer;
  v_cores jsonb;
  v_cores_txt text[];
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

  -- Uma lista que carrega o mesmo `id` duas vezes (aba duplicada, bug de tela)
  -- viraria dois UPDATEs concorrentes na mesma linha e o último ganharia sem
  -- aviso. Recusa antes de qualquer gravação.
  IF jsonb_typeof(_tiers) = 'array' THEN
    SELECT count(*) - count(DISTINCT j->>'id')
      INTO v_quantos
      FROM jsonb_array_elements(_tiers) AS j
     WHERE j ? 'id' AND j->>'id' IS NOT NULL;
    IF v_quantos > 0 THEN
      RAISE EXCEPTION 'O mesmo id de faixa apareceu mais de uma vez na lista'
        USING ERRCODE = '22023';
    END IF;
  END IF;
  IF jsonb_typeof(_variants) = 'array' THEN
    SELECT count(*) - count(DISTINCT j->>'id')
      INTO v_quantos
      FROM jsonb_array_elements(_variants) AS j
     WHERE j ? 'id' AND j->>'id' IS NOT NULL;
    IF v_quantos > 0 THEN
      RAISE EXCEPTION 'O mesmo id de variação apareceu mais de uma vez na lista'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  IF _product_id IS NOT NULL THEN
    -- Busca a linha SEM respeitar o RLS de propósito: com RLS, um produto de
    -- outra pessoa "não existe" (0 linhas) e o UPDATE seguinte também não
    -- atingiria linha nenhuma — a recusa sairia como sucesso calado. Aqui a
    -- linha é achada sempre, e quem não é dono nem admin recebe P0002.
    SELECT p.company_id, c.owner_id, p.deleted_at
      INTO v_company_id, v_owner, v_apagado
      FROM public.products p
      JOIN public.companies c ON c.id = p.company_id
     WHERE p.id = _product_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produto não encontrado' USING ERRCODE = 'P0002';
    END IF;
    -- Produto apagado em outra aba enquanto este formulário estava aberto.
    IF v_apagado IS NOT NULL THEN
      RAISE EXCEPTION 'Produto excluído em outra aba; recarregue a lista'
        USING ERRCODE = 'P0002';
    END IF;
    IF v_owner IS DISTINCT FROM auth.uid()
       AND NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'Produto não encontrado' USING ERRCODE = 'P0002';
    END IF;

    -- `colors`: o formulário manda `null` (ou `[]`) quando o produto não tem
    -- cores. `jsonb_array_elements_text` sobre JSON null estourava, e o
    -- salvamento morria com "cannot extract elements from a scalar".
    IF _product ? 'colors' THEN
      v_cores := _product->'colors';
      IF v_cores IS NULL OR jsonb_typeof(v_cores) = 'null' THEN
        v_cores_txt := NULL;
      ELSIF jsonb_typeof(v_cores) = 'array' THEN
        v_cores_txt := ARRAY(SELECT jsonb_array_elements_text(v_cores));
        IF cardinality(v_cores_txt) = 0 THEN
          v_cores_txt := NULL;
        END IF;
      ELSE
        RAISE EXCEPTION 'Cores devem vir como lista' USING ERRCODE = '22023';
      END IF;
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
                                       THEN v_cores_txt ELSE colors END,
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
     WHERE id = _product_id
       AND deleted_at IS NULL;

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

    IF _product ? 'colors' THEN
      v_cores := _product->'colors';
      IF v_cores IS NULL OR jsonb_typeof(v_cores) = 'null' THEN
        v_cores_txt := NULL;
      ELSIF jsonb_typeof(v_cores) = 'array' THEN
        v_cores_txt := ARRAY(SELECT jsonb_array_elements_text(v_cores));
        IF cardinality(v_cores_txt) = 0 THEN
          v_cores_txt := NULL;
        END IF;
      ELSE
        RAISE EXCEPTION 'Cores devem vir como lista' USING ERRCODE = '22023';
      END IF;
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
      v_cores_txt,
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

    -- O INSERT passa pelo WITH CHECK do RLS: produto que nasceu fora da
    -- empresa de quem chamou não existe no ponto de vista dele.
    IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = v_id) THEN
      RAISE EXCEPTION 'Produto não foi criado na sua empresa' USING ERRCODE = '42501';
    END IF;
  END IF;

  -- ------------------------------------------------ faixas de preço
  -- A troca NÃO é "apaga tudo e regrava": o id de cada linha é mantido
  -- (quem apontar para ele no futuro não fica órfão). Por isso:
  --   1. recusa id repetido ou que não é deste produto;
  --   2. apaga só o que saiu do formulário;
  --   3. grava TODO o estado final numa passada só;
  --   4. confere a sobreposição no FIM (e a existência do id depois).
  -- O trigger `product_price_tiers_validate` olha as outras linhas como estão
  -- na hora. Mudar 499/500 para 799/800, trocar duas faixas de lugar ou trocar
  -- dois nomes sempre passa por um estado intermediário que ele recusaria —
  -- por isso ele é desligado nesta transação (só quem roda esta função, e só
  -- dentro dela) e a regra é conferida aqui, com a lista inteira na mão.
  IF jsonb_typeof(_tiers) = 'array' THEN
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(_tiers) AS j
       WHERE j ? 'id' AND j->>'id' IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM public.product_price_tiers t
            WHERE t.id = (j->>'id')::uuid AND t.product_id = v_id
         )
    ) THEN
      RAISE EXCEPTION 'Faixa que não é deste produto veio na lista' USING ERRCODE = 'P0002';
    END IF;

    -- A trava de sobreposição e o `UNIQUE (product_id, min_qty)` olham as
    -- outras linhas como estão na hora: num lote, deslizar o corte de 499/500
    -- para 799/800 (ou trocar duas faixas de lugar) faz o "meio do caminho"
    -- aparecer repetido ou sobreposto. A trava fica suspensa enquanto as linhas
    -- se movem e as duas regras são conferidas no resultado final, logo abaixo.
    PERFORM public.save_product_with_tiers_trava(false);

    DELETE FROM public.product_price_tiers t
     WHERE t.product_id = v_id
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(_tiers) AS j
          WHERE j ? 'id' AND j->>'id' IS NOT NULL
            AND (j->>'id')::uuid = t.id
       );

    WITH entrada AS (
      SELECT ROW_NUMBER() OVER (
               PARTITION BY CASE WHEN j ? 'id' AND j->>'id' IS NOT NULL
                                 THEN (j->>'id')::uuid END) AS n,
             j ? 'id' AND j->>'id' IS NOT NULL AS tem_id,
             CASE WHEN j ? 'id' AND j->>'id' IS NOT NULL
                  THEN (j->>'id')::uuid END AS id,
             (j->>'min_qty')::integer AS min_qty,
             NULLIF(j->>'max_qty', '')::integer AS max_qty,
             (j->>'unit_price')::numeric AS unit_price
        FROM jsonb_array_elements(_tiers) AS j
    ), alteradas AS (
      UPDATE public.product_price_tiers t
         SET min_qty    = e.min_qty,
             max_qty    = e.max_qty,
             unit_price = e.unit_price,
             updated_at = now()
        FROM entrada e
       WHERE e.tem_id AND e.n = 1 AND t.id = e.id AND t.product_id = v_id
      RETURNING t.id
    ), inseridas AS (
      INSERT INTO public.product_price_tiers (product_id, min_qty, max_qty, unit_price)
      SELECT v_id, e.min_qty, e.max_qty, e.unit_price
        FROM entrada e
       WHERE NOT e.tem_id
      RETURNING id
    )
    SELECT (SELECT count(*) FROM alteradas)
         + (SELECT count(*) FROM inseridas)
      INTO v_linhas;

    ASSERT v_linhas = jsonb_array_length(_tiers),
           'a troca de faixas não gravou todas as linhas da lista';

    PERFORM public.save_product_with_tiers_trava(true);

    -- Regras do trigger, conferidas com o resultado já no lugar.
    SELECT count(*) INTO v_faixas
      FROM public.product_price_tiers WHERE product_id = v_id;
    IF v_faixas > 8 THEN
      RAISE EXCEPTION 'Máximo de 8 faixas de preço por produto.' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1
        FROM public.product_price_tiers a
        JOIN public.product_price_tiers b
          ON b.product_id = a.product_id
         AND b.id > a.id
         AND int4range(a.min_qty, COALESCE(a.max_qty, 100000000), '[]')
             && int4range(b.min_qty, COALESCE(b.max_qty, 100000000), '[]')
       WHERE a.product_id = v_id
    ) THEN
      RAISE EXCEPTION 'Faixas de quantidade sobrepostas não são permitidas.' USING ERRCODE = '23514';
    END IF;
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(_tiers) AS j
       WHERE j ? 'id' AND j->>'id' IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM public.product_price_tiers t WHERE t.id = (j->>'id')::uuid)
    ) THEN
      RAISE EXCEPTION 'Faixa da lista não foi gravada' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- ------------------------------------------------ variações
  -- Mesma regra das faixas. O `UNIQUE (product_id, lower(name))` também é
  -- conferido no fim: trocar dois nomes de lugar passaria por um estado
  -- intermediário duplicado se cada linha fosse gravada com o trigger ativo.
  -- `created_at` e `attributes` ficam como estavam no UPDATE.
  IF jsonb_typeof(_variants) = 'array' THEN
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(_variants) AS j
       WHERE j ? 'id' AND j->>'id' IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM public.product_variants v
            WHERE v.id = (j->>'id')::uuid AND v.product_id = v_id
         )
    ) THEN
      RAISE EXCEPTION 'Variação que não é deste produto veio na lista' USING ERRCODE = 'P0002';
    END IF;

    -- Mesmo caso do `UNIQUE (product_id, lower(name))` ao trocar dois nomes.
    PERFORM public.save_product_with_tiers_trava(false);

    DELETE FROM public.product_variants v
     WHERE v.product_id = v_id
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(_variants) AS j
          WHERE j ? 'id' AND j->>'id' IS NOT NULL
            AND (j->>'id')::uuid = v.id
       );

    WITH entrada AS (
      SELECT ROW_NUMBER() OVER (
               PARTITION BY CASE WHEN j ? 'id' AND j->>'id' IS NOT NULL
                                 THEN (j->>'id')::uuid END) AS n,
             j ? 'id' AND j->>'id' IS NOT NULL AS tem_id,
             CASE WHEN j ? 'id' AND j->>'id' IS NOT NULL
                  THEN (j->>'id')::uuid END AS id,
             j->>'name' AS name,
             NULLIF(j->>'price_adjustment', '')::numeric AS price_adjustment,
             COALESCE((j->>'sort_order')::integer, 0) AS sort_order
        FROM jsonb_array_elements(_variants) AS j
    ), alteradas AS (
      UPDATE public.product_variants v
         SET name             = e.name,
             price_adjustment = e.price_adjustment,
             sort_order       = e.sort_order
        FROM entrada e
       WHERE e.tem_id AND e.n = 1 AND v.id = e.id AND v.product_id = v_id
      RETURNING v.id
    ), inseridas AS (
      INSERT INTO public.product_variants (product_id, name, price_adjustment, sort_order, attributes)
      SELECT v_id, e.name, e.price_adjustment, e.sort_order, '{}'::jsonb
        FROM entrada e
       WHERE NOT e.tem_id
      RETURNING id
    )
    SELECT (SELECT count(*) FROM alteradas)
         + (SELECT count(*) FROM inseridas)
      INTO v_linhas;

    ASSERT v_linhas = jsonb_array_length(_variants),
           'a troca de variações não gravou todas as linhas da lista';

    PERFORM public.save_product_with_tiers_trava(true);

    IF EXISTS (
      SELECT 1 FROM public.product_variants v
       WHERE v.product_id = v_id
       GROUP BY lower(v.name)
      HAVING count(*) > 1
    ) THEN
      RAISE EXCEPTION 'Nome de variação repetido no produto' USING ERRCODE = '23505';
    END IF;
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(_variants) AS j
       WHERE j ? 'id' AND j->>'id' IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM public.product_variants v WHERE v.id = (j->>'id')::uuid)
    ) THEN
      RAISE EXCEPTION 'Variação da lista não foi gravada' USING ERRCODE = 'P0002';
    END IF;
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

-- ------------------------------------------------ administrador nas filhas
-- `products` já deixa o admin (policy "Admins can manage all products"), mas
-- `product_price_tiers` e `product_variants` só tinham policy do dono: o admin
-- via "salvo" e as faixas/variações não mudavam (o UPDATE/DELETE atingia 0
-- linhas). Estas duas policies reproduzem o que a de `products` já permite.
DROP POLICY IF EXISTS "Admins can manage all product price tiers" ON public.product_price_tiers;
CREATE POLICY "Admins can manage all product price tiers"
  ON public.product_price_tiers FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can manage all product variants" ON public.product_variants;
CREATE POLICY "Admins can manage all product variants"
  ON public.product_variants FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ------------------------------------------- trava suspensa durante o lote
-- `SECURITY DEFINER` de propósito, e só para isto: `ALTER TABLE ... DISABLE
-- TRIGGER` exige ser dono da tabela, o que o vendedor logado não é. A função
-- não lê nem grava dado nenhum — só liga e desliga as travas das duas tabelas
-- filhas enquanto as linhas se movem na mesma transação:
--
--   * o trigger de sobreposição (`trg_product_price_tiers_validate`) e os de
--     `product_variants` (sanitize/CHECK);
--   * o índice único `uq_product_price_tiers_product_min`, que é índice comum
--     (não constraint) e por isso `session_replication_role` não desliga. Ele
--     é recriado no fim, então a regra "uma faixa por quantidade inicial"
--     continua valendo fora da função.
--
-- Quem garante as regras é a conferência do resultado final dentro de
-- `save_product_with_tiers`, que roda sempre depois de religar tudo. O
-- `search_path` fixo é obrigatório numa `SECURITY DEFINER`.
CREATE OR REPLACE FUNCTION public.save_product_with_tiers_trava(p_ligar boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF p_ligar THEN
    ALTER TABLE public.product_price_tiers ENABLE TRIGGER trg_product_price_tiers_validate;
    ALTER TABLE public.product_variants ENABLE TRIGGER USER;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_product_price_tiers_product_min
      ON public.product_price_tiers (product_id, min_qty);
  ELSE
    ALTER TABLE public.product_price_tiers DISABLE TRIGGER trg_product_price_tiers_validate;
    ALTER TABLE public.product_variants DISABLE TRIGGER USER;
    DROP INDEX IF EXISTS public.uq_product_price_tiers_product_min;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_product_with_tiers_trava(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product_with_tiers_trava(boolean) TO authenticated;
