-- Ensaio (passo 1 de 3): schema mínimo para `20261226235000_salvar_produto_com_faixas.sql`.
-- Não usa nada do projeto: cria só o necessário para provar que uma falha no
-- meio da gravação NÃO apaga as faixas que já estavam no produto.
--
-- A tabela `product_price_tiers` é cópia fiel do DDL real (unique por
-- product_id+min_qty e trigger de sobreposição); `products`, `product_variants`,
-- `product_facets` e `product_commemorative_dates` têm as colunas usadas pela
-- função. RLS não entra aqui: a prova é da ATOMICIDADE da função, não de
-- permissão.

\set ON_ERROR_STOP on

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.has_role(_uid uuid, _role text)
RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('ensaio.uid', true)::uuid $$;

-- ---------------------------------------------------------------- base
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL
);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  name text NOT NULL,
  sku text,
  category_id uuid,
  short_description text,
  description text,
  price numeric(10,2),
  price_on_request boolean NOT NULL DEFAULT false,
  material text,
  dimensions text,
  colors text[],
  min_order_quantity integer,
  production_time_days integer,
  customization_options text,
  is_active boolean NOT NULL DEFAULT true,
  promo_price numeric,
  is_clearance boolean NOT NULL DEFAULT false,
  is_unusual boolean NOT NULL DEFAULT false,
  video_url text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Mesmo DDL do banco (20260726175832), enxuto nas colunas extras.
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

  RETURN NEW;
END;
$$;

CREATE TRIGGER product_price_tiers_validate_trg
  BEFORE INSERT OR UPDATE ON public.product_price_tiers
  FOR EACH ROW EXECUTE FUNCTION public.product_price_tiers_validate();

CREATE TABLE public.commemorative_dates (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.facet_terms (id uuid PRIMARY KEY DEFAULT gen_random_uuid());

CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name text NOT NULL,
  price_adjustment numeric(10,2) DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE public.product_facets (
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  term_id uuid NOT NULL REFERENCES public.facet_terms(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, term_id)
);

CREATE TABLE public.product_commemorative_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  date_id uuid NOT NULL REFERENCES public.commemorative_dates(id) ON DELETE CASCADE,
  UNIQUE (product_id, date_id)
);
