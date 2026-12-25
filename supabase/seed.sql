-- Fixture do backend descartável da CI (`supabase start`).
--
-- Os contratos de RLS em src/lib/rls-contract.test.ts precisam de uma empresa
-- APROVADA. Sem ela, o INSERT anônimo em `leads` é barrado pela policy por outro
-- motivo (empresa pendente) e a falta de GRANT passaria batido.
--
-- Quem cria a empresa é o próprio schema: `handle_new_user` roda no INSERT em
-- `auth.users` e já abre a empresa como `pending`. Criar outra aqui colidiria em
-- `companies_owner_id_key` (`owner_id` é UNIQUE), por isso o seed não insere
-- empresa: ele aprova a que a trigger criou.
--
-- A guarda `companies_guard_owner_update` recusa a mudança de status para quem
-- não é admin. Aqui a guarda é desativada só durante este comando: o seed roda
-- como postgres (dono das tabelas) e não há JWT, então `has_role` não isentaria
-- ninguém. A guarda volta ligada antes do fim.
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at)
VALUES (
  '00000000-0000-4000-8000-00000000d0e0',
  'dono-de-teste@promobrindes.invalid',
  crypt('senha-de-teste', gen_salt('bf')),
  now()
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.companies DISABLE TRIGGER companies_guard_owner_update;

UPDATE public.companies
   SET status = 'approved'
 WHERE owner_id = '00000000-0000-4000-8000-00000000d0e0';

ALTER TABLE public.companies ENABLE TRIGGER companies_guard_owner_update;