-- ============================================================
-- Quem pergunta passa a enxergar a própria pergunta
-- ============================================================
--
-- CONTEXTO
-- `product_questions` nasceu (20260723130843) com estas policies:
--
--   SELECT  "Public reads answered questions"     status = 'answered'
--   SELECT  "Company owner reads own questions"   dono da empresa
--   INSERT  "Authenticated can ask"               asker_user_id = auth.uid()
--   UPDATE  "Company owner answers"               dono da empresa
--   DELETE  "Asker deletes own pending"           asker_user_id = auth.uid()
--                                                 AND status = 'pending'
--
-- O comentário da última, no original, é explícito sobre a intenção:
-- "Autor pode apagar sua pergunta enquanto pendente". Só que NENHUMA
-- policy de SELECT cobre o autor. O resultado é que:
--
--   * a pergunta some no instante em que é enviada — o autor recebe um
--     toast e nunca mais vê nada, nem "em moderação", nem "rejeitada";
--   * a policy de DELETE é inutilizável na prática, porque a tela não
--     tem como listar o que apagar.
--
-- A tabela irmã `company_reviews` tem a policy simétrica desde sempre
-- ("Authors view own reviews", `auth.uid() = author_id`), e a tela de
-- avaliações mostra o estado da moderação justamente por causa dela.
-- Aqui a metade de leitura ficou para trás.
--
-- CORREÇÃO
-- Policy de SELECT para o autor, espelhando a de `company_reviews`.
-- Permissiva, então soma-se às existentes: não restringe o que o
-- público nem o dono da empresa já enxergam.
--
-- Idempotente via pg_policies em vez de DROP POLICY: nada a derrubar,
-- e assim a migration pode ser reaplicada sem efeito colateral.
-- ------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'product_questions'
       AND policyname = 'Asker reads own questions'
  ) THEN
    CREATE POLICY "Asker reads own questions"
      ON public.product_questions FOR SELECT
      TO authenticated
      USING (asker_user_id = auth.uid());
  END IF;
END $$;

COMMENT ON TABLE public.product_questions IS
  'Perguntas de compradores sobre produtos. O autor lê as próprias (qualquer status) por "Asker reads own questions" — sem ela a policy de DELETE para pendentes fica inalcançável, porque a tela não consegue listar o que apagar.';
