-- Dedupe de visualização: janela de 1 hora vira 1 dia
--
-- `product_views_dedupe` descarta a linha quando o mesmo `ip_hash` já viu o
-- mesmo produto na última hora. A janela curta faz o contador medir recarga de
-- página, não audiência: quem abre o produto de manhã e volta à tarde conta
-- duas vezes, e `products.views_count` — que é o que a ordenação "Mais vistos"
-- de `/buscar` usa (`CASE WHEN _sort = 'popular' THEN b.views_count END`) —
-- passa a premiar o produto que alguém deixou aberto e recarregou, não o mais
-- procurado.
--
-- Um dia é a granularidade em que "quantas pessoas viram isto hoje" faz
-- sentido: o visitante que volta noutro dia é audiência nova, o que recarrega
-- a página é a mesma pessoa. O índice já existente
-- (`idx_product_views_flood (product_id, ip_hash, viewed_at DESC)`) atende a
-- consulta sem índice novo.
--
-- Só a função muda; nada de dado é reescrito e nada é apagado.

CREATE OR REPLACE FUNCTION public.product_views_dedupe()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Sem ip_hash não há como identificar o visitante (chamada do painel, import,
  -- backfill): a linha entra. A rota pública sempre manda o hash.
  IF NEW.ip_hash IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.product_views
    WHERE product_id = NEW.product_id
      AND ip_hash = NEW.ip_hash
      AND viewed_at > now() - interval '1 day'
  ) THEN
    RETURN NULL; -- mesma pessoa, mesmo produto, mesmo dia: não conta de novo
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.product_views_dedupe() FROM PUBLIC, anon, authenticated;
