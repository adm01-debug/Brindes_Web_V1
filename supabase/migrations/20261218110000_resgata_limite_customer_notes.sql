-- Resgata o último fragmento do trabalho do PR #54, fechado sem merge.
--
-- Aquele PR trouxe `quote_cart_items.customer_notes` — a observação que o COMPRADOR
-- escreve por item, separada de `notes`, que é automática e guarda a referência de preço
-- de tabela montada na adição ao carrinho. A coluna, a UI e o contrato entre os dois campos
-- foram todos resgatados para a main (`20261208210000_restaura_objetos_fora_de_migration.sql`
-- e `quote-cart-notes-contract.test.ts`), mas o CHECK de comprimento ficou para trás:
-- `qci_customer_notes_len` existe em produção e NENHUMA migration o cria.
--
-- Por que isso importa mesmo com a produção já correta: a CI monta um banco limpo a partir
-- das migrations, e qualquer recriação do banco (restauração, ambiente novo, preview) nasceria
-- sem o teto de 500 caracteres que a produção tem. O campo é texto livre preenchido por
-- visitante anônimo; sem teto, uma linha do carrinho aceita texto de tamanho arbitrário.
--
-- O teto é 500 porque é esse o `maxLength` do campo no drawer do carrinho
-- (`quote-cart-drawer.tsx`). Os dois precisam continuar iguais — há guarda de teste para isso.
--
-- Idempotente e sem DROP: em produção a constraint já existe e este bloco não faz nada.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.quote_cart_items'::regclass
      AND conname = 'qci_customer_notes_len'
  ) THEN
    ALTER TABLE public.quote_cart_items
      ADD CONSTRAINT qci_customer_notes_len
      CHECK (customer_notes IS NULL OR length(customer_notes) <= 500);
  END IF;
END $$;

COMMENT ON COLUMN public.quote_cart_items.customer_notes IS
  'Observação livre do COMPRADOR por item, até 500 caracteres (mesmo teto do maxLength no '
  'drawer do carrinho). Não confundir com `notes`, que é automática e guarda a referência '
  'de preço de tabela da faixa escolhida.';
