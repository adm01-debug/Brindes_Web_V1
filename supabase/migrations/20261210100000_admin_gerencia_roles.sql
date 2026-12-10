-- `user_roles` tinha banco e regra (RLS "Admins can manage roles", `has_role`,
-- `handle_new_user` atribuindo `company_owner`) prontos desde a migration
-- original, mas nenhuma tela: promover ou remover um admin só era possível
-- com INSERT/DELETE manual no banco. Auditoria de 10/12/2026 achou
-- `user_roles` referenciada só em `rls-contract.test.ts` — zero leitura/escrita
-- pelo app. Único caminho hoje para o dono criar um segundo admin.
--
-- Duas RPCs, mesmo padrão de `get_cron_problems`/`request_product_remoderation`
-- (SECURITY DEFINER, checa `has_role(auth.uid(), 'admin')` por dentro, EXECUTE
-- liberado para `authenticated` porque a guarda está no corpo da função):
--
--   admin_list_user_roles()           -- lista todo papel concedido, com e-mail
--   admin_set_user_role(email, role, grant) -- concede ou revoga um papel
--
-- `admin_set_user_role` resolve o usuário por e-mail em `auth.users` (só
-- SECURITY DEFINER alcança esse schema) e nunca deixa o admin autenticado
-- remover o próprio papel de admin — trava contra lockout (ninguém mais
-- conseguiria promover um novo admin depois).
--
-- Toda concessão/revogação grava em `audit_log` (mesmo padrão de
-- `audit_companies_status`), então o histórico de quem foi promovido/removido
-- e por quem fica auditável no próprio painel (Admin: dashboard já lê
-- `audit_log`).

CREATE OR REPLACE FUNCTION public.admin_list_user_roles()
RETURNS TABLE (user_id uuid, email text, role public.app_role, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT ur.user_id, u.email::text, ur.role, ur.created_at
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  ORDER BY ur.role, u.email;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  _email text,
  _role public.app_role,
  _grant boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_target uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_target FROM auth.users WHERE lower(email) = lower(_email);
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'Nenhum usuário com esse e-mail' USING ERRCODE = 'P0002';
  END IF;

  IF NOT _grant AND _role = 'admin' AND v_target = auth.uid() THEN
    RAISE EXCEPTION 'Você não pode remover seu próprio papel de admin' USING ERRCODE = '42501';
  END IF;

  IF _grant THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (v_target, _role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    DELETE FROM public.user_roles WHERE user_id = v_target AND role = _role;
  END IF;

  INSERT INTO public.audit_log (actor_id, entity_type, entity_id, action, new_value, reason)
  VALUES (
    auth.uid(),
    'user_role',
    v_target,
    (CASE WHEN _grant THEN 'role_grant:' ELSE 'role_revoke:' END) || _role::text,
    jsonb_build_object('role', _role, 'email', _email),
    NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_user_roles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_user_roles() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_user_role(text, public.app_role, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(text, public.app_role, boolean) TO authenticated;
