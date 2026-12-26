-- Pedido de orçamento pelo carrinho não chega ao vendedor: `submit_quote_cart` está
-- rodando como SECURITY INVOKER em produção, então o `INSERT INTO public.leads ...
-- RETURNING id` interno executa com o privilégio do visitante (`anon`). O INSERT ele tem;
-- o que falha é o `RETURNING id`, que exige leitura (SELECT) em `leads`, e o visitante
-- não a tem, de propósito. O envio morre com 42501 antes de gravar.
--
-- A causa é de ordem, dentro de `20261225150000_restaura_insert_de_leads_para_anon.sql`:
-- o `ALTER FUNCTION ... SECURITY DEFINER` (linha 28) vem ANTES do `CREATE OR REPLACE`
-- (linha 34), e `CREATE OR REPLACE FUNCTION` RESETA o atributo para o padrão
-- (`SECURITY INVOKER`) quando a cláusula não vem no próprio comando. A migration consta
-- aplicada, mas o ajuste foi desfeito pela recriação logo abaixo. Medido no banco em
-- 26/12: `pg_proc.prosecdef = false` para `public.submit_quote_cart(jsonb, jsonb)`.
--
-- Correção: RECRIAR a função com o atributo declarado no `CREATE` — não com `ALTER`
-- depois. A ordem passa a não importar. O corpo é o de 20261225150000 (a versão mais
-- nova: telefone validado, e-mail até 254, `customer_notes` por item e o aviso de
-- tamanho do `leads.message`), byte a byte — só o cabeçalho da função muda.
--
-- Por que SECURITY DEFINER aqui: o INSERT em `leads` é legítimo (policy "Qualquer um
-- envia lead para produto visível", 20260722150444, aceita anon), mas devolver o `id`
-- pede leitura da tabela, e a leitura de `leads` segue fechada ao visitante. Com a função
-- rodando como o dono, o `id` volta sem conceder SELECT a `anon`, e o caminho público
-- também não depende de `GRANT INSERT ... TO anon` sobreviver a toda migration de
-- hardening (20261210150000_revoga_write_anon.sql revogou).
--
-- Superfície de segurança:
--   * `search_path` fixo em `public` — evita sequestro de nome por schema do visitante.
--   * O conteúdo é validado dentro da função (nome, e-mail, telefone, mensagem, itens,
--     quantidade, observações, produto ativo/aprovado de empresa aprovada) e só o que
--     passou é gravado. Os valores entram por parâmetro (`_customer`, `_items`), nunca
--     por texto dinâmico — não há SQL injection no corpo.
--   * O limite de envios não é recriado nem afrouxado: o trigger `leads_rate_limit`
--     (20260716194104) roda no INSERT de `leads` e continua valendo, inclusive agora
--     que a escrita vem de dentro da função.
--   * EXECUTE: `PUBLIC` continua sem; `anon` e `authenticated` (os papéis do site) têm.
--     `service_role` mantém o que já tinha pelos privilégios padrão do schema.
--
-- A RPC só CRIA lead (`INSERT`); não lê, não atualiza e não apaga nada.

CREATE OR REPLACE FUNCTION public.submit_quote_cart(_customer jsonb, _items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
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

-- O atributo tem de estar no `CREATE`, não num `ALTER` depois: a recriação acima
-- sozinha já garante o SECURITY DEFINER. Esta checagem falha a migration em vez de
-- deixar o defeito passar em silêncio outra vez.
DO $$
DECLARE
  v_definer boolean;
  v_config  text[];
BEGIN
  SELECT p.prosecdef, p.proconfig
    INTO v_definer, v_config
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'submit_quote_cart'
     AND p.pronargs = 2;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'submit_quote_cart(jsonb, jsonb) não existe após a migration.';
  END IF;
  IF NOT v_definer THEN
    RAISE EXCEPTION 'submit_quote_cart recriada SEM SECURITY DEFINER — o orçamento anônimo falharia.';
  END IF;
  IF v_config IS NULL OR NOT (v_config @> ARRAY['search_path=public']) THEN
    RAISE EXCEPTION 'submit_quote_cart recriada sem search_path fixo em public (proconfig=%).', v_config;
  END IF;
END;
$$;
