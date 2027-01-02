-- Diagnostico rapido do ensaio de exclusao recuperavel de produto.
--
-- Consulta, num banco descartavel ja carregado com 1-base.sql, quais policies
-- existem em product_images e quantas fotos/empresas ha. Usado para conferir o
-- estado antes de rodar 2-prova.sql. Origem: refs/autosave/copilot/infra-exclusao-recuperavel-311231-2340.
set ensaio.prova_antes='0';
select polname, polroles::regrole[] from pg_policy where polrelid='public.product_images'::regclass;
select count(*) fotos from public.product_images;
select count(*) empresas from public.companies;