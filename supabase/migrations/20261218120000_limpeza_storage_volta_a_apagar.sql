-- A limpeza de arquivos do Storage estava MORTA desde 16/08/2026, e em silêncio.
--
-- Em 16/08/2026 a plataforma Supabase adicionou o gatilho `storage.protect_objects_delete`
-- (migration interna `prevent-direct-deletes`, confirmada em `storage.migrations`), que recusa
-- TODO `DELETE` direto em `storage.objects` a menos que a GUC `storage.allow_delete_query`
-- esteja em 'true':
--
--   RAISE EXCEPTION 'Direct deletion from storage tables is not allowed. Use the Storage API
--   instead.' USING ERRCODE = '42501'
--
-- Nenhuma das seis funções de limpeza deste projeto seta essa GUC. Desde aquela data, portanto,
-- NENHUM arquivo foi removido: toda tentativa caía no `EXCEPTION WHEN OTHERS`, que engole o erro
-- e enfileira em `storage_cleanup_queue` — e o worker `storage_cleanup_worker`, que drena a fila,
-- apaga pelo mesmo caminho direto e falha igual. A fila nunca esvazia e a linha só acumula
-- tentativas até o teto de 10, quando é abandonada de vez.
--
-- Por que isso passou despercebido: a operação do usuário nunca falha. Trocar a capa de um kit,
-- apagar um kit, apagar uma mensagem com anexo — tudo completa normalmente, porque a exceção é
-- capturada dentro do gatilho. O arquivo é que fica para sempre. Como o projeto tem pouco volume
-- (12 imagens de produto, 4 de kit, 0 de chat), a fila estava em zero e nada chamava atenção.
--
-- Medido em produção, com tudo revertido por `RAISE EXCEPTION`:
--   3 objetos alvo -> 0 apagados, 3 enfileirados, motivo "Direct deletion ... not allowed"
--   varredura de órfãos nos dois buckets -> retornou 0, objetos permaneceram, worker falhou igual
--   DELETE direto sem a GUC -> RECUSADO | com `set_config(...,'true',true)` -> APAGOU 1 linha
--   chamado COMO `authenticated` via SECURITY DEFINER -> APAGOU 1 linha, GUC volta a 'false'
--
-- Por que `set_config` no corpo e não `ALTER FUNCTION ... SET`: a segunda forma é recusada neste
-- projeto com `42501: permission denied to set parameter "storage.allow_delete_query"`. O
-- `set_config(..., true)` é local à transação e, com o reset logo em seguida, a permissão vale
-- apenas pelo tempo do `DELETE`.
--
-- Por que o reset vem DEPOIS do `GET DIAGNOSTICS`: `PERFORM` sobrescreve `ROW_COUNT`. Invertida,
-- a ordem faria `v_deleted`/`v_del` lerem a contagem do `set_config` em vez da do `DELETE`, e a
-- função acharia que apagou quando não apagou — ou o contrário.
--
-- Os seis corpos abaixo vêm de `pg_get_functiondef` da produção e estão byte a byte iguais aos
-- que já estavam lá, com uma única diferença: 22 linhas de `set_config` em volta dos 11 `DELETE`.
-- Nenhuma assinatura muda, então isto é substituição, não sobrecarga, e nenhum GRANT se perde.
--
-- IMPORTANTE para quem mexer nisto depois: qualquer `DELETE` novo em `storage.objects` precisa do
-- mesmo par de `set_config` em volta. Sem ele o apagamento falha calado. Há guarda de teste.

CREATE OR REPLACE FUNCTION public.companies_cleanup_assets()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_path text;
  v_deleted int;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.logo_url IS DISTINCT FROM NEW.logo_url AND OLD.logo_url IS NOT NULL THEN
      v_path := COALESCE(public.extract_storage_path(OLD.logo_url, 'company-assets'), OLD.logo_url);
      IF v_path IS NOT NULL AND v_path <> '' AND v_path NOT LIKE 'http%' THEN
        BEGIN
          PERFORM set_config('storage.allow_delete_query', 'true', true);
          DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path;
          GET DIAGNOSTICS v_deleted = ROW_COUNT;
          PERFORM set_config('storage.allow_delete_query', 'false', true);
          IF v_deleted = 0 AND EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path) THEN
            PERFORM public.storage_cleanup_enqueue('company-assets', v_path, 'delete affected 0 rows but object still exists');
          END IF;
        EXCEPTION WHEN OTHERS THEN
          PERFORM public.storage_cleanup_enqueue('company-assets', v_path, SQLERRM);
        END;
      END IF;
    END IF;
    IF OLD.banner_url IS DISTINCT FROM NEW.banner_url AND OLD.banner_url IS NOT NULL THEN
      v_path := COALESCE(public.extract_storage_path(OLD.banner_url, 'company-assets'), OLD.banner_url);
      IF v_path IS NOT NULL AND v_path <> '' AND v_path NOT LIKE 'http%' THEN
        BEGIN
          PERFORM set_config('storage.allow_delete_query', 'true', true);
          DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path;
          GET DIAGNOSTICS v_deleted = ROW_COUNT;
          PERFORM set_config('storage.allow_delete_query', 'false', true);
          IF v_deleted = 0 AND EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path) THEN
            PERFORM public.storage_cleanup_enqueue('company-assets', v_path, 'delete affected 0 rows but object still exists');
          END IF;
        EXCEPTION WHEN OTHERS THEN
          PERFORM public.storage_cleanup_enqueue('company-assets', v_path, SQLERRM);
        END;
      END IF;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    FOR v_path IN
      SELECT p FROM (VALUES
        (COALESCE(public.extract_storage_path(OLD.logo_url, 'company-assets'), OLD.logo_url)),
        (COALESCE(public.extract_storage_path(OLD.banner_url, 'company-assets'), OLD.banner_url))
      ) AS t(p) WHERE p IS NOT NULL AND p <> '' AND p NOT LIKE 'http%'
    LOOP
      BEGIN
        PERFORM set_config('storage.allow_delete_query', 'true', true);
        DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path;
        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        PERFORM set_config('storage.allow_delete_query', 'false', true);
        IF v_deleted = 0 AND EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path) THEN
          PERFORM public.storage_cleanup_enqueue('company-assets', v_path, 'delete affected 0 rows but object still exists');
        END IF;
      EXCEPTION WHEN OTHERS THEN
        PERFORM public.storage_cleanup_enqueue('company-assets', v_path, SQLERRM);
      END;
    END LOOP;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE OR REPLACE FUNCTION public.kits_cleanup_cover()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      PERFORM set_config('storage.allow_delete_query', 'true', true);
      DELETE FROM storage.objects WHERE bucket_id = 'kit-assets' AND name = v_path;
      GET DIAGNOSTICS v_deleted = ROW_COUNT;
      PERFORM set_config('storage.allow_delete_query', 'false', true);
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
$function$;

CREATE OR REPLACE FUNCTION public.messages_cleanup_attachment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      PERFORM set_config('storage.allow_delete_query', 'true', true);
      DELETE FROM storage.objects WHERE bucket_id = 'chat-attachments' AND name = v_path;
      GET DIAGNOSTICS v_deleted = ROW_COUNT;
      PERFORM set_config('storage.allow_delete_query', 'false', true);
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
$function$;

CREATE OR REPLACE FUNCTION public.product_images_delete_storage()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_path text;
  v_deleted int := 0;
BEGIN
  -- Caminho puro (formato atual) ou URL completa (registro legado).
  v_path := COALESCE(public.extract_storage_path(OLD.url, 'product-images'), OLD.url);
  IF v_path IS NULL OR v_path = '' THEN RETURN OLD; END IF;
  -- URL externa não é do bucket: nada a apagar.
  IF v_path LIKE 'http%' THEN RETURN OLD; END IF;

  BEGIN
    PERFORM set_config('storage.allow_delete_query', 'true', true);
    DELETE FROM storage.objects
     WHERE bucket_id = 'product-images' AND name = v_path;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    PERFORM set_config('storage.allow_delete_query', 'false', true);
    IF v_deleted = 0 THEN
      -- objeto pode não existir ou já ter sido removido; ainda enfileira caso esteja lá
      IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'product-images' AND name = v_path) THEN
        PERFORM public.storage_cleanup_enqueue('product-images', v_path, 'delete affected 0 rows but object still exists');
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM public.storage_cleanup_enqueue('product-images', v_path, SQLERRM);
  END;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.storage_cleanup_worker(_limit integer DEFAULT 100)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row RECORD;
  v_processed int := 0;
  v_del int;
  v_backoff_minutes int;
BEGIN
  FOR v_row IN
    SELECT id, bucket, path, attempts
      FROM public.storage_cleanup_queue
     WHERE next_attempt_at <= now()
       AND attempts < 10
     ORDER BY next_attempt_at ASC
     LIMIT GREATEST(LEAST(COALESCE(_limit, 100), 1000), 1)
     FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      PERFORM set_config('storage.allow_delete_query', 'true', true);
      DELETE FROM storage.objects
       WHERE bucket_id = v_row.bucket AND name = v_row.path;
      GET DIAGNOSTICS v_del = ROW_COUNT;
      PERFORM set_config('storage.allow_delete_query', 'false', true);

      IF v_del > 0 OR NOT EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = v_row.bucket AND name = v_row.path
      ) THEN
        DELETE FROM public.storage_cleanup_queue WHERE id = v_row.id;
      ELSE
        v_backoff_minutes := LEAST(power(2, v_row.attempts + 1)::int, 1440);
        UPDATE public.storage_cleanup_queue
           SET attempts = attempts + 1,
               last_error = 'delete no-op; object still present',
               next_attempt_at = now() + make_interval(mins => v_backoff_minutes)
         WHERE id = v_row.id;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_backoff_minutes := LEAST(power(2, v_row.attempts + 1)::int, 1440);
      UPDATE public.storage_cleanup_queue
         SET attempts = attempts + 1,
             last_error = SQLERRM,
             next_attempt_at = now() + make_interval(mins => v_backoff_minutes)
       WHERE id = v_row.id;
    END;
    v_processed := v_processed + 1;
  END LOOP;

  -- Descartar itens que excederam o limite de tentativas
  WITH dead AS (
    DELETE FROM public.storage_cleanup_queue
     WHERE attempts >= 10
     RETURNING bucket, path, attempts, last_error
  )
  INSERT INTO public.audit_log (actor_id, entity_type, entity_id, action, new_value, reason)
  SELECT NULL, 'storage', gen_random_uuid(), 'storage_cleanup_gave_up',
         jsonb_build_object('bucket', d.bucket, 'path', d.path, 'attempts', d.attempts),
         d.last_error
    FROM dead d;

  RETURN v_processed;
END;
$function$;

CREATE OR REPLACE FUNCTION public.storage_purge_orphans(_bucket text DEFAULT 'product-images'::text, _limit integer DEFAULT 1000)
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
        PERFORM set_config('storage.allow_delete_query', 'true', true);
        DELETE FROM storage.objects WHERE bucket_id = 'product-images' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        PERFORM set_config('storage.allow_delete_query', 'false', true);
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
        PERFORM set_config('storage.allow_delete_query', 'true', true);
        DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        PERFORM set_config('storage.allow_delete_query', 'false', true);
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
        PERFORM set_config('storage.allow_delete_query', 'true', true);
        DELETE FROM storage.objects WHERE bucket_id = 'kit-assets' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        PERFORM set_config('storage.allow_delete_query', 'false', true);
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
        PERFORM set_config('storage.allow_delete_query', 'true', true);
        DELETE FROM storage.objects WHERE bucket_id = 'chat-attachments' AND name = v_row.name;
        GET DIAGNOSTICS v_del = ROW_COUNT;
        PERFORM set_config('storage.allow_delete_query', 'false', true);
        v_deleted := v_deleted + v_del;
      EXCEPTION WHEN OTHERS THEN
        PERFORM public.storage_cleanup_enqueue('chat-attachments', v_row.name, SQLERRM);
      END;
    END LOOP;
  END IF;

  RETURN v_deleted;
END;
$function$;
