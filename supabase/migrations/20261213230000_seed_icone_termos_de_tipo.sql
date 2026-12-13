-- Ícone dos 12 termos do eixo "tipo" (`facet_terms`).
--
-- Os eixos data, evento e publico já têm 100% dos termos com ícone gravado; o
-- eixo tipo tem 0 de 12, então `/tipos-de-brinde` mostra os 12 cards com o mesmo
-- ícone neutro. O valor é o nome de um ícone do lucide, o formato que os outros
-- eixos usam (`GraduationCap`, `PawPrint`) e o que `src/lib/facet-icons.ts`
-- resolve.
--
-- `WHERE t.icon IS NULL` de propósito: se o admin já tiver preenchido algum
-- termo em `/painel/admin/facetas`, a edição dele vale e esta migration não pisa
-- por cima.
UPDATE public.facet_terms AS t
SET icon = v.icon
FROM (
  VALUES
    ('canecas-personalizadas',    'Coffee'),
    ('camisetas-personalizadas',  'Shirt'),
    ('canetas-personalizadas',    'PenTool'),
    ('garrafas-e-squeezes',       'GlassWater'),
    ('mochilas-e-bolsas',         'Backpack'),
    ('cadernos-e-agendas',        'NotebookPen'),
    ('chaveiros-personalizados',  'KeyRound'),
    ('eletronicos-e-powerbanks',  'BatteryCharging'),
    ('kits-gourmet',              'Utensils'),
    ('guarda-chuvas',             'Umbrella'),
    ('bones-e-vestuario',         'Crown'),
    ('brindes-ecologicos',        'Leaf')
) AS v(slug, icon)
WHERE t.slug = v.slug
  AND t.icon IS NULL;

DO $$
DECLARE
  faltando integer;
BEGIN
  SELECT count(*) INTO faltando
  FROM public.facet_terms t
  JOIN public.facet_axes a ON a.id = t.axis_id
  WHERE a.slug = 'tipo' AND t.icon IS NULL;

  IF faltando > 0 THEN
    RAISE WARNING '% termo(s) de tipo continuam sem ícone', faltando;
  END IF;
END
$$;
