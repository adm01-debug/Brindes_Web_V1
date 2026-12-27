-- Apaga os 3 eventos de CSP que eu mesmo gerei para provar que a rota de relato
-- (`/api/public/hooks/csp-report`) grava. Eles nao sao violacao do site: sao
-- sondas enviadas a mao, e ficam na tela de observabilidade como se fossem
-- falha de seguranca real.
--
-- Identificacao por `id` + `created_at` + `document_uri` (nada de `LIKE` em
-- `document_uri`, que pegaria qualquer pagina futura com nome parecido).
-- Pode rodar mais de uma vez: a segunda execucao apaga zero.
--
--   b51a80de | 26/12 14:46:20.302326+00 | /                         | script-src inline
--   8280466d | 26/12 15:50:27.949520+00 | /prova-1650               | exemplo.invalid/x.js
--   260bd4db | 27/12 13:31:14.779184+00 | /prova-chave-admin-271227 | exemplo.test/x.js
--
-- Notificacao nao existe para este tipo de evento (so `cron_watchdog` cria
-- notificacao), entao esta migration mexe numa tabela e so nela.

DELETE FROM public.security_events se
 USING (VALUES
   ('b51a80de-0bb8-450f-9127-50bcfbee5431'::uuid, timestamptz '2026-12-26 14:46:20.302326+00', 'https://brindes-web-v1.vercel.app/'),
   ('8280466d-b081-4ac0-a998-1f1c3785fce7'::uuid, timestamptz '2026-12-26 15:50:27.94952+00',  'https://brindes-web-v1.vercel.app/prova-1650'),
   ('260bd4db-9277-4488-990d-60c4a0bd560e'::uuid, timestamptz '2026-12-27 13:31:14.779184+00', 'https://brindes-web-v1.vercel.app/prova-chave-admin-271227')
 ) AS alvo(id, created_at, document_uri)
 WHERE se.id = alvo.id
   AND se.created_at = alvo.created_at
   AND se.metadata->>'document_uri' = alvo.document_uri
   AND se.event_type LIKE 'csp_violation:%';