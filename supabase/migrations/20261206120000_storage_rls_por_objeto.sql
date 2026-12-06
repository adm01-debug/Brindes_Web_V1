-- RLS do Storage por OBJETO, não por bucket.
--
-- Antes: "Public read product images" era só `bucket_id = 'product-images'`
-- para anon. Moderação não valia para o arquivo: foto de produto reprovado,
-- desativado ou excluído, e logo/banner de empresa ainda `pending`, seguiam
-- acessíveis a quem tivesse a chave publishable — que está no bundle do
-- navegador. A rota `/i/$` ainda facilitava, assinando qualquer caminho dos
-- buckets por 24h.

-- A decisão de visibilidade mora numa função SECURITY DEFINER, não na policy,
-- por dois motivos:
--   1. a policy precisaria chamar `extract_storage_path`, e `anon` não tem
--      EXECUTE nela — a policy falhava fechada e bloqueava TODA imagem,
--      inclusive a legítima (medido);
--   2. uma policy que consulta products/product_images/companies dispara o RLS
--      dessas tabelas a cada objeto lido. Aqui a checagem roda uma vez, com o
--      dono da função, e devolve só um booleano.
CREATE OR REPLACE FUNCTION public.storage_object_is_public(_bucket text, _name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT CASE _bucket
    WHEN 'product-images' THEN EXISTS (
      SELECT 1
      FROM public.product_images pi
      JOIN public.products p ON p.id = pi.product_id
      JOIN public.companies c ON c.id = p.company_id
      -- COALESCE cobre os dois formatos: o app grava o caminho puro
      -- ("<company_id>/<arquivo>"), mas registro legado pode ter URL completa.
      WHERE COALESCE(public.extract_storage_path(pi.url, 'product-images'), pi.url) = _name
        AND p.is_active
        AND p.deleted_at IS NULL
        AND p.moderation_status = 'approved'
        AND c.status = 'approved'
    )
    WHEN 'company-assets' THEN EXISTS (
      SELECT 1
      FROM public.companies c
      WHERE c.id::text = split_part(_name, '/', 1)
        AND c.status = 'approved'
    )
    ELSE false
  END
$$;

COMMENT ON FUNCTION public.storage_object_is_public(text, text) IS
  'Um objeto do storage é público? Usada pela policy de SELECT de storage.objects.';

REVOKE ALL ON FUNCTION public.storage_object_is_public(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.storage_object_is_public(text, text) TO anon, authenticated;

-- Índice funcional para a checagem não varrer product_images.
-- `extract_storage_path` é IMMUTABLE, então a expressão é indexável.
CREATE INDEX IF NOT EXISTS idx_product_images_storage_path
  ON public.product_images ((COALESCE(public.extract_storage_path(url, 'product-images'), url)));

DROP POLICY IF EXISTS "Public read product images" ON storage.objects;
DROP POLICY IF EXISTS "Public read company assets" ON storage.objects;
DROP POLICY IF EXISTS "Public read approved product images" ON storage.objects;
DROP POLICY IF EXISTS "Public read approved company assets" ON storage.objects;
DROP POLICY IF EXISTS "Owner read own storage objects" ON storage.objects;
-- A policy final também é derrubada: ela foi criada direto no banco (sem
-- registro da migration) e recriá-la sem DROP aborta a migration inteira.
DROP POLICY IF EXISTS "Public read approved storage objects" ON storage.objects;

CREATE POLICY "Public read approved storage objects"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id IN ('product-images', 'company-assets')
    AND public.storage_object_is_public(bucket_id, name)
  );

-- Sem esta policy o vendedor perde o preview do próprio produto/empresa
-- enquanto está `pending` — o painel assina com o JWT dele, não via /i/.
-- A convenção de pasta é a mesma já imposta nas policies de escrita.
CREATE POLICY "Owner read own storage objects"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id IN ('product-images', 'company-assets')
    AND EXISTS (
      SELECT 1
      FROM public.companies c
      WHERE c.owner_id = auth.uid()
        AND split_part(storage.objects.name, '/', 1) = c.id::text
    )
  );

COMMENT ON POLICY "Public read approved storage objects" ON storage.objects IS
  'Leitura anônima só de arquivo de produto publicado/ativo de empresa aprovada, ou de ativo de empresa aprovada.';
COMMENT ON POLICY "Owner read own storage objects" ON storage.objects IS
  'Dono vê os próprios arquivos mesmo com item pendente/rejeitado (previews do painel).';
