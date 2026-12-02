-- Adiciona à publicação `supabase_realtime` as tabelas que o app assina.
--
-- O código mantém cinco subscrições `postgres_changes`:
--
--   notifications      (src/hooks/use-notifications.ts)        -> FALTAVA
--   conversations      (painel.mensagens.index.tsx)            -> FALTAVA
--   messages           (painel.mensagens.$id.tsx)              -> FALTAVA
--   message_reactions  (painel.mensagens.$id.tsx)              -> já estava
--   leads              (painel.tsx)                            -> já estava
--
-- As três primeiras tinham `REPLICA IDENTITY FULL` configurado — alguém
-- começou o trabalho — mas nunca entraram na publicação. E sem estar na
-- publicação, o Postgres não emite as mudanças: o `.subscribe()` conecta, não
-- dá erro nenhum, e simplesmente nada chega. O efeito, invisível em teste
-- manual rápido:
--
--   - o sino de notificações nunca piscava sozinho (só ao recarregar);
--   - a lista de conversas não subia mensagem nova;
--   - o CHAT INTERNO não recebia mensagem em tempo real — o comprador escrevia
--     e o vendedor só via depois de recarregar a página, o que num chat é a
--     diferença entre a feature existir e não existir.
--
-- Guardado em DO/IF para ser idempotente, no mesmo padrão já usado para
-- `leads`: `ALTER PUBLICATION ... ADD TABLE` falha se a tabela já estiver lá.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['notifications', 'conversations', 'messages']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

-- REPLICA IDENTITY FULL é necessário para o filtro por coluna funcionar no
-- realtime (ex.: `filter: user_id=eq.<id>` em notifications). Já estava nas
-- três, mas repetido aqui para um banco criado do zero não depender da ordem.
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.conversations REPLICA IDENTITY FULL;
ALTER TABLE public.messages REPLICA IDENTITY FULL;
