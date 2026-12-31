-- Ensaio (passo 1 de 3): schema mínimo para `20261231233000_exclusao_recuperavel_de_produto.sql`.
--
-- Recorte fiel das migrations do repositório (origem citada em cada bloco). O que importa
-- para a prova:
--   * o gatilho antigo `trg_products_soft_delete_cascade_images` + função
--     `products_soft_delete_cascade_images` (20260716174527:94-111), recriados ANTES da migration;
--   * o gatilho real de arquivo `trg_product_images_delete_storage` + `product_images_delete_storage`
--     (20261218120000:189-225), que apaga o objeto quando a linha de foto é apagada à mão;
--   * `storage.objects` com o gatilho `protect_objects_delete` da plataforma (recusa DELETE direto
--     sem `storage.allow_delete_query='true'`, como em produção desde 16/08/2026);
--   * `storage_purge_orphans` (20261218120000:291), que só apaga objeto sem linha em product_images;
--   * `storage_cleanup_enqueue` e a fila `storage_cleanup_queue` (20260722195810:3-51);
--   * `extract_storage_path` (20260716174527:37-60);
--   * RLS ligada em products e product_images com as policies reais: a leitura pública esconde
--     produto com `deleted_at` preenchido.
--
-- Fica de fora: colunas que nenhum gatilho lê, policies de UPDATE/INSERT de fotos (não exercitadas
-- aqui), e os demais buckets. A lista completa do que ficou igual está no corpo da PR.

\set ON_ERROR_STOP on

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT current_setting('ensaio.uid', true)::uuid $$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;

CREATE TYPE public.app_role AS ENUM ('admin', 'company_owner');

-- 20260715185832 (user_roles, has_role)
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- 20260715185832 (companies)
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE,
  name text NOT NULL DEFAULT 'Empresa do ensaio',
  status text NOT NULL DEFAULT 'approved'
);
GRANT SELECT ON public.companies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.companies TO authenticated;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved companies are public" ON public.companies FOR SELECT TO anon, authenticated
  USING (status = 'approved');

-- 20260715185832 (products) — só o que os gatilhos e as policies leem.
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE TRIGGER products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can view their own products" ON public.products FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.companies c WHERE c.id = products.company_id AND c.owner_id = auth.uid()));
CREATE POLICY "Admins can view all products" ON public.products FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners can update their own products" ON public.products FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.companies c WHERE c.id = products.company_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.companies c WHERE c.id = products.company_id AND c.owner_id = auth.uid()));
CREATE POLICY "Admins can manage all products" ON public.products FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 20260715185832 (product_images)
CREATE TABLE public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  url text NOT NULL,
  alt_text text,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_product_images_product ON public.product_images(product_id);
GRANT SELECT ON public.product_images TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_images TO authenticated;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view images of visible products" ON public.product_images FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_images.product_id AND p.is_active = true
                    AND p.deleted_at IS NULL AND c.status = 'approved'));
CREATE POLICY "Owners can manage their product images" ON public.product_images FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_images.product_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                       WHERE p.id = product_images.product_id AND c.owner_id = auth.uid()));
CREATE POLICY "Admins can manage all product images" ON public.product_images FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- storage.objects / buckets: schema mínimo que imita o Supabase (o real nasce da plataforma).
CREATE SCHEMA IF NOT EXISTS storage;
CREATE TABLE storage.buckets (
  id text PRIMARY KEY,
  name text NOT NULL,
  public boolean NOT NULL DEFAULT false
);
CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL REFERENCES storage.buckets(id),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket_id, name)
);
CREATE OR REPLACE FUNCTION storage.protect_objects_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('storage.allow_delete_query', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'
      USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER protect_objects_delete
  BEFORE DELETE ON storage.objects
  FOR EACH ROW EXECUTE FUNCTION storage.protect_objects_delete();

-- 20260722195810 (storage_cleanup_queue + storage_cleanup_enqueue)
CREATE TABLE public.storage_cleanup_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  path text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, path)
);
CREATE OR REPLACE FUNCTION public.storage_cleanup_enqueue(_bucket text, _path text, _err text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _bucket IS NULL OR _path IS NULL THEN RETURN; END IF;
  INSERT INTO public.storage_cleanup_queue (bucket, path, last_error, next_attempt_at)
  VALUES (_bucket, _path, _err, now())
  ON CONFLICT (bucket, path) DO UPDATE
    SET last_error = COALESCE(EXCLUDED.last_error, public.storage_cleanup_queue.last_error),
        next_attempt_at = LEAST(public.storage_cleanup_queue.next_attempt_at, now());
END $$;

-- 20260716174527:37-60 (extract_storage_path) — literal do repositório.
CREATE OR REPLACE FUNCTION public.extract_storage_path(_url text, _bucket text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  v_marker text;
  v_idx int;
  v_path text;
BEGIN
  IF _url IS NULL OR _bucket IS NULL THEN RETURN NULL; END IF;
  v_marker := '/' || _bucket || '/';
  v_idx := position(v_marker in _url);
  IF v_idx = 0 THEN RETURN NULL; END IF;
  v_path := substring(_url from v_idx + length(v_marker));
  v_path := split_part(v_path, '?', 1);
  IF v_path = '' THEN RETURN NULL; END IF;
  RETURN v_path;
END;
$$;

-- 20261218120000:189-225 (product_images_delete_storage) — literal do repositório.
CREATE OR REPLACE FUNCTION public.product_images_delete_storage()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_path text;
  v_deleted int := 0;
BEGIN
  v_path := COALESCE(public.extract_storage_path(OLD.url, 'product-images'), OLD.url);
  IF v_path IS NULL OR v_path = '' THEN RETURN OLD; END IF;
  IF v_path LIKE 'http%' THEN RETURN OLD; END IF;

  BEGIN
    PERFORM set_config('storage.allow_delete_query', 'true', true);
    DELETE FROM storage.objects
     WHERE bucket_id = 'product-images' AND name = v_path;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    PERFORM set_config('storage.allow_delete_query', 'false', true);
    IF v_deleted = 0 THEN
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

DROP TRIGGER IF EXISTS trg_product_images_delete_storage ON public.product_images;
CREATE TRIGGER trg_product_images_delete_storage
AFTER DELETE ON public.product_images
FOR EACH ROW EXECUTE FUNCTION public.product_images_delete_storage();

-- 20260716174527:94-111 — o gatilho ANTIGO que a migration nova remove. Precisa existir antes
-- dela para o ensaio provar que a migration o derruba.
CREATE OR REPLACE FUNCTION public.products_soft_delete_cascade_images()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (OLD.deleted_at IS NULL) AND (NEW.deleted_at IS NOT NULL) THEN
    DELETE FROM public.product_images WHERE product_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_products_soft_delete_cascade_images ON public.products;
CREATE TRIGGER trg_products_soft_delete_cascade_images
AFTER UPDATE OF deleted_at ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_soft_delete_cascade_images();

-- 20261218120000:291-343 (storage_purge_orphans) — ramo product-images literal do repositório.
CREATE OR REPLACE FUNCTION public.storage_purge_orphans(_bucket text DEFAULT 'product-images'::text, _limit integer DEFAULT 1000)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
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
  END IF;

  RETURN v_deleted;
END;
$function$;

INSERT INTO storage.buckets (id, name, public) VALUES ('product-images', 'product-images', true);
