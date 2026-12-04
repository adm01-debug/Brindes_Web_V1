-- Permite ao dono reenviar a empresa rejeitada para análise.
--
-- O painel do vendedor mostra, quando a empresa é rejeitada, um banner com o
-- motivo e o botão "Ajustar perfil e reenviar" apontando para /painel/perfil.
-- Mas salvar o perfil não mudava `status` — e nem poderia: a trigger
-- `companies_guard_owner_update` bloqueia, de propósito, alteração de `status`
-- pelo dono (senão ele aprovaria a própria empresa). Então a empresa ficava
-- rejeitada para sempre, e o caminho que a UI oferecia não levava a nada.
--
-- Mesma solução adotada para produto (`request_product_remoderation`): função
-- SECURITY DEFINER de escopo mínimo, que só faz 'rejected' -> 'pending', só
-- para a empresa de quem chama, sem caminho para 'approved'. Empresa SUSPENSA
-- não entra: suspensão é decisão administrativa e sair dela é ato do admin.
--
-- A trigger `audit_companies_status` registra a transição no audit_log, então o
-- admin vê o reenvio na trilha de auditoria.

CREATE OR REPLACE FUNCTION public.request_company_remoderation()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_status public.company_status;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '28000';
  END IF;

  SELECT c.id, c.status
    INTO v_id, v_status
    FROM public.companies c
   WHERE c.owner_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Empresa não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF v_status = 'pending' THEN
    RETURN;
  END IF;

  IF v_status <> 'rejected' THEN
    RAISE EXCEPTION 'Só empresa rejeitada pode ser reenviada para análise'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.companies
     SET status = 'pending',
         rejection_reason = NULL
   WHERE id = v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_company_remoderation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_company_remoderation() TO authenticated;
