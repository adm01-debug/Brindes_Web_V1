-- O papel `anon` tinha DELETE, UPDATE, INSERT e TRUNCATE em praticamente todas
-- as tabelas expostas pelo PostgREST. As policies de RLS salvavam o caso por
-- acidente: só existiam policies para `authenticated`/`public` (SELECT), então
-- `anon` era bloqueado por falta de policy de escrita, não por falta de grant.
--
-- A chave publicável está no bundle do navegador, então qualquer visitante pode
-- chamar o PostgREST direto. Depender de "não existe policy de escrita" é uma
-- trava só: criar uma policy `ALL` para leitura, ou um `USING (true)` numa
-- revisão futura, abre escrita anônima em toda a tabela sem que ninguém note.
-- Medido antes desta migration: `DELETE /rest/v1/favorites?id=eq.<uuid>`
-- respondia `204` para `anon` — nada foi apagado porque o filtro não casava
-- com linha nenhuma, mas o comando foi aceito.
--
-- O que o site anônimo escreve passa por função `SECURITY DEFINER` (avaliações,
-- views, vitals, relatórios de CSP) ou pela service_role — com UMA exceção, que
-- é justamente `leads`: o formulário de contato (`lead-form.tsx`) e o pedido de
-- amostra (`sample-request-form.tsx`) fazem `INSERT` direto na tabela como
-- `anon`, e a policy "Qualquer um envia lead" existe para isso. Por isso
-- `leads` fica FORA do laço abaixo; revogar ali derrubava os três caminhos
-- públicos de pedido (contato, amostra e carrinho) com 401.
-- O SELECT anônimo fica como está: é ele que serve catálogo, facetas e vitrines.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p')
       AND c.relname <> 'leads'
  LOOP
    EXECUTE format(
      'REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon',
      r.relname
    );
  END LOOP;
END $$;

-- `v_slow_queries` e as materialized views já não têm grant para `anon` — a
-- leitura de estatística de query só existe pela RPC `get_slow_queries`, que
-- checa `has_role(admin)`. Nada a revogar aqui.
