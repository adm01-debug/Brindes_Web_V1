-- Ícone das 10 categorias ativas.
--
-- `categories.icon` existe desde o início e é editável no admin ("Ícone (emoji
-- ou texto)"), mas estava nulo em todas as linhas: o hub `/categorias` e o
-- cabeçalho de `/categoria/<slug>` mostravam o mesmo `<Tag>` do Lucide em todas
-- as categorias, sem nenhuma distinção visual entre caneca, camiseta e mochila.
--
-- `WHERE icon IS NULL` de propósito: se o admin já tiver preenchido alguma
-- categoria, a edição dele vale e esta migration não pisa por cima.
UPDATE public.categories AS c
SET icon = v.icon
FROM (
  VALUES
    ('canetas-e-escrita',       '🖊️'),
    ('canecas-e-copos',         '☕'),
    ('camisetas-e-vestuario',   '👕'),
    ('mochilas-e-bolsas',       '🎒'),
    ('tecnologia',              '🔋'),
    ('agendas-e-cadernos',      '📒'),
    ('chaveiros',               '🔑'),
    ('ecobags',                 '🛍️'),
    ('brindes-ecologicos',      '🌱'),
    ('kits-corporativos',       '🎁')
) AS v(slug, icon)
WHERE c.slug = v.slug
  AND c.icon IS NULL;

DO $$
DECLARE
  faltando integer;
BEGIN
  SELECT count(*) INTO faltando
  FROM public.categories
  WHERE is_active AND icon IS NULL;

  IF faltando > 0 THEN
    RAISE WARNING '% categoria(s) ativa(s) continuam sem ícone', faltando;
  END IF;
END
$$;
