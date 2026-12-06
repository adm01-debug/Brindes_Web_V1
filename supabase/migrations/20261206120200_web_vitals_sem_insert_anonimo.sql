-- `web_vitals_events` aceitava INSERT anônimo ILIMITADO.
--
-- O endpoint `/api/public/hooks/web-vitals` tem rate limit por IP, mas ele era
-- contornável: a policy `wv_events_insert_public` dava INSERT a anon, e a chave
-- publicável está no bundle do navegador — então qualquer um podia chamar o
-- PostgREST direto e inflar a tabela sem passar pelo limite. Diferente de
-- `leads`, que tem controle no próprio banco.
--
-- Agora a escrita é só do service_role, feita pelo endpoint. O rate limit do
-- app passa a ser a única porta, e portanto efetivo.

DROP POLICY IF EXISTS wv_events_insert_public ON public.web_vitals_events;
REVOKE INSERT ON public.web_vitals_events FROM anon, authenticated;
GRANT INSERT ON public.web_vitals_events TO service_role;

COMMENT ON TABLE public.web_vitals_events IS
  'Eventos de Web Vitals. Escrita SÓ via /api/public/hooks/web-vitals (service_role), que aplica rate limit por IP.';
