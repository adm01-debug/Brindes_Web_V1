-- ambiente minimo para as duas versoes de cron_problems
CREATE TABLE IF NOT EXISTS public.cron_job_primeira_visao (
  jobid bigint PRIMARY KEY, jobname text NOT NULL,
  visto_em timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE OR REPLACE FUNCTION public.cron_schedule_max_age(_schedule text)
RETURNS interval LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $f$
DECLARE f text[]; v_min text; v_step int;
BEGIN
  IF _schedule IS NULL THEN RETURN interval '32 days'; END IF;
  f := regexp_split_to_array(btrim(_schedule), '\s+');
  IF array_length(f,1) <> 5 THEN RETURN interval '32 days'; END IF;
  v_min := f[1];
  IF f[3] <> '*' THEN RETURN interval '32 days'; END IF;
  IF f[5] <> '*' THEN RETURN interval '8 days'; END IF;
  IF f[2] <> '*' THEN RETURN interval '26 hours'; END IF;
  IF v_min = '*' THEN RETURN interval '15 minutes'; END IF;
  IF v_min ~ '^\*/\d+$' THEN
    v_step := substring(v_min from 3)::int;
    RETURN GREATEST(make_interval(mins => v_step * 4), interval '15 minutes');
  END IF;
  RETURN interval '4 hours';
END; $f$;DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
