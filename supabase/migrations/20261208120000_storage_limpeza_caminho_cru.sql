-- Limpeza de Storage: a varredura de órfãos existia, mas apagaria TUDO.
--
-- `storage_purge_orphans()` foi criada completa (buckets whitelistados,
-- SECURITY DEFINER, SET search_path, enfileira falha em storage_cleanup_queue)
-- e nunca foi agendada. O motivo aparece ao ler o predicado:
--
--   NOT EXISTS (SELECT 1 FROM product_images pi
--                WHERE extract_storage_path(pi.url, 'product-images') = o.name)
--
-- e este app NÃO grava URL com o marcador do bucket. `product-form.tsx` grava
-- `url: img.path` (`<company_id>/<uuid>.jpg`) e `painel.perfil.tsx` grava
-- `logo_url: path` / `banner_url: path`. Sem `/<bucket>/` na string,
-- `extract_storage_path` devolve NULL, o NOT EXISTS fica sempre verdadeiro e a
-- função consideraria ÓRFÃ toda foto de produto e todo logo/banner da base.
-- Agendar como estava = apagar o catálogo inteiro no primeiro domingo.
--
-- Mesma suposição, mesmo efeito em outras duas funções — essas já em produção e
-- ligadas a triggers, só que inertes:
--   * product_images_delete_storage: `IF v_path IS NULL THEN RETURN OLD` → ao
--     excluir a foto o arquivo NUNCA era removido do bucket. É justamente essa
--     a origem dos órfãos que a varredura deveria limpar.
--   * companies_cleanup_assets: mesmo guard `v_path IS NOT NULL` → trocar logo,
--     banner ou excluir a empresa deixava o arquivo antigo no bucket para sempre.
--
-- `storage_object_is_public()` (migration 20261202150000) já resolveu isso com
-- `COALESCE(extract_storage_path(...), ...)` e documentou o comentário
-- "o app grava o caminho puro". Esta migration aplica o mesmo idioma nas três
-- restantes, para o subsistema de limpeza deixar de ser decorativo.

-- 1) Trigger de exclusão de foto de produto: apagar o objeto do bucket.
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
    DELETE FROM storage.objects
     WHERE bucket_id = 'product-images' AND name = v_path;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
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

-- 2) Trigger de logo/banner de empresa: apagar o objeto substituído/removido.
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
          DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path;
          GET DIAGNOSTICS v_deleted = ROW_COUNT;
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
          DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path;
          GET DIAGNOSTICS v_deleted = ROW_COUNT;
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
        DELETE FROM storage.objects WHERE bucket_id = 'company-assets' AND name = v_path;
        GET DIAGNOSTICS v_deleted = ROW_COUNT;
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

-- 3) Varredura de órfãos: predicado correto + janela de segurança.
--
-- A janela de 1 dia evita corrida com o próprio fluxo de gravação: em
-- `product-form.tsx` o arquivo sobe ANTES de a linha de `product_images`
-- existir, então um objeto recém-enviado ficaria sem referência por alguns
-- segundos. Varredura semanal de madrugada nunca precisa julgar arquivo do dia.
CREATE OR REPLACE FUNCTION public.storage_purge_orphans(
  _bucket text DEFAULT 'product-images',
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
  IF _bucket NOT IN ('product-images', 'company-assets') THEN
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
  ELSE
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
  END IF;

  RETURN v_deleted;
END;
$function$;

REVOKE ALL ON FUNCTION public.storage_purge_orphans(text, integer) FROM PUBLIC, anon, authenticated;

-- 4) Agendamento: domingo de madrugada, os dois buckets em sequência.
SELECT cron.unschedule('storage-purge-orphans-product-images')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'storage-purge-orphans-product-images');
SELECT cron.unschedule('storage-purge-orphans-company-assets')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'storage-purge-orphans-company-assets');

SELECT cron.schedule(
  'storage-purge-orphans-product-images',
  '35 4 * * 0',
  $cmd$ SELECT public.storage_purge_orphans('product-images', 1000); $cmd$
);
SELECT cron.schedule(
  'storage-purge-orphans-company-assets',
  '50 4 * * 0',
  $cmd$ SELECT public.storage_purge_orphans('company-assets', 1000); $cmd$
);
