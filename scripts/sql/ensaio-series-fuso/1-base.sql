-- Recorte minimo do schema para provar as 4 funcoes de serie no fuso de Brasilia.
-- Num Postgres limpo, quem cria os papeis e o auth.* e o Supabase; aqui vem o minimo.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY, email text);
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub','')::uuid $$;
CREATE TABLE IF NOT EXISTS public.user_roles (user_id uuid, role text);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
CREATE TABLE public.companies (id uuid PRIMARY KEY, owner_id uuid);
CREATE TABLE public.products (id uuid PRIMARY KEY, company_id uuid, created_at timestamptz, deleted_at timestamptz);
CREATE TABLE public.leads (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid, created_at timestamptz, status text);
CREATE TABLE public.product_views (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid, viewed_at timestamptz);
