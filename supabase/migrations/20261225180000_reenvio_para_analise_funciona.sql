-- Faz o reenvio para análise funcionar (NEG-04).
--
-- As RPCs `request_product_remoderation` e `request_company_remoderation`
-- devolvem o item rejeitado para a fila (`rejected -> pending`), mas quem executa
-- o UPDATE dentro delas continua sendo o dono, e as guardas
-- `products_guard_owner_update` / `companies_guard_owner_update` recusam
-- qualquer mudança de moderation_status/status feita por não-admin. Resultado:
-- "Alteração de moderation_status não permitida" na tela do produto e
-- "Alteração de status não permitida" no perfil — quem foi rejeitado corrige,
-- salva e continua rejeitado para sempre, apesar da promessa na tela.
--
-- A marca é local da transação (`true` no terceiro argumento = escopo de
-- transação): só vale dentro da RPC, que já provou o dono e o estado de origem.
-- Fora dela, setar a marca não serve para nada porque a guarda também confere a
-- transição exata (rejected -> pending) e a permanência da empresa.

CREATE OR REPLACE FUNCTION public.request_product_remoderation(_product_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.moderation_status;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  SELECT p.moderation_status INTO v_status
    FROM public.products p
    JOIN public.companies c ON c.id = p.company_id
   WHERE p.id = _product_id
     AND c.owner_id = auth.uid()
     AND p.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produto não encontrado' USING ERRCODE = 'P0002';
  END IF;

  -- Só reenvio. Produto aprovado não volta para a fila por esta porta, e
  -- produto já pendente não precisa (chamar de novo é inofensivo).
  IF v_status = 'pending' THEN
    RETURN;
  END IF;

  IF v_status <> 'rejected' THEN
    RAISE EXCEPTION 'Só produto rejeitado pode ser reenviado para análise'
      USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.remoderacao', 'on', true);

  UPDATE public.products
     SET moderation_status = 'pending',
         moderation_reason = NULL,
         moderated_at = NULL,
         moderated_by = NULL
   WHERE id = _product_id;

  PERFORM set_config('app.remoderacao', '', true);
END;
$$;

REVOKE ALL ON FUNCTION public.request_product_remoderation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_product_remoderation(uuid) TO authenticated;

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
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  SELECT c.id, c.status INTO v_id, v_status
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

  PERFORM set_config('app.remoderacao', 'on', true);

  UPDATE public.companies
     SET status = 'pending',
         rejection_reason = NULL
   WHERE id = v_id;

  PERFORM set_config('app.remoderacao', '', true);
END;
$$;

REVOKE ALL ON FUNCTION public.request_company_remoderation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_company_remoderation() TO authenticated;

-- Guarda de produto: aceita a transição exata e só com a marca da RPC.
CREATE OR REPLACE FUNCTION public.products_guard_owner_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.moderation_status IS DISTINCT FROM OLD.moderation_status THEN
    IF OLD.moderation_status = 'rejected'
       AND NEW.moderation_status = 'pending'
       AND NEW.company_id = OLD.company_id
       AND current_setting('app.remoderacao', true) = 'on' THEN
      -- Reenvio para análise: o resto da linha segue as checagens abaixo.
      NULL;
    ELSE
      RAISE EXCEPTION 'Alteração de moderation_status não permitida';
    END IF;
  END IF;
  IF NEW.moderation_reason IS DISTINCT FROM OLD.moderation_reason
     AND current_setting('app.remoderacao', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Alteração de moderation_reason não permitida';
  END IF;
  IF NEW.moderated_by IS DISTINCT FROM OLD.moderated_by
     AND current_setting('app.remoderacao', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Alteração de moderated_by não permitida';
  END IF;
  IF NEW.moderated_at IS DISTINCT FROM OLD.moderated_at
     AND current_setting('app.remoderacao', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Alteração de moderated_at não permitida';
  END IF;
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'Alteração de company_id não permitida';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.products_guard_owner_update() FROM PUBLIC, anon, authenticated;

-- Guarda de empresa: mesma regra, só `status` e `rejection_reason`.
CREATE OR REPLACE FUNCTION public.companies_guard_owner_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'rejected'
       AND NEW.status = 'pending'
       AND current_setting('app.remoderacao', true) = 'on' THEN
      NULL;
    ELSE
      RAISE EXCEPTION 'Alteração de status não permitida';
    END IF;
  END IF;
  IF NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
     AND current_setting('app.remoderacao', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Alteração de rejection_reason não permitida';
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'Alteração de owner_id não permitida';
  END IF;
  IF NEW.slug IS DISTINCT FROM OLD.slug THEN
    RAISE EXCEPTION 'Alteração de slug não permitida';
  END IF;
  IF NEW.plan IS DISTINCT FROM OLD.plan THEN
    RAISE EXCEPTION 'Alteração de plano não permitida';
  END IF;
  IF NEW.featured_until IS DISTINCT FROM OLD.featured_until THEN
    RAISE EXCEPTION 'Alteração de featured_until não permitida';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.companies_guard_owner_update() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.request_product_remoderation(uuid) IS
  'Dono reenvia produto rejeitado para a fila; usa a marca de transação app.remoderacao para passar pela guarda.';
COMMENT ON FUNCTION public.request_company_remoderation() IS
  'Dono reenvia empresa rejeitada para a fila; usa a marca de transação app.remoderacao para passar pela guarda.';