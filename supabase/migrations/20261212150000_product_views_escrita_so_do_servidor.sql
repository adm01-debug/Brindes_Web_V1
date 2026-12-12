-- Visualização de produto: escrita passa a ser exclusiva do servidor
--
-- Diagnóstico em produção (12/12):
--   * `pg_policies` de `product_views` tinha "Anyone can log a view for
--     visible products" FOR INSERT TO anon,authenticated;
--   * `information_schema.role_table_grants` mostrava INSERT apenas para
--     `authenticated`, `postgres` e `service_role` — `anon` NUNCA teve o grant.
--
-- Consequência: o `.insert()` que `produto.$id.tsx` fazia com a chave
-- publicável falhava em toda visita ("permission denied for table
-- product_views") e o erro era engolido por `.then(() => {}, () => {})`.
-- `products.views_count` ficou parado e as 3 linhas existentes em
-- `product_views` tinham `ip_hash` nulo — nenhuma veio do fluxo de visita.
--
-- A policy de INSERT é, portanto, uma porta que nunca abriu para o visitante e
-- que mantém `authenticated` capaz de inflar visualização pelo PostgREST. A
-- escrita agora é feita só por `service_role`, em
-- `src/routes/api/public/hooks/product-view.ts`, que calcula `ip_hash` (hash
-- com salt, nunca o IP em claro) e assina o rate limit por visitante.
--
-- As policies de SELECT ficam: admin vê tudo, dono da empresa vê o produto dele.

DROP POLICY IF EXISTS "Anyone can log a view for visible products" ON public.product_views;

-- O grant de INSERT para `authenticated` também sai. Sem policy de INSERT ele
-- já não autorizava nada, mas deixar o privilégio na mão de uma tabela de
-- auditoria é convite para a próxima policy "temporária" reabrir o buraco.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.product_views FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.product_views FROM anon;
