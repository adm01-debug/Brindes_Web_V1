-- Fixture do backend descartável da CI (`supabase start`).
--
-- Os contratos de RLS em src/lib/rls-contract.test.ts precisam de uma empresa
-- aprovada para medir o canal público de lead: sem a empresa, o INSERT anônimo
-- é barrado pela policy por outro motivo e a falta de GRANT passaria batido.
-- Id fixo; a mesma linha existe em produção e é usada pelas provas de leitura.

INSERT INTO public.companies (id, name, slug, status)
VALUES (
  '39446c22-5c84-4218-a2c1-fc824920d9e4',
  'Promo Brindes',
  'promo-brindes',
  'approved'
)
ON CONFLICT (id) DO NOTHING;