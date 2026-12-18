-- `submit_quote_cart` valida nome/email/mensagem com RAISE EXCEPTION (mensagem
-- amigável em PT-BR) antes do INSERT, mas nunca validava telefone — ao
-- contrário de name/email/message. Um telefone fora do formato de
-- `leads_phone_format_chk` (8–20 caracteres, `^[0-9+\-()\s]+$`) só era barrado
-- pelo CHECK do banco, que `pgErrorMessage` (src/lib/pg-errors.ts) traduz para
-- a mensagem genérica "Valor não atende às regras de validação." — o
-- visitante não sabia qual campo corrigir. O formulário (customerSchema em
-- src/routes/orcamento.index.tsx) agora espelha o mesmo CHECK via
-- `leadPhoneSchema` (src/lib/schemas.ts); esta migration fecha o mesmo buraco
-- no servidor, igual já era feito para os outros campos.
CREATE OR REPLACE FUNCTION public.submit_quote_cart(_customer jsonb, _items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_name text;
  v_email text;
  v_phone text;
  v_msg text;
  v_item jsonb;
  v_product_id uuid;
  v_quantity int;
  v_notes text;
  v_customer_notes text;
  v_company_id uuid;
  v_product_name text;
  v_full_msg text;
  v_lead_id uuid;
  v_lead_ids uuid[] := '{}';
  v_companies uuid[] := '{}';
BEGIN
  v_name  := btrim(coalesce(_customer->>'name', ''));
  v_email := btrim(coalesce(_customer->>'email', ''));
  v_phone := nullif(btrim(coalesce(_customer->>'phone', '')), '');
  v_msg   := btrim(coalesce(_customer->>'message', ''));

  IF length(v_name) < 2 OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'Nome inválido.' USING ERRCODE = '22023';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 255 THEN
    RAISE EXCEPTION 'Email inválido.' USING ERRCODE = '22023';
  END IF;
  IF v_phone IS NOT NULL
     AND (length(v_phone) < 8 OR length(v_phone) > 20 OR v_phone !~ '^[0-9+\-()\s]+$') THEN
    RAISE EXCEPTION 'Telefone inválido (use 8 a 20 caracteres: números, espaços e os sinais + - ( )).'
      USING ERRCODE = '22023';
  END IF;
  IF length(v_msg) < 10 OR length(v_msg) > 2000 THEN
    RAISE EXCEPTION 'Mensagem inválida (10 a 2000 caracteres).' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'Orçamento sem itens.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(_items) > 50 THEN
    RAISE EXCEPTION 'Orçamento com itens demais (máx. 50).' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := nullif(v_item->>'quantity', '')::int;
    v_notes := nullif(btrim(coalesce(v_item->>'notes', '')), '');
    v_customer_notes := nullif(btrim(coalesce(v_item->>'customer_notes', '')), '');

    IF v_quantity IS NOT NULL AND (v_quantity <= 0 OR v_quantity > 1000000) THEN
      RAISE EXCEPTION 'Quantidade inválida no item.' USING ERRCODE = '22023';
    END IF;
    IF v_notes IS NOT NULL AND length(v_notes) > 500 THEN
      RAISE EXCEPTION 'Observação muito longa em um item (máx. 500).' USING ERRCODE = '22023';
    END IF;
    IF v_customer_notes IS NOT NULL AND length(v_customer_notes) > 500 THEN
      RAISE EXCEPTION 'Observação do cliente muito longa (máx. 500).' USING ERRCODE = '22023';
    END IF;

    SELECT p.company_id, p.name
      INTO v_company_id, v_product_name
      FROM public.products p
      JOIN public.companies c ON c.id = p.company_id
     WHERE p.id = v_product_id
       AND p.is_active = true
       AND p.deleted_at IS NULL
       AND p.moderation_status = 'approved'
       AND c.status = 'approved';

    IF v_company_id IS NULL THEN
      RAISE EXCEPTION 'Produto indisponível no orçamento.' USING ERRCODE = '22023';
    END IF;

    v_full_msg := v_msg
      || E'\n\n— Item: ' || v_product_name
      || CASE WHEN v_quantity IS NOT NULL THEN ' (qtd: ' || v_quantity || ')' ELSE '' END
      || CASE WHEN v_notes IS NOT NULL THEN E'\nObs: ' || v_notes ELSE '' END
      || CASE WHEN v_customer_notes IS NOT NULL
              THEN E'\nObs. do cliente: ' || v_customer_notes ELSE '' END;

    INSERT INTO public.leads (company_id, product_id, name, email, phone, quantity, message)
    VALUES (v_company_id, v_product_id, v_name, v_email, v_phone, v_quantity, v_full_msg)
    RETURNING id INTO v_lead_id;

    v_lead_ids := v_lead_ids || v_lead_id;
    IF NOT (v_company_id = ANY(v_companies)) THEN
      v_companies := v_companies || v_company_id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'leads_created', array_length(v_lead_ids, 1),
    'companies_notified', array_length(v_companies, 1),
    'lead_ids', to_jsonb(v_lead_ids)
  );
END;
$function$;
