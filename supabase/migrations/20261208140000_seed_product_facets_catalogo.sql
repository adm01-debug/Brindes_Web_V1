-- Liga o catalogo aos filtros de vitrine (`product_facets`).
--
-- Medido em 08/12/2026: `product_facets` estava com 0 linhas, entao
-- `/tipos-de-brinde/<slug>`, os links de faceta da pagina de produto
-- (`src/components/product-facet-links.tsx:32-34`) e o filtro de `/buscar`
-- (`src/routes/buscar.tsx:395`, `src/lib/facet-queries.ts:93-135`) nao
-- devolviam nada, mesmo com os 12 produtos aprovados.
--
-- O eixo `categoria` nao tem termos ativos; todos os vinculos possiveis estao
-- no eixo `tipo`. O mapa abaixo foi derivado de `facet_terms.match_keywords`
-- contra nome/descricao/material do produto (mesma regra de
-- `suggest_product_facets`), com dois falsos positivos removidos: o texto
-- casava com o NOME DA CATEGORIA ("Canecas e Copos"), o que ligava caneca a
-- `garrafas-e-squeezes` e copo a `canecas-personalizadas`. A chave aqui e o
-- slug do produto, nao o nome, para nao depender de texto editavel.
--
-- Idempotente: roda de novo sem duplicar (PK `product_id, term_id`).

insert into public.product_facets (product_id, term_id)
select p.id, t.id
from (values
  ('agenda-executiva-couro',            'cadernos-e-agendas'),
  ('camiseta-polo-algodao-premium',     'camisetas-personalizadas'),
  ('caneca-ceramica-personalizada',     'canecas-personalizadas'),
  ('caneta-metalica-premium',           'canetas-personalizadas'),
  ('chaveiro-metalico',                 'chaveiros-personalizados'),
  ('copo-termico-inox-500ml',           'garrafas-e-squeezes'),
  ('ecobag-algodao-cru',                'brindes-ecologicos'),
  ('ecobag-algodao-cru',                'mochilas-e-bolsas'),
  ('kit-boas-vindas-corporativo',       'brindes-ecologicos'),
  ('kit-boas-vindas-corporativo',       'cadernos-e-agendas'),
  ('kit-boas-vindas-corporativo',       'canecas-personalizadas'),
  ('kit-boas-vindas-corporativo',       'canetas-personalizadas'),
  ('kit-boas-vindas-corporativo',       'mochilas-e-bolsas'),
  ('mochila-executiva-notebook',        'mochilas-e-bolsas'),
  ('pen-drive-metalico-16gb',           'eletronicos-e-powerbanks'),
  ('power-bank-10000mah',               'eletronicos-e-powerbanks'),
  ('squeeze-eco-inox-750ml',            'brindes-ecologicos'),
  ('squeeze-eco-inox-750ml',            'garrafas-e-squeezes')
) as m (product_slug, term_slug)
join public.products p on p.slug = m.product_slug and p.deleted_at is null
join public.facet_terms t on t.slug = m.term_slug and t.is_active
join public.facet_axes a on a.id = t.axis_id and a.is_active and a.slug = 'tipo'
on conflict do nothing;
