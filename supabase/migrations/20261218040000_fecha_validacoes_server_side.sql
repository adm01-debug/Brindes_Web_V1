-- Três validações de servidor que não espelhavam o CHECK da coluna que gravam.
-- Mesmo padrão já corrigido para `leads.phone` em 20261218020000: o caminho
-- de escrita valida alguns campos com mensagem amigável e deixa um de fora, que
-- então só é barrado pelo CHECK do banco — e `pgErrorMessage` traduz isso para
-- "Valor não atende às regras de validação.", sem dizer qual campo corrigir.

-- 1. `submit_quote_cart` recusava e-mail acima de 255, mas
--    `leads_email_format_chk` recusa acima de 254. Um endereço de exatamente
--    255 caracteres passava pela função e morria no CHECK.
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
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254 THEN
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

-- 2. `start_conversation` checava só o piso do corpo (`< 1` → 'empty_message')
--    e nunca o teto de `messages_body_check` (4000). O textarea tem
--    maxLength={4000}, mas atributo de HTML não é validação: colar texto maior
--    por script, ou chamar a RPC direto, caía no CHECK.
CREATE OR REPLACE FUNCTION public.start_conversation(
  _company_id UUID,
  _product_id UUID,
  _subject TEXT,
  _body TEXT
) RETURNS UUID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_conv UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF _body IS NULL OR length(btrim(_body)) < 1 THEN RAISE EXCEPTION 'empty_message'; END IF;
  IF length(btrim(_body)) > 4000 THEN
    RAISE EXCEPTION 'Mensagem muito longa (máx. 4000 caracteres).' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.conversations (buyer_id, company_id, product_id, subject)
  VALUES (v_user, _company_id, _product_id, NULLIF(btrim(_subject), ''))
  ON CONFLICT (buyer_id, company_id, product_id)
  DO UPDATE SET last_message_at = now()
  RETURNING id INTO v_conv;

  INSERT INTO public.messages (conversation_id, sender_id, body)
  VALUES (v_conv, v_user, btrim(_body));

  RETURN v_conv;
END;
$$;

-- 3. `handle_new_user` montava `companies.name` a partir do metadata, do
--    `full_name` ou do começo do e-mail e inseria sem conferir o tamanho.
--    `companies_name_len` exige 2 a 150: um `full_name` longo vindo do login
--    social, ou um e-mail como `j@gmail.com` (nome de 1 caractere), fazia o
--    CHECK derrubar o trigger — e, com ele, o CADASTRO INTEIRO do usuário.
--    Bloquear a criação de conta por causa do tamanho de um nome que a pessoa
--    pode corrigir depois no perfil é a troca errada: agora o nome é ajustado
--    ao limite em vez de abortar.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
  company_name TEXT;
  violated_constraint TEXT;
BEGIN
  company_name := COALESCE(
    NEW.raw_user_meta_data->>'company_name',
    NEW.raw_user_meta_data->>'full_name',
    split_part(NEW.email, '@', 1)
  );

  -- Ajuste ao CHECK `companies_name_len` (2 a 150), em vez de abortar o
  -- cadastro: corta o que passa de 150 e completa o que tem menos de 2.
  company_name := btrim(coalesce(company_name, ''));
  IF char_length(company_name) > 150 THEN
    company_name := btrim(left(company_name, 150));
  END IF;
  IF char_length(company_name) < 2 THEN
    company_name := 'Empresa ' || company_name;
  END IF;

  -- lower() ANTES do regexp. Ver comentário no topo.
  base_slug := trim(
    both '-' from regexp_replace(lower(unaccent_safe(company_name)), '[^a-z0-9]+', '-', 'g')
  );
  IF base_slug = '' THEN
    base_slug := 'empresa';
  END IF;

  final_slug := base_slug;

  LOOP
    BEGIN
      INSERT INTO public.companies (owner_id, slug, name, email, status)
      VALUES (NEW.id, final_slug, company_name, NEW.email, 'pending');
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS violated_constraint = CONSTRAINT_NAME;

      -- Só o conflito de slug é recuperável aqui. Conflito de owner_id
      -- (empresa já existente para este usuário) tem de estourar, senão o loop
      -- gira trocando um slug que não é o problema.
      IF violated_constraint IS NOT NULL AND violated_constraint NOT LIKE '%slug%' THEN
        RAISE;
      END IF;

      counter := counter + 1;
      IF counter > 50 THEN
        RAISE;
      END IF;

      final_slug := base_slug || '-' || counter;
    END;
  END LOOP;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'company_owner')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;
