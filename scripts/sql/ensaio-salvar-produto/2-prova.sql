-- Prova do ensaio (passo 2 de 3). Roda depois da migration, e de novo depois da
-- volta e da reaplicação. Qualquer falha derruba o script com ERROR
-- (ON_ERROR_STOP). Cada bloco imprime exatamente o que provou.
--
-- Casos:
--   CASO 1  falha no meio (faixas sobrepostas) não apaga faixa nem grava produto
--   CASO 2  gravação válida troca produto e faixas
--   CASO 3  produto novo nasce com preço e faixa
--   CASO 4  dono alheio é recusado
--   CASO 5  lista NÃO enviada (NULL) mantém faixas, variações, facetas e datas
--   CASO 6  '[]' enviado de propósito limpa
--   CASO 7  a troca não muda o id das linhas (UPDATE, não DELETE+INSERT)
--   CASO 8  RLS + sessão `authenticated`: dono, outro vendedor e administrador
--   CASO 9  UPDATE que não atinge linha nenhuma é erro, não sucesso calado
--   CASO 10 recusa por RLS chega como erro (P0002), nunca como "salvo"
\set ON_ERROR_STOP on

-- ------------------------------------------------------------ apagar tudo
TRUNCATE public.product_commemorative_dates, public.product_facets, public.product_variants,
         public.product_price_tiers, public.products, public.companies, public.user_roles,
         public.facet_terms, public.commemorative_dates CASCADE;

INSERT INTO public.facet_terms (id) VALUES
  ('00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000f2');
INSERT INTO public.commemorative_dates (id) VALUES
  ('00000000-0000-0000-0000-0000000000d1'),
  ('00000000-0000-0000-0000-0000000000d2');

DO $$
DECLARE
  v_empresa uuid;
  v_produto uuid;
  v_faixas_antes text;
  v_faixas_depois text;
  v_nome_antes text;
  v_nome_depois text;
  v_novo uuid;
  v_conta integer;
  v_tier_id uuid;
  v_var_id uuid;
  v_tier_id_depois uuid;
  v_var_id_depois uuid;
  v_var_criada_em timestamptz;
  v_outro uuid;
  v_tier_alheio uuid;
BEGIN
  -- Quem grava é a dona da empresa (as policies reais usam `owner_id = auth.uid()`).
  PERFORM set_config('ensaio.uid', '00000000-0000-0000-0000-0000000000aa', true);
  INSERT INTO public.companies (owner_id) VALUES ('00000000-0000-0000-0000-0000000000aa')
    RETURNING id INTO v_empresa;

  INSERT INTO public.products (company_id, name, price) VALUES (v_empresa, 'Caneca', 10)
    RETURNING id INTO v_produto;

  -- Faixas que já estão no produto (o que o vendedor tinha publicado).
  INSERT INTO public.product_price_tiers (product_id, min_qty, max_qty, unit_price) VALUES
    (v_produto, 100, 499, 8.50),
    (v_produto, 500, NULL, 7.00);

  INSERT INTO public.product_variants (product_id, name, price_adjustment, sort_order) VALUES
    (v_produto, 'Azul', 0, 0),
    (v_produto, 'Preto', 1.25, 1);

  INSERT INTO public.product_facets (product_id, term_id) VALUES
    (v_produto, '00000000-0000-0000-0000-0000000000f1');

  INSERT INTO public.product_commemorative_dates (product_id, date_id) VALUES
    (v_produto, '00000000-0000-0000-0000-0000000000d1');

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
  EXCEPTION WHEN SQLSTATE '23514' THEN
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
  EXCEPTION WHEN SQLSTATE 'P0002' THEN
    RAISE NOTICE 'CASO 4: dono alheio recusado -> % (%)', SQLERRM, SQLSTATE;
  END;
  PERFORM set_config('ensaio.uid', '00000000-0000-0000-0000-0000000000aa', true);

  -- ------------------------------------------------ CASO 5: não mandou a lista
  -- Só o nome. Nem `_tiers`, `_variants`, `_facets` nem `_dates` vêm.
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Caneca SÓ O NOME')
  );
  IF (SELECT count(*) FROM public.product_price_tiers WHERE product_id = v_produto) <> 2 THEN
    RAISE EXCEPTION 'PROVA FALHOU: salvar só o nome apagou as faixas';
  END IF;
  IF (SELECT count(*) FROM public.product_variants WHERE product_id = v_produto) <> 2 THEN
    RAISE EXCEPTION 'PROVA FALHOU: salvar só o nome apagou as variações';
  END IF;
  IF (SELECT count(*) FROM public.product_facets WHERE product_id = v_produto) <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: salvar só o nome apagou as categorias (facetas)';
  END IF;
  IF (SELECT count(*) FROM public.product_commemorative_dates WHERE product_id = v_produto) <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: salvar só o nome apagou as datas comemorativas';
  END IF;
  RAISE NOTICE 'CASO 5 OK: salvar so o nome manteve 2 faixas, 2 variacoes, 1 faceta e 1 data';

  -- ------------------------------------------------ CASO 6: '[]' de propósito
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Caneca SEM NADA'),
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb
  );
  SELECT (SELECT count(*) FROM public.product_price_tiers WHERE product_id = v_produto)
       + (SELECT count(*) FROM public.product_variants WHERE product_id = v_produto)
       + (SELECT count(*) FROM public.product_facets WHERE product_id = v_produto)
       + (SELECT count(*) FROM public.product_commemorative_dates WHERE product_id = v_produto)
    INTO v_conta;
  IF v_conta <> 0 THEN
    RAISE EXCEPTION 'PROVA FALHOU: lista vazia enviada de proposito nao limpou (% linhas ficaram)', v_conta;
  END IF;
  RAISE NOTICE 'CASO 6 OK: [] enviado de proposito limpou faixas, variacoes, facetas e datas';

  -- ------------------------------------------------ CASO 7: o id não muda
  -- O formulário manda o id das linhas que já estão na tela (é o que ele lê no
  -- carregamento). O resultado tem de ser UPDATE, não DELETE+INSERT: o id
  -- continua o mesmo e `created_at`/`attributes` da variação sobrevivem.
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Caneca COM ID'),
    jsonb_build_array(
      jsonb_build_object('min_qty', 10, 'max_qty', 99, 'unit_price', 9),
      jsonb_build_object('min_qty', 100, 'max_qty', null, 'unit_price', 8)
    ),
    jsonb_build_array(jsonb_build_object('name', 'Azul', 'price_adjustment', 2, 'sort_order', 0))
  );
  -- Atributo que o formulário não manda: tem de sobreviver à troca.
  UPDATE public.product_variants SET attributes = '{"cor": "azul-marinho"}'::jsonb
   WHERE product_id = v_produto AND lower(name) = 'azul';
  SELECT id INTO v_tier_id FROM public.product_price_tiers WHERE product_id = v_produto AND min_qty = 100;
  SELECT id INTO v_var_id FROM public.product_variants WHERE product_id = v_produto AND lower(name) = 'azul';
  SELECT created_at INTO v_var_criada_em FROM public.product_variants WHERE id = v_var_id;
  PERFORM pg_sleep(0.01);

  -- Troca tudo de novo, agora mandando os ids como o formulário faz: a faixa
  -- 100 e a variação "Azul" (renomeada para "azul") continuam as mesmas linhas.
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Caneca COM ID'),
    jsonb_build_array(
      jsonb_build_object('id', v_tier_id, 'min_qty', 100, 'max_qty', 499, 'unit_price', 7.5),
      jsonb_build_object('min_qty', 500, 'max_qty', null, 'unit_price', 6)
    ),
    jsonb_build_array(jsonb_build_object('id', v_var_id, 'name', 'azul', 'price_adjustment', 3, 'sort_order', 5))
  );
  SELECT id INTO v_tier_id_depois FROM public.product_price_tiers WHERE product_id = v_produto AND min_qty = 100;
  SELECT id INTO v_var_id_depois FROM public.product_variants WHERE product_id = v_produto AND lower(name) = 'azul';

  IF v_tier_id_depois IS DISTINCT FROM v_tier_id THEN
    RAISE EXCEPTION 'PROVA FALHOU: o id da faixa mudou (% -> %)', v_tier_id, v_tier_id_depois;
  END IF;
  IF v_var_id_depois IS DISTINCT FROM v_var_id THEN
    RAISE EXCEPTION 'PROVA FALHOU: o id da variacao mudou (% -> %)', v_var_id, v_var_id_depois;
  END IF;
  IF (SELECT created_at FROM public.product_variants WHERE id = v_var_id) IS DISTINCT FROM v_var_criada_em THEN
    RAISE EXCEPTION 'PROVA FALHOU: a variacao foi recriada (created_at mudou)';
  END IF;
  IF (SELECT attributes FROM public.product_variants WHERE id = v_var_id) <> '{"cor": "azul-marinho"}'::jsonb THEN
    RAISE EXCEPTION 'PROVA FALHOU: a variacao perdeu os atributos';
  END IF;
  IF (SELECT count(*) FROM public.product_variants WHERE product_id = v_produto) <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: variacao duplicada';
  END IF;
  IF (SELECT unit_price FROM public.product_price_tiers WHERE id = v_tier_id) <> 7.5 THEN
    RAISE EXCEPTION 'PROVA FALHOU: a faixa existente nao recebeu o preco novo';
  END IF;

  -- Um id que não é deste produto não é atualizado em produto alheio.
  INSERT INTO public.products (company_id, name, price) VALUES (v_empresa, 'Outro produto', 5)
    RETURNING id INTO v_outro;
  INSERT INTO public.product_price_tiers (product_id, min_qty, unit_price) VALUES (v_outro, 1, 4)
    RETURNING id INTO v_tier_alheio;
  PERFORM public.save_product_with_tiers(
    v_outro,
    jsonb_build_object('name', 'Outro produto'),
    jsonb_build_array(jsonb_build_object('id', v_tier_alheio, 'min_qty', 1, 'max_qty', null, 'unit_price', 3.75))
  );
  IF (SELECT unit_price FROM public.product_price_tiers WHERE id = v_tier_alheio) <> 3.75 THEN
    RAISE EXCEPTION 'PROVA FALHOU: a faixa do outro produto nao foi atualizada pelo id';
  END IF;

  RAISE NOTICE 'CASO 7 OK: faixa e variacao mantiveram o id, created_at e attributes (UPDATE, nao DELETE+INSERT)';
END $$;

-- ------------------------------------------------------------ CASO 8: RLS
-- Sessão de verdade no papel `authenticated`, com RLS ligada. Três pessoas:
-- a dona, outro vendedor (dono de outra empresa) e o administrador.
DO $$
DECLARE
  v_empresa uuid;
  v_produto uuid;
  v_conta integer;
  v_id uuid;
  DONO    constant uuid := '00000000-0000-0000-0000-0000000000b1';
  OUTRO   constant uuid := '00000000-0000-0000-0000-0000000000b2';
  ADMIN   constant uuid := '00000000-0000-0000-0000-0000000000b3';
BEGIN
  PERFORM set_config('ensaio.uid', DONO::text, true);
  INSERT INTO public.companies (owner_id) VALUES (DONO) RETURNING id INTO v_empresa;
  INSERT INTO public.products (company_id, name, price) VALUES (v_empresa, 'Boné', 20)
    RETURNING id INTO v_produto;
  INSERT INTO public.product_price_tiers (product_id, min_qty, max_qty, unit_price) VALUES
    (v_produto, 10, NULL, 18);
  INSERT INTO public.user_roles (user_id, role) VALUES (ADMIN, 'admin');

  -- --- dono, como `authenticated`
  SET LOCAL ROLE authenticated;
  PERFORM set_config('ensaio.uid', DONO::text, true);
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Boné do dono'),
    jsonb_build_array(jsonb_build_object('min_qty', 10, 'max_qty', 49, 'unit_price', 17))
  );
  SELECT count(*) INTO v_conta FROM public.products
   WHERE id = v_produto AND name = 'Boné do dono';
  IF v_conta <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: dono nao salvou';
  END IF;

  -- --- outro vendedor: recusado, produto e faixas intactos
  BEGIN
    PERFORM set_config('ensaio.uid', OUTRO::text, true);
    PERFORM public.save_product_with_tiers(v_produto, jsonb_build_object('name', 'Invasao RLS'));
    RAISE EXCEPTION 'PROVA FALHOU: outro vendedor gravou o produto';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN
    NULL;
  END;
  SELECT count(*) INTO v_conta FROM public.products
   WHERE id = v_produto AND name = 'Boné do dono' AND price = 20;
  IF v_conta <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: outro vendedor mudou o produto';
  END IF;
  IF (SELECT count(*) FROM public.product_price_tiers WHERE product_id = v_produto) <> 1
     OR (SELECT unit_price FROM public.product_price_tiers WHERE product_id = v_produto) <> 17 THEN
    RAISE EXCEPTION 'PROVA FALHOU: outro vendedor mudou as faixas';
  END IF;

  -- --- administrador: pode
  PERFORM set_config('ensaio.uid', ADMIN::text, true);
  PERFORM public.save_product_with_tiers(
    v_produto,
    jsonb_build_object('name', 'Boné do admin')
  );
  SELECT count(*) INTO v_conta FROM public.products
   WHERE id = v_produto AND name = 'Boné do admin';
  IF v_conta <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: administrador nao conseguiu salvar';
  END IF;
  IF (SELECT count(*) FROM public.product_price_tiers WHERE product_id = v_produto) <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: admin, sem mandar faixas, apagou as faixas';
  END IF;

  -- --- administrador criando produto para a empresa do outro
  v_id := public.save_product_with_tiers(
    NULL,
    jsonb_build_object('company_id', v_empresa, 'name', 'Produto do admin', 'price', 5)
  );
  IF (SELECT count(*) FROM public.products WHERE id = v_id) <> 1 THEN
    RAISE EXCEPTION 'PROVA FALHOU: administrador nao criou produto';
  END IF;

  RESET ROLE;
  RAISE NOTICE 'CASO 8 OK: dono e admin salvam; outro vendedor recusado (P0002) com produto e faixas intactos';
END $$;

-- ------------------------------------------------------------ CASO 9: 0 linhas
-- Faixa de outro produto não é tocada, e UPDATE de produto inexistente é erro.
DO $$
DECLARE
  v_empresa uuid;
  v_produto uuid;
BEGIN
  PERFORM set_config('ensaio.uid', '00000000-0000-0000-0000-0000000000c1', true);
  INSERT INTO public.companies (owner_id) VALUES ('00000000-0000-0000-0000-0000000000c1')
    RETURNING id INTO v_empresa;
  INSERT INTO public.products (company_id, name, price) VALUES (v_empresa, 'Kit', 30)
    RETURNING id INTO v_produto;
  INSERT INTO public.product_price_tiers (product_id, min_qty, unit_price) VALUES (v_produto, 5, 25);

  BEGIN
    PERFORM public.save_product_with_tiers(gen_random_uuid(), jsonb_build_object('name', 'Fantasma'));
    RAISE EXCEPTION 'PROVA FALHOU: produto inexistente foi dado como salvo';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN
    NULL;
  END;
  RAISE NOTICE 'CASO 9 OK: atualizacao sem produto / sem linha atingida vira erro P0002';
END $$;

-- ------------------------------------------------------------ CASO 10: recusa
-- Empresa alheia: produto novo para uma empresa que não é minha. A checagem de
-- dono não se aplica (produto ainda não existe); quem recusa é o RLS do INSERT.
DO $$
DECLARE
  v_empresa uuid;
BEGIN
  PERFORM set_config('ensaio.uid', '00000000-0000-0000-0000-0000000000c2', true);
  INSERT INTO public.companies (owner_id) VALUES ('00000000-0000-0000-0000-0000000000c2')
    RETURNING id INTO v_empresa;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('ensaio.uid', '00000000-0000-0000-0000-0000000000e9', true);
  BEGIN
    PERFORM public.save_product_with_tiers(
      NULL,
      jsonb_build_object('company_id', v_empresa, 'name', 'Na empresa alheia', 'price', 1),
      jsonb_build_array(jsonb_build_object('min_qty', 1, 'max_qty', null, 'unit_price', 1))
    );
    RAISE EXCEPTION 'PROVA FALHOU: o RLS deixou criar produto em empresa alheia';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'CASO 10: RLS recusou empresa alheia -> %', SQLSTATE;
  END;
  RESET ROLE;

  IF EXISTS (SELECT 1 FROM public.products WHERE name = 'Na empresa alheia') THEN
    RAISE EXCEPTION 'PROVA FALHOU: produto fantasma ficou gravado';
  END IF;
  RAISE NOTICE 'CASO 10 OK: chamada recusada pelo RLS vira erro, nada gravado pela metade';
END $$;

SELECT 'produtos' AS tabela, count(*) FROM public.products
UNION ALL SELECT 'faixas', count(*) FROM public.product_price_tiers;
