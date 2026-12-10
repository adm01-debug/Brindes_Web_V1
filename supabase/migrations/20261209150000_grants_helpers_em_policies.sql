-- Ambientes criados fora do projeto original (local, staging, recuperação após
-- perda do projeto) não herdam os grants legados e as policies quebram em vez
-- de filtrar. Provado em banco descartável montado só com estas migrations:
--   anon          SELECT kits            -> 42501 permission denied for function has_role
--   authenticated SELECT messages        -> 42501 permission denied for function is_conversation_participant
--
-- Expressão de policy RLS é avaliada com os privilégios de quem consulta: a
-- função usada dentro dela precisa de EXECUTE para aquele papel. A 20260802115055
-- assumiu que "as policies rodam como owner" — não rodam; o 42501 acima mostra.
-- `has_role` só tinha EXECUTE em authenticated, embora as policies de kits e
-- kit_items sejam TO public (anon incluso) e /kits dependa delas.

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role)
  TO anon, authenticated, service_role;

-- `is_conversation_participant` continua fora do alcance de anon (nenhuma policy
-- de chat vale para anon), mas as três policies de `messages` são TO authenticated
-- e chamam a função: sem EXECUTE, o chat de quem está logado devolve 42501.
GRANT EXECUTE ON FUNCTION public.is_conversation_participant(uuid, uuid)
  TO authenticated, service_role;
