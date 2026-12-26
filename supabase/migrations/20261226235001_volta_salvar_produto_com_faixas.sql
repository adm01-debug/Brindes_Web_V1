-- Volta atrás de `20261226235000_salvar_produto_com_faixas.sql`.
--
-- Enquanto a tela não chama `save_product_with_tiers`, esta função não é usada
-- por ninguém: apagá-la devolve o banco ao estado anterior, com o salvamento
-- em várias gravações que a tela usa hoje.
--
-- Uso (só em banco de teste, ou em produção pelo caminho de sempre — PR):
--   psql "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261226235001_volta_salvar_produto_com_faixas.sql
-- Se este arquivo já tiver sido registrado como migração aplicada, marcá-lo
-- como revertido antes (o histórico de migrações do projeto é a fonte da verdade).

DROP FUNCTION IF EXISTS public.save_product_with_tiers(uuid, jsonb, jsonb, jsonb, jsonb, jsonb);
