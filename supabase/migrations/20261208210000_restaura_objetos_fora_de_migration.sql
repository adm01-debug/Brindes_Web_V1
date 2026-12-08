-- Objetos que existem no banco de produção e NÃO estavam em nenhuma migration.
-- Criados fora do fluxo (SQL editor / MCP), então sumiriam num banco novo e
-- outros agentes não viam. Nada aqui é destrutivo: CREATE ... IF NOT EXISTS.

-- 1. Freio de volume por minuto em security_events (CSP) e web_vitals_events.
--    Os triggers já estão em produção; este arquivo é a origem que faltava.
CREATE OR REPLACE FUNCTION public.csp_report_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_count integer;
BEGIN
  IF NEW.event_type NOT LIKE 'csp_violation:%' THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.security_events
  WHERE event_type LIKE 'csp_violation:%'
    AND created_at > date_trunc('minute', now());

  IF v_count >= 300 THEN
    -- Descarta em silêncio em vez de lançar: o browser não faz nada com o erro
    -- e o endpoint responde 204 de qualquer forma. Lançar só encheria o log.
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS csp_report_rate_limit_trg ON public.security_events;
CREATE TRIGGER csp_report_rate_limit_trg
  BEFORE INSERT ON public.security_events
  FOR EACH ROW EXECUTE FUNCTION public.csp_report_rate_limit();

CREATE OR REPLACE FUNCTION public.web_vitals_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.web_vitals_events
  WHERE created_at > date_trunc('minute', now());

  IF v_count >= 2000 THEN
    -- Registra uma vez por minuto para o incidente ser visível, sem virar
    -- outra fonte de flood.
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM public.security_events
        WHERE event_type = 'web_vitals_rate_limit'
          AND created_at > date_trunc('minute', now())
      ) THEN
        INSERT INTO public.security_events (event_type, subject, metadata)
        VALUES ('web_vitals_rate_limit', 'global',
                jsonb_build_object('eventos_no_minuto', v_count));
      END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    RAISE EXCEPTION 'Limite de eventos de Web Vitals por minuto atingido.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS web_vitals_rate_limit_trg ON public.web_vitals_events;
CREATE TRIGGER web_vitals_rate_limit_trg
  BEFORE INSERT ON public.web_vitals_events
  FOR EACH ROW EXECUTE FUNCTION public.web_vitals_rate_limit();

-- 2. Policy que torna real o fallback do `/api/public/hooks/csp-report`:
--    sem ela, relatório de CSP enviado no caminho publishable era descartado.
DROP POLICY IF EXISTS "security_events_insert_csp_anon" ON public.security_events;
CREATE POLICY "security_events_insert_csp_anon"
  ON public.security_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (event_type LIKE 'csp_violation:%');

-- 3. Índice de similaridade (HNSW) sem o qual `match_products` viraria
--    varredura completa na busca semântica.
CREATE INDEX IF NOT EXISTS product_embeddings_embedding_idx
  ON public.product_embeddings USING hnsw (embedding vector_cosine_ops);

-- 4. `quote_cart_items.customer_notes` existia no banco (criada fora de migration)
--    e `submit_quote_cart` já a lê, mas nenhuma migration a criava: banco novo
--    perderia a coluna e o orçamento do carrinho quebraria. `IF NOT EXISTS`
--    porque em produção ela já está lá.
ALTER TABLE public.quote_cart_items
  ADD COLUMN IF NOT EXISTS customer_notes text;

-- 5. Policy que sobrou de um caminho anterior em `messages`: mesma permissão de
--    "participants read messages", porém mais larga e sem o helper.
DROP POLICY IF EXISTS "Users can view messages in their conversations" ON public.messages;
CREATE POLICY "Users can view messages in their conversations"
  ON public.messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.conversations c
      LEFT JOIN public.companies comp ON comp.id = c.company_id
      WHERE c.id = messages.conversation_id
        AND (c.buyer_id = auth.uid() OR comp.owner_id = auth.uid())
    )
  );

-- 6. `submit_quote_cart` em produção aceita `customer_notes` por item e anexa
--    "Obs. do cliente" na mensagem do lead. A versão da migration original não
--    tinha esse campo, então a coluna existiria sem quem a lesse.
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
$function$
