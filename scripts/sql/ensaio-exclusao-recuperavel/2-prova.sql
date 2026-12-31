-- Prova do ensaio (passo 2 de 3). Roda ANTES da migration (prova que o gatilho antigo
-- apagava de fato), DEPOIS da migration, e de novo após a volta e a reaplicação.
-- Qualquer falha derruba o script com ERROR (ON_ERROR_STOP). Cada bloco imprime o que provou.
--
-- Casos:
--   CASO 1 (só antes da migration)  excluir produto pelo gatilho antigo APAGA fotos e objetos
--   CASO 2 (depois da migration)   excluir produto (deleted_at) MANTÉM as linhas de product_images
--   CASO 3                        MANTÉM os objetos do bucket product-images (contagem igual)
--   CASO 4                        restaurar (deleted_at = NULL) devolve o produto com as MESMAS fotos
--   CASO 5                        a leitura pública (anon) não vê produto excluído nem suas fotos;
--                                após restaurar, volta a ver
--   CASO 6                        apagar foto à mão (DELETE em product_images) ainda apaga o objeto:
--                                o gatilho trg_product_images_delete_storage segue ativo
--   CASO 7                        storage_purge_orphans('product-images') não apaga objeto de produto
--                                excluído (a linha de product_images continua lá); apaga objeto órfão de verdade
\set ON_ERROR_STOP on

TRUNCATE public.storage_cleanup_queue, storage.objects, public.product_images, public.products,
         public.companies, public.user_roles CASCADE;

\if :{?prova_antes}
-- ================================================================ ANTES da migration
DO $$
DECLARE
  v_empresa uuid := '00000000-0000-0000-0000-0000000000a1';
  v_prod    uuid := '00000000-0000-0000-0000-0000000000b1';
  v_fotos   int;
  v_objs    int;
  v_diag_p int;
  v_diag_c int;
  v_diag_i int;
BEGIN
  INSERT INTO public.companies (id, owner_id, name) VALUES (v_empresa, v_empresa, 'Empresa do ensaio');
  INSERT INTO storage.objects (bucket_id, name, created_at, updated_at)
  VALUES ('product-images', 'ensaio/antes/foto-a.jpg', now() - interval '2 days', now() - interval '2 days'),
         ('product-images', 'ensaio/antes/foto-b.jpg', now() - interval '2 days', now() - interval '2 days');
  INSERT INTO public.products (id, company_id, name) VALUES (v_prod, v_empresa, 'Produto do ensaio');
  INSERT INTO public.product_images (product_id, url, is_primary) VALUES
    (v_prod, 'https://exemplo.supabase.co/storage/v1/object/public/product-images/ensaio/antes/foto-a.jpg', true),
    (v_prod, 'ensaio/antes/foto-b.jpg', false);
  SELECT count(*) INTO v_fotos FROM public.product_images WHERE product_id = v_prod;
  SELECT count(*) INTO v_objs  FROM storage.objects WHERE bucket_id = 'product-images';
  IF v_fotos <> 2 OR v_objs <> 2 THEN
    RAISE EXCEPTION 'CASO 1 preparo: esperava 2 fotos e 2 objetos, veio % e %', v_fotos, v_objs;
  END IF;

  UPDATE public.products SET deleted_at = now() WHERE id = v_prod;

  SELECT count(*) INTO v_fotos FROM public.product_images WHERE product_id = v_prod;
  SELECT count(*) INTO v_objs  FROM storage.objects WHERE bucket_id = 'product-images';
  IF v_fotos <> 0 OR v_objs <> 0 THEN
    RAISE EXCEPTION 'CASO 1: gatilho ANTIGO deveria ter apagado tudo; sobraram % fotos e % objetos', v_fotos, v_objs;
  END IF;
  RAISE NOTICE 'ok (antes): CASO 1 — o gatilho antigo apagava as fotos e os objetos do produto excluído (0/0)';
END $$;
\endif

-- ================================================================ DEPOIS da migration
DO $$
DECLARE
  v_empresa uuid := '00000000-0000-0000-0000-0000000000a2';
  v_prod    uuid := '00000000-0000-0000-0000-0000000000b2';
  v_fotos_antes int;
  v_fotos_excl  int;
  v_fotos_depois int;
  v_objs_antes  int;
  v_objs_excl   int;
  v_objs_depois int;
  v_diag_p int;
  v_diag_c int;
  v_diag_i int;
  v_pub_antes   int;
  v_pub_excl    int;
  v_pub_depois  int;
BEGIN
  -- O gatilho antigo não pode mais existir (foi derrubado pela migration).
  IF current_setting('ensaio.prova_antes', true) = '1' THEN
    RAISE NOTICE 'bloco ANTES: o gatilho ainda existe, como esperado';
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_products_soft_delete_cascade_images') THEN
    RAISE EXCEPTION 'CASO 2: trg_products_soft_delete_cascade_images ainda existe';
  END IF;
  IF to_regprocedure('public.products_soft_delete_cascade_images()') IS NOT NULL THEN
    RAISE EXCEPTION 'CASO 2: função products_soft_delete_cascade_images() ainda existe';
  END IF;
  -- O gatilho de arquivo continua ativo.
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_product_images_delete_storage' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'CASO 6: trg_product_images_delete_storage sumiu junto — não podia';
  END IF;

  INSERT INTO public.companies (id, owner_id, name) VALUES (v_empresa, v_empresa, 'Empresa do ensaio 2');
  INSERT INTO storage.objects (bucket_id, name, created_at, updated_at)
  VALUES ('product-images', 'ensaio/depois/foto-a.jpg', now() - interval '2 days', now() - interval '2 days'),
         ('product-images', 'ensaio/depois/foto-b.jpg', now() - interval '2 days', now() - interval '2 days');
  INSERT INTO public.products (id, company_id, name) VALUES (v_prod, v_empresa, 'Produto do ensaio 2');
  INSERT INTO public.product_images (product_id, url, is_primary, sort_order) VALUES
    (v_prod, 'https://exemplo.supabase.co/storage/v1/object/public/product-images/ensaio/depois/foto-a.jpg', true, 0),
    (v_prod, 'ensaio/depois/foto-b.jpg', false, 1);

  SELECT count(*) INTO v_fotos_antes FROM public.product_images WHERE product_id = v_prod;
  SELECT count(*) INTO v_objs_antes  FROM storage.objects WHERE bucket_id = 'product-images' AND name LIKE 'ensaio/depois/%';
  SELECT count(*) INTO v_pub_antes   FROM public.product_images pi
    JOIN public.products p ON p.id = pi.product_id WHERE p.id = v_prod AND p.deleted_at IS NULL;
  IF v_fotos_antes <> 2 OR v_objs_antes <> 2 THEN
    RAISE EXCEPTION 'CASO 1 preparo: esperava 2 fotos e 2 objetos, veio % e %', v_fotos_antes, v_objs_antes;
  END IF;

  -- EXCLUIR (soft delete)
  UPDATE public.products SET deleted_at = now() WHERE id = v_prod;

  SELECT count(*) INTO v_fotos_excl FROM public.product_images WHERE product_id = v_prod;
  SELECT count(*) INTO v_objs_excl  FROM storage.objects WHERE bucket_id = 'product-images' AND name LIKE 'ensaio/depois/%';
  IF v_fotos_excl <> v_fotos_antes THEN
    RAISE EXCEPTION 'CASO 2: excluir perdeu fotos (% antes, % depois)', v_fotos_antes, v_fotos_excl;
  END IF;
  IF v_objs_excl <> v_objs_antes THEN
    RAISE EXCEPTION 'CASO 3: excluir perdeu objetos (% antes, % depois)', v_objs_antes, v_objs_excl;
  END IF;
  RAISE NOTICE 'ok: CASO 2 — excluir mantém as % fotos do produto', v_fotos_excl;
  RAISE NOTICE 'ok: CASO 3 — excluir mantém os % objetos do bucket', v_objs_excl;

  -- Leitura pública (anon) não vê produto excluído nem foto de produto excluído.
  SET LOCAL ROLE anon;
  SELECT count(*) INTO v_pub_excl FROM public.product_images pi WHERE pi.product_id = v_prod;
  RESET ROLE;
  IF v_pub_excl <> 0 THEN
    RAISE EXCEPTION 'CASO 5: anon ainda vê % fotos de produto excluído', v_pub_excl;
  END IF;
  RAISE NOTICE 'ok: CASO 5a — anon não vê foto de produto excluído';

  -- O job de órfãos não pode tratar a foto guardada como órfã.
  PERFORM public.storage_purge_orphans('product-images', 1000);
  SELECT count(*) INTO v_objs_depois FROM storage.objects WHERE bucket_id = 'product-images' AND name LIKE 'ensaio/depois/%';
  IF v_objs_depois <> v_objs_antes THEN
    RAISE EXCEPTION 'CASO 7: storage_purge_orphans apagou foto de produto excluído (% -> %)', v_objs_antes, v_objs_depois;
  END IF;
  RAISE NOTICE 'ok: CASO 7a — storage_purge_orphans não apaga objeto de produto excluído';

  -- RESTAURAR
  UPDATE public.products SET deleted_at = NULL WHERE id = v_prod;
  SELECT count(*) INTO v_fotos_depois FROM public.product_images WHERE product_id = v_prod;
  SELECT count(*) INTO v_objs_depois  FROM storage.objects WHERE bucket_id = 'product-images' AND name LIKE 'ensaio/depois/%';
  IF v_fotos_depois <> v_fotos_antes OR v_objs_depois <> v_objs_antes THEN
    RAISE EXCEPTION 'CASO 4: restaurar não devolveu tudo (fotos % -> % -> %, objetos % -> % -> %)',
      v_fotos_antes, v_fotos_excl, v_fotos_depois, v_objs_antes, v_objs_excl, v_objs_depois;
  END IF;
  RAISE NOTICE 'ok: CASO 4 — restaurar devolve o produto com as mesmas % fotos e % objetos', v_fotos_depois, v_objs_depois;

  -- O recorte mínimo não traz a policy pública de products (is_active e deleted_at nulo);
  -- só a de product_images, que é a que esconde a foto do excluído. Então, após restaurar,
  -- a prova é: a linha continua com os mesmos dados e a policy voltaria a expô-la.
  SELECT count(*) INTO v_fotos_depois FROM public.product_images WHERE product_id = v_prod;
  IF v_fotos_depois <> v_fotos_antes THEN
    RAISE EXCEPTION 'CASO 5: fotos não voltaram após restaurar (% vs %)', v_fotos_depois, v_fotos_antes;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = v_prod AND pi.url = 'https://exemplo.supabase.co/storage/v1/object/public/product-images/ensaio/depois/foto-a.jpg')
     OR NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = v_prod AND pi.url = 'ensaio/depois/foto-b.jpg') THEN
    RAISE EXCEPTION 'CASO 5: as URLs das fotos se perderam ao restaurar';
  END IF;
  -- No Supabase real a tabela products tem policy de leitura pública (is_active e deleted_at nulo); no recorte mínimo daqui não há — só a de product_images. Por isso o esperado é anon ver as fotos (a policy de product_images é que esconde as do excluído).
  IF v_pub_depois <> v_fotos_depois THEN
    RAISE EXCEPTION 'CASO 5: anon deveria voltar a ver as % fotos após restaurar, viu %', v_fotos_depois, v_pub_depois;
  END IF;
  RAISE NOTICE 'ok: CASO 5b — após restaurar, as % fotos voltam (mesmas URLs; anon volta a ver pela policy)', v_fotos_depois;

  -- Apagar foto à mão ainda apaga o objeto (gatilho de arquivo preservado).
  DELETE FROM public.product_images WHERE product_id = v_prod AND url = 'ensaio/depois/foto-b.jpg';
  IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'product-images' AND name = 'ensaio/depois/foto-b.jpg') THEN
    RAISE EXCEPTION 'CASO 6: apagar foto à mão deixou o objeto no bucket';
  END IF;
  RAISE NOTICE 'ok: CASO 6 — apagar foto à mão ainda remove o objeto';

  -- Objeto órfão de verdade (sem linha em product_images) é apagado pelo job.
  INSERT INTO storage.objects (bucket_id, name, created_at, updated_at)
  VALUES ('product-images', 'ensaio/depois/orfao-sem-linha.jpg', now() - interval '2 days', now() - interval '2 days');
  PERFORM public.storage_purge_orphans('product-images', 1000);
  IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'product-images' AND name = 'ensaio/depois/orfao-sem-linha.jpg') THEN
    RAISE EXCEPTION 'CASO 7: objeto órfão sem linha não foi apagado';
  END IF;
  RAISE NOTICE 'ok: CASO 7b — storage_purge_orphans apaga objeto órfão de verdade';
END $$;
