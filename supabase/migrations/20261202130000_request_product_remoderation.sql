-- Permite ao dono reenviar um produto rejeitado para a moderação.
--
-- A UI do painel do vendedor promete isso em dois lugares:
--
--   "Ajuste os itens sinalizados abaixo e salve novamente para reenviar à
--    análise."
--   e um botão "Corrigir e reenviar" no cartão de cada produto rejeitado.
--
-- Mas não havia nada implementado: o dono salvava o produto corrigido e o
-- `moderation_status` continuava 'rejected' para sempre. E não era um descuido
-- simples de UPDATE esquecido — a trigger `products_guard_owner_update`
-- bloqueia, de propósito e corretamente, qualquer alteração de
-- `moderation_status` feita pelo dono (senão ele aprovaria o próprio produto).
--
-- A saída certa é esta função SECURITY DEFINER, com escopo mínimo: ela só faz
-- a transição 'rejected' -> 'pending', e só para produto de quem chama. Não
-- existe caminho daqui para 'approved'.
--
-- A trigger `audit_products_moderation` registra a mudança no audit_log
-- automaticamente, então o admin vê o reenvio na trilha de auditoria.

CREATE OR REPLACE FUNCTION public.request_product_remoderation(_product_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.product_moderation_status;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '28000';
  END IF;

  -- Precisa ser produto de uma empresa do próprio usuário.
  SELECT p.moderation_status
    INTO v_status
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

  UPDATE public.products
     SET moderation_status = 'pending',
         moderation_reason = NULL,
         moderated_at = NULL,
         moderated_by = NULL
   WHERE id = _product_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_product_remoderation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_product_remoderation(uuid) TO authenticated;
