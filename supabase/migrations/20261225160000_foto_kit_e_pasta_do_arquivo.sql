-- Foto e kit voltam a funcionar, e arquivo de concorrente deixa de ser apagavel.
--
-- Dois achados da auditoria de dezembro/2026 (docs/AUDITORIA-2026-12.md),
-- corrigidos na mesma migration porque um abre a porta que o outro fecha.
--
--   NEG-03 (CRITICA) - `extract_storage_path` teve o EXECUTE retirado de
--   `authenticated` (M/20260716194104:236), mas e chamada por dois indices
--   funcionais: `idx_product_images_storage_path` (M/20261206120000:57) e
--   `idx_kits_cover_storage_path` (M/20261213190000:75). O Postgres executa a
--   funcao para calcular a chave do indice, entao TODO INSERT/UPDATE em
--   `product_images` e `kits` falhava com 42501 para dono e admin - o vendedor
--   nao publica produto com foto e o admin nao cria nem edita kit. So o
--   `service_role` gravava. Medido em producao.
--
--   DAD-03 (ALTA) - `companies_cleanup_assets` e `product_images_delete_storage`
--   apagam o objeto cujo caminho esta GRAVADO NA LINHA, como SECURITY DEFINER,
--   sem conferir se o arquivo pertence a empresa daquela linha. Reproduzido na
--   copia: a loja 2 gravou em `logo_url` o caminho do logo da loja 1 e depois
--   `null`; o arquivo da loja 1 sumiu. Corrigido so o NEG-03, o mesmo valeria
--   para as fotos de produto.
--
-- Como cada um e resolvido:
--
--   1. Os dois indices passam a chamar uma copia da funcao em `private`, schema
--      que nao esta na lista exposta do PostgREST. O indice executa a funcao com
--      os privilegios de quem o definiu, entao basta a copia existir com o mesmo
--      recorte: `public.extract_storage_path` continua fechada para
--      `authenticated` (nada de RPC nova exposta) e o indice volta a funcionar.
--   2. As duas funcoes de limpeza passam a apagar o arquivo SO quando o caminho
--      comeca pela pasta da propria empresa (`<company_id>/...`, a mesma
--      convencao das policies do bucket). Caminho fora da pasta nao e apagado:
--      vai para `storage_cleanup_queue` com o motivo, visivel no painel admin.
--
-- Nenhuma assinatura muda (substituicao, nao sobrecarga) e nenhum GRANT se
-- perde. Antes de escrever, conferi em producao que a foto e o logo existentes
-- ja estao na pasta da propria empresa - nenhuma linha fica impedida de limpar.

-- =========================================================
-- 1. NEG-03 - a funcao dos indices existe em `private`
-- =========================================================
CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;

REVOKE ALL ON SCHEMA private FROM PUBLIC;

CREATE OR REPLACE FUNCTION private.extract_storage_path(_url text, _bucket text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path TO 'pg_catalog'
AS $$
  SELECT CASE
    WHEN _url IS NULL OR _bucket IS NULL THEN NULL
    WHEN position('/' || _bucket || '/' IN _url) = 0 THEN NULL
    WHEN split_part(
           substring(_url FROM position('/' || _bucket || '/' IN _url) + length('/' || _bucket || '/')),
           '?', 1) = '' THEN NULL
    ELSE split_part(
           substring(_url FROM position('/' || _bucket || '/' IN _url) + length('/' || _bucket || '/')),
           '?', 1)
  END;
$$;

COMMENT ON FUNCTION private.extract_storage_path(text, text) IS
  'Mesmo recorte de public.extract_storage_path, em schema nao exposto. Usada pelos indices funcionais de product_images e kits, que precisam do EXECUTE que foi retirado de authenticated.';

-- Recriados apontando para a copia privada. CONCURRENTLY nao roda dentro de
-- transacao (as migrations deste projeto rodam em transacao) e o catalogo e
-- pequeno - na medicao de 24/12/2026, 12 fotos e 4 capas.
DROP INDEX IF EXISTS public.idx_product_images_storage_path;
CREATE INDEX idx_product_images_storage_path
  ON public.product_images ((COALESCE(private.extract_storage_path(url, 'product-images'), url)));

DROP INDEX IF EXISTS public.idx_kits_cover_storage_path;
CREATE INDEX idx_kits_cover_storage_path
  ON public.kits ((COALESCE(private.extract_storage_path(cover_url, 'kit-assets'), cover_url)));

-- Reforca o estado: a funcao em `public` segue sem EXECUTE para a conta logada.
REVOKE ALL ON FUNCTION public.extract_storage_path(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.extract_storage_path(text, text) TO service_role;

-- =========================================================
-- 2. DAD-03 - limpeza so apaga arquivo da propria pasta
-- =========================================================

CREATE OR REPLACE FUNCTION public.companies_cleanup_assets()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_path text;
  v_deleted int;
  v_prefix text;
BEGIN
  -- Arquivo do Storage so e apagado se estiver DENTRO da pasta da propria
  -- empresa (`<company_id>/...`, a mesma convencao das policies do bucket).
  -- Sem isto, gravar em `logo_url` o caminho do logo de outra loja e depois
  -- `null` apagava o arquivo dela (DAD-03, reproduzido na copia).
  v_prefix := OLD.id::text || '/';
  IF TG_OP = 'UPDATE' THEN
    IF OLD.logo_url IS DISTINCT FROM NEW.logo_url AND OLD.logo_url IS NOT NULL THEN
      IF v_path IS NOT NULL AND v_path <> '' AND v_path NOT LIKE 'http%' THEN
        IF left(v_path, length(v_prefix)) <> v_prefix THEN
          -- Arquivo fora da pasta desta empresa: nao e dela. Nao apaga.
          PERFORM public.storage_cleanup_enqueue('company-assets', v_path, 'caminho fora da pasta da empresa; nao apagado');
        ELSE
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
    END IF;
    IF OLD.banner_url IS DISTINCT FROM NEW.banner_url AND OLD.banner_url IS NOT NULL THEN
      IF v_path IS NOT NULL AND v_path <> '' AND v_path NOT LIKE 'http%' THEN
        IF left(v_path, length(v_prefix)) <> v_prefix THEN
          -- Arquivo fora da pasta desta empresa: nao e dela. Nao apaga.
          PERFORM public.storage_cleanup_enqueue('company-assets', v_path, 'caminho fora da pasta da empresa; nao apagado');
        ELSE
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
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    FOR v_path IN
      SELECT p FROM (VALUES
        (COALESCE(public.extract_storage_path(OLD.logo_url, 'company-assets'), OLD.logo_url)),
        (COALESCE(public.extract_storage_path(OLD.banner_url, 'company-assets'), OLD.banner_url))
      ) AS t(p) WHERE p IS NOT NULL AND p <> '' AND p NOT LIKE 'http%'
    LOOP
      IF left(v_path, length(v_prefix)) <> v_prefix THEN
        -- Arquivo fora da pasta desta empresa: nao e dela. Nao apaga.
        PERFORM public.storage_cleanup_enqueue('company-assets', v_path, 'caminho fora da pasta da empresa; nao apagado');
      ELSE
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
    END LOOP;
  END IF;
  RETURN COALESCE(NEW, OLD);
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
  v_prefix text;
BEGIN
  -- A foto so e apagada se estiver na pasta da empresa dona do produto
  -- (a foto herda a pasta de quem a enviou).
  SELECT c.id::text || '/'
    INTO v_prefix
    FROM public.products p
    JOIN public.companies c ON c.id = p.company_id
   WHERE p.id = OLD.product_id;

  -- Caminho puro (formato atual) ou URL completa (registro legado).
  v_path := COALESCE(public.extract_storage_path(OLD.url, 'product-images'), OLD.url);
  IF v_path IS NULL OR v_path = '' THEN RETURN OLD; END IF;
  -- URL externa não é do bucket: nada a apagar.
  IF v_path LIKE 'http%' THEN RETURN OLD; END IF;

  -- Sem empresa identificavel nao ha como provar de quem e o arquivo: nao apaga.
  IF v_prefix IS NULL OR left(v_path, length(v_prefix)) <> v_prefix THEN
    PERFORM public.storage_cleanup_enqueue('product-images', v_path, 'caminho fora da pasta da empresa; nao apagado');
    RETURN OLD;
  END IF;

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
