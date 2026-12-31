-- Volta atrás de `20261231233000_exclusao_recuperavel_de_produto.sql`.
--
-- Fica AQUI, fora de `supabase/migrations`, de propósito: volta não é migração; é roteiro de
-- reversão, aplicado à mão pelo caminho de sempre (PR), nunca direto em produção.
--
-- Recria o gatilho `trg_products_soft_delete_cascade_images` e a função
-- `products_soft_delete_cascade_images` com a definição original de
-- `supabase/migrations/20260716174527_e84afc14-4d09-4780-b97e-daa0131d7955.sql:94-111`.
-- Com isto o comportamento antigo volta: excluir produto (gravar deleted_at) apaga product_images
-- e, pelo gatilho de arquivo, os objetos do bucket.
--
-- Uso (só em banco de teste, ou em produção pelo caminho de sempre — PR):
--   psql "$URL" -v ON_ERROR_STOP=1 -f scripts/sql/ensaio-exclusao-recuperavel/volta.sql
-- Se a migração já tiver sido registrada como aplicada, marcá-la como revertida antes
-- (o histórico de migrações do projeto é a fonte da verdade).

BEGIN;

CREATE OR REPLACE FUNCTION public.products_soft_delete_cascade_images()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.deleted_at IS NULL) AND (NEW.deleted_at IS NOT NULL) THEN
    DELETE FROM public.product_images WHERE product_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_soft_delete_cascade_images ON public.products;
CREATE TRIGGER trg_products_soft_delete_cascade_images
AFTER UPDATE OF deleted_at ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_soft_delete_cascade_images();

COMMIT;
