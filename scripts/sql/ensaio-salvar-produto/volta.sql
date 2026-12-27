-- Volta atrás de `20261226235000_salvar_produto_com_faixas.sql`.
--
-- Fica AQUI, fora de `supabase/migrations`, de propósito: com número de
-- migração (`20261226235001_...`), quem aplicasse as pendentes criaria a
-- função e a apagaria logo em seguida. Volta não é migração; é roteiro de
-- reversão, aplicado à mão pelo caminho de sempre (PR), nunca direto.
--
-- Enquanto a tela não chama `save_product_with_tiers`, esta função não é usada
-- por ninguém: apagá-la devolve o banco ao estado anterior, com o salvamento
-- em várias gravações que a tela usa hoje.
--
-- Uso (só em banco de teste, ou em produção pelo caminho de sempre — PR):
--   psql "$URL" -v ON_ERROR_STOP=1 -f scripts/sql/ensaio-salvar-produto/volta.sql
-- Se a migração já tiver sido registrada como aplicada, marcá-la como
-- revertida antes (o histórico de migrações do projeto é a fonte da verdade).

DROP FUNCTION IF EXISTS public.save_product_with_tiers(uuid, jsonb, jsonb, jsonb, jsonb, jsonb);

-- As duas policies de administrador nas tabelas filhas também saem: antes desta
-- migração elas não existiam.
DROP POLICY IF EXISTS "Admins can manage all product price tiers" ON public.product_price_tiers;
DROP POLICY IF EXISTS "Admins can manage all product variants" ON public.product_variants;

DROP FUNCTION IF EXISTS public.save_product_with_tiers_trava(boolean);
