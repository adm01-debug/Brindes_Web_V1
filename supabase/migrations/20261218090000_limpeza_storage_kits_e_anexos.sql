-- Fecha a limpeza de storage que ficou pela metade: `kit-assets` e
-- `chat-attachments` nunca tiveram nem gatilho de remoção nem varredura de
-- órfãos.
--
-- O padrão existe e funciona desde `20261208120000_storage_limpeza_caminho_cru`:
-- um gatilho que apaga o objeto quando a linha que o referencia muda ou some,
-- `storage_cleanup_enqueue` para o que falhar, o worker de 5 em 5 minutos
-- drenando a fila, e `storage_purge_orphans` varrendo semanalmente o que
-- escapou. Só que o padrão foi aplicado a 2 dos 4 buckets. Os outros dois
-- acumulam arquivo para sempre:
--
--   * `kit-assets` — `kits` tem policy "Admins manage kits" com `cmd = ALL`, ou
--     seja o admin apaga kit de verdade, e trocar a capa é edição comum. Nos
--     dois casos o PNG antigo ficava no bucket. Já há 4 objetos lá.
--   * `chat-attachments` — `messages` não tem policy de DELETE, mas
--     `messages_conversation_id_fkey` e `messages_sender_id_fkey` são
--     `ON DELETE CASCADE`: apagar a conversa ou a conta do usuário apaga as
--     mensagens, e gatilho de linha dispara em cascata. Além disso o upload
--     acontece ANTES do INSERT (é por isso que a mensagem só-com-anexo, antes de
--     `20261218050000`, orfanava um arquivo a cada tentativa), então o bucket
--     guarda o rastro de toda tentativa que falhou.
--
-- `storage_purge_orphans` recusava explicitamente esses dois buckets
-- (`RAISE EXCEPTION 'Bucket não suportado'`). As duas vertentes existentes
-- ficam intactas, byte a byte: só entram dois ramos novos e a lista do guard
-- muda. Mesma assinatura `(text, integer)`, então é substituição e não
-- sobrecarga — a lição que custou 17 dias de snapshot em `metrics_daily`.

-- ---------------------------------------------------------------------------
-- 1. Gatilho de kits: troca de capa e exclusão
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.kits_cleanup_cover()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_path text;
  v_deleted int;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.cover_url IS NOT DISTINCT FROM NEW.cover_url OR OLD.cover_url IS NULL THEN
      RETURN NEW;
    END IF;
  END IF;

  v_path := COALESCE(public.extract_storage_path(OLD.cover_url, 'kit-assets'), OLD.cover_url);

  -- `NOT LIKE 'http%'`: capa apontando para URL externa não é objeto nosso.
  IF v_path IS NOT NULL AND v_path <> '' AND v_path NOT LIKE 'http%' THEN
    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'kit-assets' AND name = v_path;
      GET DIAGNOSTICS v_deleted = ROW_COUNT;
      IF v_deleted = 0 AND EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = 'kit-assets' AND name = v_path
      ) THEN
        PERFORM public.storage_cleanup_enqueue(
          'kit-assets', v_path, 'delete affected 0 rows but object still exists'
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      PERFORM public.storage_cleanup_enqueue('kit-assets', v_path, SQLERRM);
    END;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.kits_cleanup_cover() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'kits'
       AND t.tgname = 'trg_kits_cleanup_cover' AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_kits_cleanup_cover
      AFTER UPDATE OF cover_url OR DELETE ON public.kits
      FOR EACH ROW EXECUTE FUNCTION public.kits_cleanup_cover();
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Gatilho de mensagens: exclusão (inclusive em cascata)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.messages_cleanup_attachment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_path text;
  v_deleted int;
BEGIN
  v_path := COALESCE(
    public.extract_storage_path(OLD.attachment_url, 'chat-attachments'),
    OLD.attachment_url
  );

  IF v_path IS NOT NULL AND v_path <> '' AND v_path NOT LIKE 'http%' THEN
    BEGIN
      DELETE FROM storage.objects WHERE bucket_id = 'chat-attachments' AND name = v_path;
      GET DIAGNOSTICS v_deleted = ROW_COUNT;
      IF v_deleted = 0 AND EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = 'chat-attachments' AND name = v_path
      ) THEN
        PERFORM public.storage_cleanup_enqueue(
          'chat-attachments', v_path, 'delete affected 0 rows but object still exists'
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      PERFORM public.storage_cleanup_enqueue('chat-attachments', v_path, SQLERRM);
    END;
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.messages_cleanup_attachment() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'messages'
       AND t.tgname = 'trg_messages_cleanup_attachment' AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_messages_cleanup_attachment
      AFTER DELETE ON public.messages
      FOR EACH ROW EXECUTE FUNCTION public.messages_cleanup_attachment();
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Varredura de órfãos para os dois buckets que faltavam
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.storage_purge_orphans(
  _bucket text DEFAULT 'product-images'::text,
  _limit integer DEFAULT 1000
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted int := 0;
  v_row RECORD;
  v_del int;
BEGIN
  IF _bucket NOT IN ('product-images', 'company-assets', 'kit-assets', 'chat-attachments') THEN
    RAISE EXCEPTION 'Bucket não suportado: %', _bucket USING ERRCODE = '22023';
  END IF;

  IF _bucket = 'product-images' THEN
    FOR v_row IN
      SELECT o.name
        FROM storage.objects o
       WHERE o.bucket_id = 'product-images'
         AND COALESCE(o.updated_at, o.created_at) < now() - interval '1 day'
         AND NOT EXISTS (
           SELECT 1 FROM public.product_images pi
            WHERE COALESCE(public.extract_storage_path(pi.url, 'product-images'), pi.url) = o.name
         )
       LIMIT _limit
    LOOP
      BEGIN
        DELETE FROM storage.objects WHERE bucket_id = 'product-images' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        v_deleted := v_deleted + v_del;
      EXCEPTION WHEN OTHERS THEN
        PERFORM public.storage_cleanup_enqueue('product-images', v_row.name, SQLERRM);
      END;
    END LOOP;
  ELSIF _bucket = 'company-assets' THEN
    FOR v_row IN
      SELECT o.name
        FROM storage.objects o
       WHERE o.bucket_id = 'company-assets'
         AND COALESCE(o.updated_at, o.created_at) < now() - interval '1 day'
         AND NOT EXISTS (
           SELECT 1 FROM public.companies co
            WHERE COALESCE(public.extract_storage_path(co.logo_url, 'company-assets'), co.logo_url) = o.name
               OR COALESCE(public.extract_storage_path(co.banner_url, 'company-assets'), co.banner_url) = o.name
         )
       LIMIT _limit
    LOOP
      BEGIN
        DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        v_deleted := v_deleted + v_del;
      EXCEPTION WHEN OTHERS THEN
        PERFORM public.storage_cleanup_enqueue('company-assets', v_row.name, SQLERRM);
      END;
    END LOOP;
  ELSIF _bucket = 'kit-assets' THEN
    FOR v_row IN
      SELECT o.name
        FROM storage.objects o
       WHERE o.bucket_id = 'kit-assets'
         AND COALESCE(o.updated_at, o.created_at) < now() - interval '1 day'
         AND NOT EXISTS (
           SELECT 1 FROM public.kits k
            WHERE COALESCE(public.extract_storage_path(k.cover_url, 'kit-assets'), k.cover_url) = o.name
         )
       LIMIT _limit
    LOOP
      BEGIN
        DELETE FROM storage.objects WHERE bucket_id = 'kit-assets' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        v_deleted := v_deleted + v_del;
      EXCEPTION WHEN OTHERS THEN
        PERFORM public.storage_cleanup_enqueue('kit-assets', v_row.name, SQLERRM);
      END;
    END LOOP;
  ELSE
    -- `chat-attachments`: o arquivo sobe antes do INSERT da mensagem, então o
    -- corte de 1 dia é o que separa "ainda vai ser referenciado" de "a
    -- tentativa falhou e ninguém mais vai apontar para isto".
    FOR v_row IN
      SELECT o.name
        FROM storage.objects o
       WHERE o.bucket_id = 'chat-attachments'
         AND COALESCE(o.updated_at, o.created_at) < now() - interval '1 day'
         AND NOT EXISTS (
           SELECT 1 FROM public.messages m
            WHERE COALESCE(
                    public.extract_storage_path(m.attachment_url, 'chat-attachments'),
                    m.attachment_url
                  ) = o.name
         )
       LIMIT _limit
    LOOP
      BEGIN
        DELETE FROM storage.objects WHERE bucket_id = 'chat-attachments' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        v_deleted := v_deleted + v_del;
      EXCEPTION WHEN OTHERS THEN
        PERFORM public.storage_cleanup_enqueue('chat-attachments', v_row.name, SQLERRM);
      END;
    END LOOP;
  END IF;

  RETURN v_deleted;
END;
$function$;

COMMENT ON FUNCTION public.storage_purge_orphans(text, integer) IS
  'Varre órfãos de um dos quatro buckets. Ao acrescentar bucket, acrescente o ramo E o agendamento em cron.job — senão a função aceita o nome e ninguém a chama. NÃO criar sobrecarga: substitua sempre a assinatura (text, integer).';

-- ---------------------------------------------------------------------------
-- 4. Agendamento — sem ramo no cron a função é só uma promessa
-- ---------------------------------------------------------------------------

-- Domingo de madrugada, no mesmo bloco das varreduras já existentes
-- (04:35 product-images, 04:50 company-assets), em minutos livres.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'storage-purge-kit-assets') THEN
    PERFORM cron.schedule(
      'storage-purge-kit-assets',
      '5 5 * * 0',
      $cron$ SELECT public.storage_purge_orphans('kit-assets', 1000); $cron$
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'storage-purge-chat-attachments') THEN
    PERFORM cron.schedule(
      'storage-purge-chat-attachments',
      '20 5 * * 0',
      $cron$ SELECT public.storage_purge_orphans('chat-attachments', 1000); $cron$
    );
  END IF;
END $$;
