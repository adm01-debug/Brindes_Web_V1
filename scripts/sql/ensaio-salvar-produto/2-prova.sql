-- Prova do ensaio (passo 2 de 3). Roda depois da migration (e de novo depois da volta e da
-- reaplicação). Cada bloco imprime o que provou; qualquer falha derruba o
-- script com ERROR (ON_ERROR_STOP).
\set ON_ERROR_STOP on

DO $$
DECLARE
  v_empresa uuid;
  v_produto uuid;
  v_faixas_antes text;
  v_faixas_depois text;
  v_nome_antes text;
  v_nome_depois text;
  v_novo uuid;
BEGIN
  -- Quem grava é a dona da empresa (nas policies reais, `owner_id = auth.uid()`).
  PERFORM set_config('ensaio.uid', '00000000-0000-0000-0000-0000000000aa', true);
  INSERT INTO public.companies (owner_id) VALUES ('00000000-0000-0000-0000-0000000000aa')
    RETURNING id INTO v_empresa;

  INSERT INTO public.products (company_id, name, price) VALUES (v_empresa, 'Caneca', 10)
    RETURNING id INTO v_produto;

  -- Faixas que já estão no produto (o que o vendedor tinha publicado).
  INSERT INTO public.product_price_tiers (product_id, min_qty, max_qty, unit_price) VALUES
    (v_produto, 100, 499, 8.50),
    (v_produto, 500, NULL, 7.00);

  SELECT string_agg(min_qty::text || ':' || coalesce(max_qty::text, '+') || ':' || unit_price::text, ','
                    ORDER BY min_qty)
    INTO v_faixas_antes
    FROM public.product_price_tiers WHERE product_id = v_produto;
  SELECT name INTO v_nome_antes FROM public.products WHERE id = v_produto;

  -- ------------------------------------------------ CASO 1: falha no meio
  -- Renomeia o produto E manda faixas SOBREPOSTAS (o trigger do banco recusa a
  -- segunda). Antes, o nome já teria sido gravado e as faixas antigas já
  -- apagadas — o produto ficava publicado sem tabela de preço.
  BEGIN
    PERFORM public.save_product_with_tiers(
      v_produto,
      jsonb_build_object('name', 'Caneca NOVA', 'price', 99),
      jsonb_build_array(
        jsonb_build_object('min_qty', 100, 'max_qty', 999, 'unit_price', 9),
        jsonb_build_object('min_qty', 500, 'max_qty', null, 'unit_price', 8)
      )
    );
    RAISE EXCEPTION 'PROVA FALHOU: a gravação inválida passou';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'CASO 1: falha esperada -> % (%)', SQLERRM, SQLSTATE;
  END;

  SELECT string_agg(min_qty::text || ':' || coalesce(max_qty::text, '+') || ':' || unit_price::text, ','
                    ORDER BY min_qty)
    INTO v_faixas_depois
    FROM public.product_price_tiers WHERE product_id = v_produto;
  SELECT name INTO v_nome_depois FROM public.products WHERE id = v_produto;

  IF v_faixas_depois IS DISTINCT FROM v_faixas_antes THEN
    RAISE EXCEPTION 'PROVA FALHOU: as faixas mudaram depois da falha (% -> %)', v_faixas_antes, v_faixas_depois;
  END IF;
  IF v_nome_depois IS DISTINCT FROM v_nome_antes THEN
    RAISE EXCEPTION 'PROVA FALHOU: o nome foi gravado pela metade (% -> %)', v_nome_antes, v_nome_depois;
  END IF;
  RAISE NOTICE 'CASO 1 OK: falha no meio nao apagou faixa (% ficaram)', v_faixas_antes;

  -- ------------------------------------------------ CASO 2: gravação válida
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Caneca NOVA', 'price', 99, 'price_on_request', false),
    jsonb_build_array(
      jsonb_build_object('min_qty', 50, 'max_qty', 99, 'unit_price', 9.5),
      jsonb_build_object('min_qty', 100, 'max_qty', null, 'unit_price', 8)
    )
  );
  IF (SELECT count(*) FROM public.product_price_tiers WHERE product_id = v_produto) <> 2 THEN
    RAISE EXCEPTION 'PROVA FALHOU: gravacao valida nao trocou as faixas';
  END IF;
  IF (SELECT name FROM public.products WHERE id = v_produto) <> 'Caneca NOVA' THEN
    RAISE EXCEPTION 'PROVA FALHOU: gravacao valida nao salvou o produto';
  END IF;
  RAISE NOTICE 'CASO 2 OK: gravacao valida trocou produto e faixas (2 faixas)';

  -- ------------------------------------------------ CASO 3: produto novo
  v_novo := public.save_product_with_tiers(
    NULL,
    jsonb_build_object('company_id', v_empresa, 'name', 'Chaveiro', 'price', 1500.50,
                       'price_on_request', false, 'colors', jsonb_build_array('Azul', 'Preto')),
    jsonb_build_array(jsonb_build_object('min_qty', 10, 'max_qty', null, 'unit_price', 12.9))
  );
  IF (SELECT count(*) FROM public.product_price_tiers WHERE product_id = v_novo) <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: produto novo sem as faixas';
  END IF;
  IF (SELECT price FROM public.products WHERE id = v_novo) <> 1500.50 THEN
    RAISE EXCEPTION 'PROVA FALHOU: produto novo sem o preco';
  END IF;
  RAISE NOTICE 'CASO 3 OK: produto novo nasceu com preco e 1 faixa';

  -- ------------------------------------------------ CASO 4: sem dono, sem graça
  PERFORM set_config('ensaio.uid', gen_random_uuid()::text, true);
  BEGIN
    PERFORM public.save_product_with_tiers(v_produto, jsonb_build_object('name', 'Invasao'));
    RAISE EXCEPTION 'PROVA FALHOU: pessoa de fora gravou';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'CASO 4: dono alheio recusado -> % (%)', SQLERRM, SQLSTATE;
  END;
END $$;

SELECT 'produtos' AS tabela, count(*) FROM public.products
UNION ALL SELECT 'faixas', count(*) FROM public.product_price_tiers;
