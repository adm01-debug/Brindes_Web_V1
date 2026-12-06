-- Reconciliação: as migrations 20261202150000 (storage RLS por objeto) e
-- 20261202160000 (ordenação por featured_until) foram aplicadas MANUALMENTE no
-- banco de produção e nunca registradas em `supabase_migrations.schema_migrations`.
-- Consequência: repositório e banco divergiam — um `db push` reconstruiria o
-- schema sem essas correções e a auditoria lia a migration como "não aplicada".
--
-- Este arquivo reexecuta as duas de forma idempotente, como registro canônico do
-- estado real. As versões originais (20261202150000/20261202160000) foram
-- renomeadas para 20261206120000/20261206120100 por estarem fora de ordem
-- cronológica: eram posteriores ao último state confirmado.

-- 1) Storage: leitura pública só de objeto vinculado a produto/empresa aprovada.
CREATE OR REPLACE FUNCTION public.storage_object_is_public(_bucket text, _name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
    ELSE false
  END
$function$;

-- 2) Ordenação: plan_rank desconta destaque vencido.
CREATE OR REPLACE FUNCTION public.plan_rank(_plan text, _featured_until timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  SELECT CASE
    WHEN _featured_until IS NOT NULL AND _featured_until <= now() THEN 1
    WHEN _plan = 'premium' THEN 3
    WHEN _plan = 'pro' THEN 2
    ELSE 1
  END
$function$;

GRANT EXECUTE ON FUNCTION public.plan_rank(text, timestamptz) TO anon, authenticated;

-- Guarda: falha alto se alguma das correções não ficou de pé.
DO $$
BEGIN
  -- Sem SET LOCAL o bloco usa o search_path do chamador, no qual os catálogos
  -- não resolvem e a guarda acusaria "ausente" mesmo com tudo aplicado.
  SET LOCAL search_path = public, pg_catalog;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'storage_object_is_public'
      AND p.proargtypes::text = '25 25'
  ) THEN
    RAISE EXCEPTION 'storage_object_is_public(text,text) ausente após reconciliação';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Public read approved storage objects'
  ) THEN
    RAISE EXCEPTION 'policy "Public read approved storage objects" ausente';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'plan_rank'
  ) THEN
    RAISE EXCEPTION 'plan_rank ausente após reconciliação';
  END IF;
END $$;