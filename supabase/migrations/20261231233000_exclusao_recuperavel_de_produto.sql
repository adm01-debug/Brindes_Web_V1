-- Excluir produto deixa de apagar as fotos: o soft delete passa a ter volta (DAD-05 / E126).
--
-- 'Excluir' no painel só grava `deleted_at` (src/routes/_authenticated/painel.produtos.index.tsx),
-- mas o gatilho `trg_products_soft_delete_cascade_images` (migrations/20260716174527:94-111)
-- apagava TODAS as linhas de `product_images` do produto — e, desde 20261218120000, o gatilho
-- `trg_product_images_delete_storage` apagava também o arquivo do bucket `product-images`.
-- Resultado: excluir por engano era irreversível. Com o soft delete o produto já não aparece:
-- as policies de leitura de products e product_images filtram `deleted_at IS NULL`.
--
-- Esta migration remove APENAS o gatilho da cascata e a função dele. O gatilho
-- `trg_product_images_delete_storage` (apaga arquivo quando a foto é apagada à mão) continua
-- ativo e intocado. A varredura `storage_purge_orphans('product-images')` só apaga objeto sem
-- linha correspondente em `product_images`; como a linha permanece, a foto do produto excluído
-- NÃO é tratada como órfã e sobrevive ao job diário.
--
-- O que foi apagado por esta cascata ANTES desta migration não volta (não há como recuperar).
-- Não há expurgo por prazo (decisão D31): o que estiver excluído fica guardado para sempre.
-- Rollback: scripts/sql/ensaio-exclusao-recuperavel/volta.sql.
--
-- VOLTA: CREATE TRIGGER trg_products_soft_delete_cascade_images AFTER UPDATE ON public.products
--   FOR EACH ROW WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
--   EXECUTE FUNCTION public.products_soft_delete_cascade_images();
--   (a função volta por inteiro no volta.sql; sem ela o gatilho não cria, então rode o
--   CREATE OR REPLACE FUNCTION desse arquivo antes do CREATE TRIGGER)
--
-- Idempotente: pode rodar mais de uma vez.

DROP TRIGGER IF EXISTS trg_products_soft_delete_cascade_images ON public.products;
DROP FUNCTION IF EXISTS public.products_soft_delete_cascade_images();
