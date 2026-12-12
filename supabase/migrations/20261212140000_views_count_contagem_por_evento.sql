-- `products.views_count` não era mais uma contagem: virava um histórico de
-- tentativas de INSERT.
--
-- `products.views_count` é o número que a tela de produto mostra e o que a
-- ordenação "populares" (`CASE WHEN _sort = 'popular' THEN b.views_count`)
-- usa. O escritor era só `trg_product_views_increment` (AFTER INSERT em
-- `product_views`, migration 20260716135609). Mas `trg_product_views_dedupe`
-- (BEFORE INSERT, mesma migration) descarta a linha repetida devolvendo NULL.
--
-- Em PostgreSQL, trigger de linha BEFORE que devolve NULL **não aborta a
-- consulta**: nenhum trigger AFTER da mesma linha roda e o comando termina
-- com sucesso. O `.insert()` do cliente recebia sucesso, a página não tinha
-- como saber que o registro foi descartado, e o contador nunca subia para
-- linha descartada. Medido em produção em 12/12/2026:
--
--   soma de products.views_count ....... 5.231
--   linhas reais em product_views .....     3
--
-- O único view real registrado até hoje é de 08/12, anterior ao dedupe, e
-- mesmo ele não entrou no contador: `product_views` está vazia desde então.
-- Ou seja, `views_count` estava errado nos dois sentidos.

-- 1) O contador passa a ser decidido no MESMO ponto em que a linha é
--    descartada. Em BEFORE INSERT, `_dedupe` roda primeiro (a ordem dos nomes
--    garante: _dedupe < _increment); se ele devolver NULL, o BEFORE desta
--    função nem é executado e o contador não sobe.
--
--    A regra de dedupe em si não muda: continua exigindo `ip_hash`. O cliente
--    da rota de produto insere só `product_id`, então quem evita view repetida
--    ali é o `sessionStorage` do frontend; o que esta migration corrige é o
--    contador ficar coerente com a linha que de fato entra na tabela.
CREATE OR REPLACE FUNCTION public.product_views_increment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.products
     SET views_count = COALESCE(views_count, 0) + 1
   WHERE id = NEW.product_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.product_views_increment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_product_views_increment ON public.product_views;
CREATE TRIGGER trg_product_views_increment
  BEFORE INSERT ON public.product_views
  FOR EACH ROW
  EXECUTE FUNCTION public.product_views_increment();

-- 2) Recontagem a partir da única fonte que conta visualização de verdade.
--    Sem este passo, os 5.231 errados continuariam na tela e na ordenação
--    "populares" mesmo com o trigger corrigido.
UPDATE public.products p
   SET views_count = (
     SELECT count(*) FROM public.product_views v WHERE v.product_id = p.id
   );