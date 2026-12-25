-- Fixture do backend descartável da CI (`supabase start`).
--
-- Os contratos de RLS em src/lib/rls-contract.test.ts precisam de uma empresa
-- aprovada com o id usado nas provas de leitura. Sem ela, o INSERT anônimo em
-- `leads` é barrado pela policy por outro motivo e a falta de GRANT passaria
-- batido. O dono é um usuário de auth que só existe aqui (owner_id é NOT NULL
-- com FK para auth.users) e a empresa dele é a única que ele tem.

INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at)
VALUES (
  '00000000-0000-4000-8000-00000000d0e0',
  'dono-de-teste@promobrindes.invalid',
  crypt('senha-de-teste', gen_salt('bf')),
  now()
)
ON CONFLICT (id) DO NOTHING;

-- `ON CONFLICT` sem alvo cobre qualquer unicidade violada (id, slug, owner_id).
INSERT INTO public.companies (id, owner_id, name, slug, status)
VALUES (
  '39446c22-5c84-4218-a2c1-fc824920d9e4',
  '00000000-0000-4000-8000-00000000d0e0',
  'Promo Brindes',
  'promo-brindes',
  'approved'
)
ON CONFLICT DO NOTHING;