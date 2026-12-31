set ensaio.prova_antes='0';
select polname, polroles::regrole[] from pg_policy where polrelid='public.product_images'::regclass;
select count(*) fotos from public.product_images;
select count(*) empresas from public.companies;