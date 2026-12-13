-- Bucket e RLS da CAPA DOS KITS.
--
-- `kits.cover_url` existe no schema e a vitrine `/kits` já tentava usá-la, mas:
--   1. não havia bucket que a recebesse (`storage.buckets` só tinha
--      product-images, company-assets e chat-attachments);
--   2. a tela de administração de kits não tinha campo de capa, então a coluna
--      nunca podia ser preenchida pelo app;
--   3. `/i/<bucket>/<path>` recusava o bucket, e as policies de leitura e de
--      escrita citavam só os dois buckets de imagem de produto/empresa.
-- Resultado: quatro kits publicados sem capa, vitrine só com o ícone genérico,
-- e a coluna `cover_url` nula em 100% das linhas desde a criação da tabela.
--
-- Bucket PRIVADO, como os outros: quem entrega a imagem é o proxy `/i/`
-- (src/routes/i.$.ts), que assina no servidor e permite a <img> sair no HTML do
-- SSR. Limite e MIMEs são os mesmos de `product-images`, porque é a mesma
-- classe de arquivo (MAX_UPLOAD_BYTES em src/lib/portal.ts).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kit-assets',
  'kit-assets',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- A função de visibilidade ganha o caso do kit. O corpo dos outros dois buckets
-- é reproduzido sem alteração: o CASE devolve `false` para bucket desconhecido,
-- então esquecer um `WHEN` aqui deixa a imagem inacessível sem erro nenhum.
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
    -- Capa de kit é conteúdo editorial do catálogo: basta o kit estar publicado.
    WHEN 'kit-assets' THEN EXISTS (
      SELECT 1
      FROM public.kits k
      WHERE k.is_active
        AND COALESCE(public.extract_storage_path(k.cover_url, 'kit-assets'), k.cover_url) = _name
    )
    ELSE false
  END
$$;

COMMENT ON FUNCTION public.storage_object_is_public(text, text) IS
  'Um objeto do storage é público? Usada pela policy de SELECT de storage.objects.';

-- Índice funcional para a checagem não varrer `kits` a cada imagem lida.
CREATE INDEX IF NOT EXISTS idx_kits_cover_storage_path
  ON public.kits ((COALESCE(public.extract_storage_path(cover_url, 'kit-assets'), cover_url)));

DROP POLICY IF EXISTS "Public read approved storage objects" ON storage.objects;
CREATE POLICY "Public read approved storage objects"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id IN ('product-images', 'company-assets', 'kit-assets')
    AND public.storage_object_is_public(bucket_id, name)
  );

DROP POLICY IF EXISTS "Admins manage storage objects" ON storage.objects;
CREATE POLICY "Admins manage storage objects"
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id IN ('product-images', 'company-assets', 'kit-assets')
    AND public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    bucket_id IN ('product-images', 'company-assets', 'kit-assets')
    AND public.has_role(auth.uid(), 'admin')
  );
