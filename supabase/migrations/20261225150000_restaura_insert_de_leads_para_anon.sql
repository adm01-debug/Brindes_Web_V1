-- Formulário de lead, pedido de amostra e orçamento devolviam 401 em produção.
--
-- `src/components/lead-form.tsx:84` e `src/components/sample-request-form.tsx:62` fazem
-- `supabase.from("leads").insert(...)` direto como `anon`, e a RPC `submit_quote_cart`
-- (chamada por `src/routes/orcamento.index.tsx:116`) faz `INSERT INTO public.leads` de dentro de
-- uma função que NÃO é SECURITY DEFINER — ou seja, o INSERT interno também roda como `anon`.
-- Nos três caminhos o PostgREST devolvia `401 permission denied for table leads` com o hint
-- `GRANT INSERT ... TO anon`: a policy de INSERT existe ("Qualquer um envia lead para produto
-- visível", 20260722150444), mas o privilégio de tabela sumiu do banco.
--
-- A causa está versionada: `20261210150000_revoga_write_anon.sql` revoga
-- `INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER` de `anon` em TODA tabela de `public`
-- num laço sobre `pg_class` — inclusive em `leads`, que é a única tabela que o site anônimo
-- escreve direto (as demais passam por função SECURITY DEFINER). O cabeçalho daquela migration
-- afirmava o contrário ("leads passa por função SECURITY DEFINER"), mas o `INSERT` de
-- `lead-form.tsx:84` e `sample-request-form.tsx:62` é direto na tabela.
--
-- Restaura o `GRANT INSERT` na tabela — e não por coluna: o PostgREST confere o privilégio no
-- nível da tabela e devolve 42501 para grant por coluna. O INSERT anônimo continua limitado
-- pela policy de INSERT (produto visível de empresa aprovada), pelo trigger `leads_sanitize` e
-- pelos CHECKs; escrita em qualquer outra tabela segue revogada, e o SELECT anônimo segue
-- revogado.
--
-- `submit_quote_cart` também é recriada como SECURITY DEFINER pelo mesmo motivo: ela roda como
-- o dono e assim o INSERT interno não depende mais de privilégio concedido a `anon`. O corpo é
-- o de 20261218130000, byte a byte — só o cabeçalho da função muda.

ALTER FUNCTION public.submit_quote_cart(jsonb, jsonb) SECURITY DEFINER;

-- Precisa ser `GRANT INSERT` na TABELA: o PostgREST confere o privilégio no nível da
-- tabela e responde 42501 para um grant por coluna, mesmo que a coluna esteja coberta.
GRANT INSERT ON public.leads TO anon;

CREATE OR REPLACE FUNCTION public.submit_quote_cart(_customer jsonb, _items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.submit_quote_cart(jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_quote_cart(jsonb, jsonb) TO anon, authenticated;
