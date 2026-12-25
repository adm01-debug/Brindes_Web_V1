-- Fixture do backend descartável da CI (`supabase start`).
--
-- Os contratos de RLS em src/lib/rls-contract.test.ts precisam de uma empresa
-- APROVADA. Sem ela, o INSERT anônimo em `leads` é barrado pela policy por outro
-- motivo (empresa pendente) e a falta de GRANT passaria batido.
--
-- Quem cria a empresa é o próprio schema: `handle_new_user` roda no INSERT em
-- `auth.users` e já abre a empresa como `pending`. Criar outra aqui colidiria em
-- `companies_owner_id_key` (`owner_id` é UNIQUE), por isso o seed NÃO insere
-- empresa: ele aprova a que a trigger criou.
--
-- A guarda `companies_guard_owner_update` recusa a mudança de status para quem
-- não é admin. Pôr o usuário na lista de admins de `user_roles` levaria a
-- empresa dele para o topo de todo teste que mede "empresa comum", então a
-- aprovação sai do caminho normal do admin: a RPC `admin_set_company_status`
-- (SECURITY DEFINER), que registra a decisão no audit_log como qualquer outra.

INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at)
VALUES (
  '00000000-0000-4000-8000-00000000d0e0',
  'dono-de-teste@promobrindes.invalid',
  crypt('senha-de-teste', gen_salt('bf')),
  now()
)
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  v_id uuid;
BEGIN
  SELECT id INTO v_id
    FROM public.companies
   WHERE owner_id = '00000000-0000-4000-8000-00000000d0e0'
   LIMIT 1;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'handle_new_user não criou a empresa do usuário de teste';
  END IF;

  IF EXISTS (SELECT 1 FROM public.companies WHERE id = v_id AND status = 'approved') THEN
    RETURN;
  END IF;

  PERFORM public.admin_set_company_status(v_id, 'approved', NULL);
END $$;