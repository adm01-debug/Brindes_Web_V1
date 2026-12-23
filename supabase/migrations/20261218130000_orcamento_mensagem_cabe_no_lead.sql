-- `submit_quote_cart` validava a mensagem em 2000, mas gravava MAIS que isso.
--
-- A função valida `v_msg` (o texto do comprador) em 10..2000 caracteres, mas o que vai para
-- `leads.message` é `v_full_msg`: a mensagem MAIS um resumo do item montado pela própria função —
-- nome do produto, quantidade, a nota automática de preço de tabela (`notes`) e a observação do
-- comprador (`customer_notes`, que sozinha pode ter 500 caracteres).
--
-- `leads.message` tem três CHECKs conjuntivos herdados (`leads_message_check` 10..2000,
-- `leads_message_len` 5..2000 NOT VALID, `leads_message_length_chk` 10..5000), e o efetivo é
-- 10..2000. Resultado: uma mensagem perto de 2000 passava na validação e o INSERT morria com
-- 23514, derrubando o envio inteiro do orçamento. O frontend traduz 23514 para "Valor não atende
-- às regras de validação." (src/lib/pg-errors.ts), sem dizer qual campo nem o quê — o comprador
-- não tinha como adivinhar que precisava encurtar o texto.
--
-- O defeito é anterior a esta sessão; a migration 20261218040000 mexeu só no limite do e-mail
-- (255 para 254), não neste. Mas o resgate do teto de `customer_notes` (20261218110000) torna o
-- estouro mais provável, porque confirma que até 500 caracteres de observação entram no sufixo.
--
-- Esta correção valida `v_full_msg` logo antes do INSERT e transforma o erro numa instrução
-- acionável, dita em caracteres a cortar e nomeando o item que estourou. Nada é truncado em
-- silêncio: o texto do comprador nunca é descartado sem ele saber. Como a exceção aborta a
-- transação, nenhum lead parcial é criado.
--
-- O corpo abaixo é o da produção, byte a byte, com a única adição do bloco de verificação.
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

    -- `leads.message` tem CHECK de 2000 caracteres, e o que entra ali é `v_full_msg`: a
    -- mensagem do comprador MAIS o resumo do item montado acima (nome do produto, quantidade,
    -- a nota automática de preço de tabela e a observação do comprador, que sozinha pode ter
    -- 500 caracteres). A validação de 2000 lá em cima olha só `v_msg`, então uma mensagem longa
    -- passava na validação e o INSERT morria com 23514, derrubando o orçamento inteiro.
    -- Aqui o erro vira uma instrução acionável, dita em caracteres a cortar, em vez de um
    -- check_violation que o frontend traduz para "Valor não atende às regras de validação."
    IF length(v_full_msg) > 2000 THEN
      RAISE EXCEPTION 'Sua mensagem ficou % caractere(s) acima do limite depois de somar os dados do item "%". Encurte a mensagem em % caractere(s).',
        length(v_full_msg) - 2000, v_product_name, length(v_full_msg) - 2000
        USING ERRCODE = '22023';
    END IF;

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
$function$
