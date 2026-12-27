-- Ensaio (passo 1 de 3): schema mínimo para `20261226235000_salvar_produto_com_faixas.sql`.
--
-- Cada tabela abaixo é recortada das migrations do repositório (o arquivo de
-- origem está citado em cada bloco). O que NÃO entra: colunas que a função não
-- lê nem escreve, e os triggers que não interferem neste caminho. O que ENTRA
-- e importa para a prova:
--   * obrigatoriedade (NOT NULL) e tipos numéricos exatos (numeric(12,2) etc.);
--   * as CHECK de faixa e variação, com o mesmo nome;
--   * os índices únicos que a troca usa para casar linha (product_id+min_qty e
--     (product_id, lower(name)));
--   * a trigger `product_price_tiers_validate` (8 faixas, sobreposição);
--   * a trigger `product_variants_sanitize` (strip_dangerous_html no nome);
--   * `products_guard_owner_update` (moderação) e `products_updated_at`;
--   * RLS LIGADA nas cinco tabelas, com as policies reais do dono da empresa e
--     do admin — a prova de permissão roda com a sessão `authenticated`.
--     Nenhuma policy é suposta: `product_facets` e `product_commemorative_dates`
--     têm as policies do repositório, nome por nome, inclusive a do admin. A
--     policy de admin em `product_price_tiers`/`product_variants` é criada pela
--     própria migration em prova (a do 1-base é só a do dono, como era antes).
--
-- Fica de fora, de propósito: `categories` (a função só converte o id em uuid,
-- não há FK aqui), `views_count`, `currency`, `weight_grams`, `slug` e
-- `moderation_status` fora da guarda. Nenhum deles muda o resultado da prova;
-- a lista completa do que ficou igual está no corpo da PR.

\set ON_ERROR_STOP on

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- ---------------------------------------------------------------- auth
-- Papel de aplicação e sessão. `auth.uid()` lê `ensaio.uid` (config de sessão);
-- `ensaio.role` diz qual papel do Postgres a chamada assume.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT current_setting('ensaio.uid', true)::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;

CREATE TYPE public.app_role AS ENUM ('admin', 'company_owner');

-- 20260715185832 (user_roles)
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- 20260715185832 (has_role) — SECURITY DEFINER, como no repositório.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated;

-- 20260716171028 (strip_dangerous_html), versão enxuta do mesmo efeito.
CREATE OR REPLACE FUNCTION public.strip_dangerous_html(_texto text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(coalesce(_texto, ''), '<[^>]*>', '', 'g')
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ---------------------------------------------------------------- empresas
-- 20260715185832 (companies). `owner_id` referenciava auth.users; aqui é uuid
-- solto porque o ensaio não cria usuário — o que importa é a UNIQUE.
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE,
  name text NOT NULL DEFAULT 'Empresa do ensaio',
  status text NOT NULL DEFAULT 'approved'
);

GRANT SELECT ON public.companies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.companies TO authenticated;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Approved companies are public"
  ON public.companies FOR SELECT TO anon, authenticated
  USING (status = 'approved');

CREATE POLICY "Owners can view their own company"
  ON public.companies FOR SELECT TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Admins can view all companies"
  ON public.companies FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------- produtos
-- 20260715185832 (products): colunas usadas pela função, com os mesmos tipos e
-- o mesmo NOT NULL. `category_id` sem FK (na base real aponta para categories
-- com ON DELETE SET NULL; a função só converte para uuid).
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  category_id uuid,
  name text NOT NULL,
  slug text,
  description text,
  short_description text,
  price numeric(10,2),
  price_on_request boolean NOT NULL DEFAULT false,
  currency text NOT NULL DEFAULT 'BRL',
  material text,
  dimensions text,
  weight_grams integer,
  colors text[],
  min_order_quantity integer,
  production_time_days integer,
  customization_options text,
  sku text,
  is_active boolean NOT NULL DEFAULT true,
  views_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  promo_price numeric,
  is_clearance boolean NOT NULL DEFAULT false,
  is_unusual boolean NOT NULL DEFAULT false,
  video_url text
);

CREATE TRIGGER products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 20261225180000 (products_guard_owner_update), inteira.
CREATE OR REPLACE FUNCTION public.products_guard_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'Alteração de company_id não permitida';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_guard_owner_update
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_guard_owner_update();

GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view their own products"
  ON public.products FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.companies c
                  WHERE c.id = products.company_id AND c.owner_id = auth.uid()));

CREATE POLICY "Admins can view all products"
  ON public.products FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Owners can insert their own products"
  ON public.products FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.companies c
                       WHERE c.id = products.company_id AND c.owner_id = auth.uid()));

CREATE POLICY "Owners can update their own products"
  ON public.products FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.companies c
                  WHERE c.id = products.company_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.companies c
                       WHERE c.id = products.company_id AND c.owner_id = auth.uid()));

CREATE POLICY "Admins can manage all products"
  ON public.products FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------- faixas
-- 20260726175832 (product_price_tiers), DDL inteiro.
CREATE TABLE public.product_price_tiers (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  min_qty integer NOT NULL,
  max_qty integer,
  unit_price numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ppt_min_qty_chk CHECK (min_qty >= 1 AND min_qty <= 100000000),
  CONSTRAINT ppt_max_qty_chk CHECK (max_qty IS NULL OR (max_qty > min_qty AND max_qty <= 100000000)),
  CONSTRAINT ppt_unit_price_chk CHECK (unit_price >= 0 AND unit_price <= 10000000)
);

GRANT SELECT ON public.product_price_tiers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_price_tiers TO authenticated;
ALTER TABLE public.product_price_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view tiers of visible products"
ON public.product_price_tiers FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.products p
  JOIN public.companies c ON c.id = p.company_id
  WHERE p.id = product_price_tiers.product_id
    AND p.is_active = true
    AND p.deleted_at IS NULL
    AND c.status = 'approved'
));

CREATE POLICY "Owners can manage their product price tiers"
ON public.product_price_tiers FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                WHERE p.id = product_price_tiers.product_id AND c.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                     WHERE p.id = product_price_tiers.product_id AND c.owner_id = auth.uid()));

CREATE UNIQUE INDEX uq_product_price_tiers_product_min
  ON public.product_price_tiers (product_id, min_qty);

CREATE OR REPLACE FUNCTION public.product_price_tiers_validate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
    FROM public.product_price_tiers t
   WHERE t.product_id = NEW.product_id
     AND t.id <> NEW.id;

  IF v_count >= 8 THEN
    RAISE EXCEPTION 'Máximo de 8 faixas de preço por produto.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.product_price_tiers t
     WHERE t.product_id = NEW.product_id
       AND t.id <> NEW.id
       AND int4range(NEW.min_qty, COALESCE(NEW.max_qty, 100000000), '[]')
           && int4range(t.min_qty, COALESCE(t.max_qty, 100000000), '[]')
  ) THEN
    RAISE EXCEPTION 'Faixas de quantidade sobrepostas não são permitidas.' USING ERRCODE = '23514';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_product_price_tiers_validate
BEFORE INSERT OR UPDATE ON public.product_price_tiers
FOR EACH ROW EXECUTE FUNCTION public.product_price_tiers_validate();

-- ---------------------------------------------------------------- variações
-- 20260715185832 (product_variants) + 20260716141813 + 20260716171028.
CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name text NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  price_adjustment numeric(10,2) DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.product_variants TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_variants TO authenticated;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view variants of visible products"
  ON public.product_variants FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_variants.product_id AND p.is_active = true
                    AND p.deleted_at IS NULL AND c.status = 'approved'));

CREATE POLICY "Owners can manage their product variants"
  ON public.product_variants FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_variants.product_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                       WHERE p.id = product_variants.product_id AND c.owner_id = auth.uid()));

CREATE UNIQUE INDEX IF NOT EXISTS uq_product_variants_product_lname
  ON public.product_variants (product_id, lower(name));

ALTER TABLE public.product_variants
  ADD CONSTRAINT product_variants_name_len CHECK (char_length(name) BETWEEN 1 AND 100),
  ADD CONSTRAINT product_variants_sort_nonneg CHECK (sort_order >= 0),
  ADD CONSTRAINT product_variants_price_adj_range
    CHECK (price_adjustment IS NULL OR (price_adjustment BETWEEN -1000000 AND 1000000)),
  ADD CONSTRAINT pv_name_length_chk CHECK (char_length(name) BETWEEN 1 AND 100),
  ADD CONSTRAINT pv_price_range_chk
    CHECK (price_adjustment IS NULL OR price_adjustment BETWEEN -1000000 AND 1000000),
  ADD CONSTRAINT pv_attributes_object_chk CHECK (attributes IS NULL OR jsonb_typeof(attributes) = 'object'),
  ADD CONSTRAINT pv_attributes_size_chk CHECK (attributes IS NULL OR pg_column_size(attributes) < 4096);

CREATE OR REPLACE FUNCTION public.product_variants_sanitize()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.name IS NOT NULL THEN
    NEW.name := public.strip_dangerous_html(trim(NEW.name));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_product_variants_sanitize
BEFORE INSERT OR UPDATE ON public.product_variants
FOR EACH ROW EXECUTE FUNCTION public.product_variants_sanitize();

-- ---------------------------------------------------------------- facetas
-- 20260726184058 (product_facets).
-- 20260726184058 (facet_terms): só as colunas que a policy de escrita do dono
-- consulta (`is_active`).
CREATE TABLE public.facet_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.product_facets (
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  term_id uuid NOT NULL REFERENCES public.facet_terms(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, term_id)
);

GRANT SELECT ON public.product_facets TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_facets TO authenticated;
ALTER TABLE public.product_facets ENABLE ROW LEVEL SECURITY;

-- As policies de `product_facets` são as REAIS (20260726184058), nome por
-- nome: leitura pública, leitura do dono, escrita do dono (produto não
-- apagado e termo ativo), exclusão do dono e admin. A policy de admin NÃO é
-- suposta: é a do repositório.
CREATE POLICY "product_facets_public_read"
  ON public.product_facets FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_facets.product_id AND p.is_active = true
                    AND p.deleted_at IS NULL AND c.status = 'approved'));

CREATE POLICY "product_facets_owner_read"
  ON public.product_facets FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_facets.product_id AND c.owner_id = auth.uid()));

CREATE POLICY "product_facets_owner_write"
  ON public.product_facets FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
             WHERE p.id = product_facets.product_id AND c.owner_id = auth.uid()
               AND p.deleted_at IS NULL)
    AND EXISTS (SELECT 1 FROM public.facet_terms t WHERE t.id = product_facets.term_id AND t.is_active = true)
  );

CREATE POLICY "product_facets_owner_delete"
  ON public.product_facets FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                  WHERE p.id = product_facets.product_id AND c.owner_id = auth.uid()));

CREATE POLICY "product_facets_admin_all"
  ON public.product_facets FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------- datas
-- 20260726155422 (product_commemorative_dates).
CREATE TABLE public.commemorative_dates (id uuid PRIMARY KEY DEFAULT gen_random_uuid());

CREATE TABLE public.product_commemorative_dates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  date_id uuid NOT NULL REFERENCES public.commemorative_dates(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, date_id)
);

GRANT SELECT ON public.product_commemorative_dates TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_commemorative_dates TO authenticated;
ALTER TABLE public.product_commemorative_dates ENABLE ROW LEVEL SECURITY;

-- As policies de `product_commemorative_dates` são as REAIS (20260726155422).
CREATE POLICY "pcd_public_read"
  ON public.product_commemorative_dates FOR SELECT
  USING (true);

CREATE POLICY "pcd_owner_or_admin_write"
  ON public.product_commemorative_dates FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                WHERE p.id = product_commemorative_dates.product_id AND c.owner_id = auth.uid()))
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.products p JOIN public.companies c ON c.id = p.company_id
                WHERE p.id = product_commemorative_dates.product_id AND c.owner_id = auth.uid()));
