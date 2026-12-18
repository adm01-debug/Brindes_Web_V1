-- ============================================================
-- Fecha duas pontas soltas do chat (trabalho parcial de 23/07/2026)
-- ============================================================
--
-- CONTEXTO
-- A migration 20260723134228 construiu TODA a infraestrutura de
-- anexos no chat: colunas `attachment_*`, bucket `chat-attachments`,
-- policies de storage, e a constraint `messages_body_or_attachment_chk`
-- que declara a regra de negócio pretendida:
--
--     (body IS NOT NULL AND length(btrim(body)) > 0)
--     OR attachment_url IS NOT NULL
--
-- Ou seja: "mensagem só com anexo, sem texto, é válida".
--
-- Só que a tabela foi criada em 20260723131644 como:
--
--     body TEXT NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000)
--
-- e esse par nunca foi afrouxado. Resultado: o ramo `body IS NULL`
-- da constraint de intenção é INALCANÇÁVEL. Com `body = NULL` o
-- INSERT morre no NOT NULL; com `body = ''` morre no CHECK inline.
-- Não existe valor que represente "sem texto".
--
-- A UI (painel.mensagens.$id.tsx) libera o envio só-com-anexo
-- (`if (trimmed.length === 0 && !pendingFile) return;`) e sobe o
-- arquivo para o storage ANTES do INSERT. Então cada tentativa de
-- enviar só um anexo falhava e ainda deixava um arquivo órfão no
-- bucket. Funcionalidade inteira construída e morta.
--
-- Verificado em produção antes desta correção:
--   information_schema.columns.is_nullable (messages.body) = 'NO'
--   (length(btrim('')) between 1 and 4000)                 = false
--
-- CORREÇÃO
-- Tornar `messages_body_or_attachment_chk` a ÚNICA regra sobre a
-- presença de corpo. O CHECK de tamanho continua existindo, mas
-- passa a tolerar NULL (que é o que "sem texto" significa aqui).
-- ------------------------------------------------------------

ALTER TABLE public.messages
  ALTER COLUMN body DROP NOT NULL;

ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS messages_body_check;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_body_check
  CHECK (body IS NULL OR length(btrim(body)) BETWEEN 1 AND 4000);

COMMENT ON COLUMN public.messages.body IS
  'Texto da mensagem. NULL = mensagem só com anexo. A obrigatoriedade real (texto OU anexo) é de messages_body_or_attachment_chk — NÃO reintroduzir NOT NULL aqui.';

-- ------------------------------------------------------------
-- on_message_insert: dois ajustes decorrentes.
--
-- 1. PREVIEW COM body NULL
--    `left(NEW.body, 140)` devolve NULL quando body é NULL, o que
--    deixaria a lista de conversas sem prévia nenhuma (a tela só
--    renderiza `last_message_preview` quando é truthy) e a
--    notificação com corpo vazio. Passa a cair para o nome do
--    arquivo e, em último caso, para 'Anexo'.
--
-- 2. MUTE IGNORADO (segunda ponta solta)
--    `conversations.buyer_muted/seller_muted` + `*_muted_until`
--    são graváveis pela tela de mensagens (botões silenciar /
--    reativar, com expiração) e lidos para exibir o ícone, mas o
--    gatilho NUNCA os consultava: silenciar não silenciava nada,
--    a notificação era criada do mesmo jeito. Agora o destinatário
--    silenciado não recebe o registro em `notifications`.
--    Semântica idêntica à da UI: silenciado = flag ligada E
--    (sem prazo OU prazo ainda no futuro).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.on_message_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_buyer UUID;
  v_owner UUID;
  v_recipient UUID;
  v_company_name TEXT;
  v_preview TEXT;
  v_buyer_muted BOOLEAN;
  v_buyer_muted_until TIMESTAMPTZ;
  v_seller_muted BOOLEAN;
  v_seller_muted_until TIMESTAMPTZ;
  v_silenciado BOOLEAN;
BEGIN
  -- Nunca NULL: texto, senão nome do anexo, senão rótulo genérico.
  v_preview := left(
    COALESCE(
      NULLIF(btrim(NEW.body), ''),
      NULLIF(btrim(NEW.attachment_name), ''),
      'Anexo'
    ),
    140
  );

  UPDATE public.conversations
     SET last_message_at = NEW.created_at,
         last_message_preview = v_preview
   WHERE id = NEW.conversation_id;

  SELECT cv.buyer_id, c.owner_id, c.name,
         cv.buyer_muted, cv.buyer_muted_until,
         cv.seller_muted, cv.seller_muted_until
    INTO v_buyer, v_owner, v_company_name,
         v_buyer_muted, v_buyer_muted_until,
         v_seller_muted, v_seller_muted_until
    FROM public.conversations cv
    JOIN public.companies c ON c.id = cv.company_id
   WHERE cv.id = NEW.conversation_id;

  v_recipient := CASE WHEN NEW.sender_id = v_buyer THEN v_owner ELSE v_buyer END;

  IF v_recipient = v_buyer THEN
    v_silenciado := COALESCE(v_buyer_muted, false)
      AND (v_buyer_muted_until IS NULL OR v_buyer_muted_until > now());
  ELSE
    v_silenciado := COALESCE(v_seller_muted, false)
      AND (v_seller_muted_until IS NULL OR v_seller_muted_until > now());
  END IF;

  IF v_recipient IS NOT NULL
     AND v_recipient <> NEW.sender_id
     AND NOT v_silenciado THEN
    -- Nunca deixar a notificação derrubar o envio da mensagem.
    BEGIN
      INSERT INTO public.notifications (user_id, kind, title, body, url, metadata)
      VALUES (
        v_recipient,
        'message',
        'Nova mensagem',
        v_preview,
        '/painel/mensagens/' || NEW.conversation_id::text,
        jsonb_build_object(
          'conversation_id', NEW.conversation_id,
          'company', v_company_name
        )
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  RETURN NEW;
END;
$function$;
