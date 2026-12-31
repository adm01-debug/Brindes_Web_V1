-- Prova: lead/viewed_at de 24/12 22h de Brasilia (= 25/12 01:00 UTC) cai no dia 24.
\set ON_ERROR_STOP 1
DO $$
DECLARE
  v_emp uuid := '00000000-0000-0000-0000-0000000000a1';
  v_admin uuid := '00000000-0000-0000-0000-0000000000a2';
  v_prod uuid := '00000000-0000-0000-0000-0000000000a3';
  v_dia date; v_n bigint;
  v_ontem date := (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1;
BEGIN
  INSERT INTO public.companies VALUES (v_emp, v_admin);
  INSERT INTO public.user_roles VALUES (v_admin, 'admin');
  INSERT INTO public.products(id, company_id, created_at) VALUES (v_prod, v_emp, '2026-12-24 01:00+00');
  INSERT INTO public.leads(id, company_id, created_at, status) VALUES ('00000000-0000-0000-0000-0000000000b1', v_emp, (v_ontem + time '22:00') AT TIME ZONE 'America/Sao_Paulo', 'novo');
  INSERT INTO public.product_views(id, product_id, viewed_at) VALUES ('00000000-0000-0000-0000-0000000000c1', v_prod, (v_ontem + time '22:00') AT TIME ZONE 'America/Sao_Paulo');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text)::text, false);

  SELECT day, leads INTO v_dia, v_n FROM public.get_company_daily_series(v_emp, 5) WHERE day = v_ontem;
  IF v_dia IS NULL OR v_n <> 1 THEN RAISE EXCEPTION 'get_company_daily_series: lead de 22h de Brasilia nao caiu em 24/12 (dia=%, leads=%)', v_dia, v_n; END IF;
  SELECT day, views INTO v_dia, v_n FROM public.get_company_daily_series(v_emp, 5) WHERE day = v_ontem ;
  IF v_n <> 1 THEN RAISE EXCEPTION 'get_company_daily_series: view nao caiu em 24/12 (views=%)', v_n; END IF;

  SELECT day, leads INTO v_dia, v_n FROM public.get_admin_daily_series(5) WHERE day = v_ontem;
  IF v_dia IS NULL OR v_n < 1 THEN RAISE EXCEPTION 'get_admin_daily_series: lead de 22h nao caiu em 24/12 (dia=%, leads=%)', v_dia, v_n; END IF;

  SELECT day, views INTO v_dia, v_n FROM public.get_admin_views_series(5) WHERE day = v_ontem;
  IF v_dia IS NULL OR v_n < 1 THEN RAISE EXCEPTION 'get_admin_views_series: view de 22h nao caiu em 24/12 (dia=%, views=%)', v_dia, v_n; END IF;

  SELECT day, views INTO v_dia, v_n FROM public.get_company_view_series(v_emp, 5) WHERE day = v_ontem;
  IF v_dia IS NULL OR v_n <> 1 THEN RAISE EXCEPTION 'get_company_view_series: view de 22h nao caiu em 24/12 (dia=%, views=%)', v_dia, v_n; END IF;

  -- e o mesmo registro NAO pode aparecer em 25/12
  SELECT count(*) INTO v_n FROM public.get_company_daily_series(v_emp, 5) WHERE day = v_ontem + 1 AND leads > 0;
  IF v_n <> 0 THEN RAISE EXCEPTION 'lead duplicado no dia seguinte'; END IF;

  RAISE NOTICE 'ok: 4 funcoes cortam o dia em Brasilia (22h de Brasilia conta no mesmo dia)';
END $$;

-- Janela: evento das 22h do PRIMEIRO dia da janela (_days = 4) nao pode ser descartado.
DO $$
DECLARE
  v_emp uuid := '00000000-0000-0000-0000-0000000000a1';
  v_prod uuid := '00000000-0000-0000-0000-0000000000a3';
  v_ant date := (now() AT TIME ZONE 'America/Sao_Paulo')::date - 3;
  v_n bigint;
BEGIN
  INSERT INTO public.leads(company_id, created_at) VALUES (v_emp, (v_ant + time '22:00') AT TIME ZONE 'America/Sao_Paulo');
  INSERT INTO public.product_views(product_id, viewed_at) VALUES (v_prod, (v_ant + time '22:00') AT TIME ZONE 'America/Sao_Paulo');

  SELECT coalesce(sum(leads),0) INTO v_n FROM public.get_company_daily_series(v_emp, 4);
  IF v_n < 2 THEN RAISE EXCEPTION 'janela: lead de 22h do primeiro dia ficou fora (leads somados=%)', v_n; END IF;
  SELECT coalesce(sum(views),0) INTO v_n FROM public.get_company_daily_series(v_emp, 4);
  IF v_n < 2 THEN RAISE EXCEPTION 'janela: view de 22h do primeiro dia ficou fora (views somadas=%)', v_n; END IF;
  SELECT coalesce(sum(leads),0) INTO v_n FROM public.get_admin_daily_series(4);
  IF v_n < 2 THEN RAISE EXCEPTION 'janela: lead de 22h do primeiro dia ficou fora na serie do admin (%)', v_n; END IF;
  SELECT coalesce(sum(views),0) INTO v_n FROM public.get_admin_views_series(4);
  IF v_n < 2 THEN RAISE EXCEPTION 'janela: view de 22h do primeiro dia ficou fora na serie do admin (%)', v_n; END IF;
  SELECT coalesce(sum(views),0) INTO v_n FROM public.get_company_view_series(v_emp, 4);
  IF v_n < 2 THEN RAISE EXCEPTION 'janela: view de 22h do primeiro dia ficou fora em get_company_view_series (%)', v_n; END IF;

  RAISE NOTICE 'ok: evento de 22h do primeiro dia da janela entra na serie';
END $$;
