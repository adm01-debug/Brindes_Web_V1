-- Adiciona índice às colunas de FK que ficaram sem cobertura.
--
-- Auditoria de 10/12/2026 (cruzando information_schema.key_column_usage
-- contra pg_indexes) achou 8 colunas de chave estrangeira, todas com
-- ON DELETE CASCADE ou SET NULL, sem nenhum índice cujo início seja a
-- própria coluna:
--
--   conversations.product_id        (SET NULL)
--   favorites.company_id            (CASCADE)
--   favorites.product_id            (CASCADE)
--   kits.created_by                 (SET NULL)
--   messages.sender_id              (CASCADE, NOT NULL)
--   product_questions.answered_by   (SET NULL)
--   product_questions.asker_user_id (SET NULL)
--   quote_cart_items.product_id     (CASCADE, NOT NULL)
--
-- Sem o índice, apagar uma linha do lado referenciado (produto, empresa,
-- usuário) obriga a varredura completa da tabela dependente para resolver o
-- CASCADE/SET NULL. `favorites` e `messages` são as que mais crescem.
--
-- Índices parciais (`WHERE col IS NOT NULL`) nas colunas opcionais, como já
-- é o padrão do projeto (`favorites_user_product_uniq`,
-- `idx_messages_unread`). Todos com `IF NOT EXISTS`: idempotente, não altera
-- nada se já existirem.

CREATE INDEX IF NOT EXISTS idx_conversations_product_id
  ON public.conversations (product_id)
  WHERE product_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_favorites_company_id
  ON public.favorites (company_id)
  WHERE company_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_favorites_product_id
  ON public.favorites (product_id)
  WHERE product_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_kits_created_by
  ON public.kits (created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_messages_sender_id
  ON public.messages (sender_id);

CREATE INDEX IF NOT EXISTS idx_product_questions_answered_by
  ON public.product_questions (answered_by)
  WHERE answered_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_product_questions_asker_user_id
  ON public.product_questions (asker_user_id)
  WHERE asker_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quote_cart_items_product_id
  ON public.quote_cart_items (product_id);
