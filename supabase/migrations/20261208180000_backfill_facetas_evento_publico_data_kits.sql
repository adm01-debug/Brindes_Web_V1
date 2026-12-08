-- Liga o catalogo aos eixos `evento`, `publico` e `data`, as datas
-- comemorativas e os kits.
--
-- Medido em 08/12/2026: os eixos `evento` (8 termos), `publico` (8) e `data`
-- (12) estavam com termos ativos e **0 vinculos** em `product_facets`; as 12
-- `commemorative_dates` estavam com **0 linhas** em
-- `product_commemorative_dates`; e os 4 kits estavam `is_active = true` com
-- **0 linhas** em `kit_items`.
--
-- Efeito no site: `/brindes-por-evento/<slug>`, `/brindes-por-publico-alvo/<slug>`,
-- `/brindes-por-data/<slug>` e `/datas-comemorativas/<slug>` abriam vazias
-- (`facetProductsQO` e `dateProductsQO` devolvem zero), os selos de contagem
-- dos hubs mostravam 0 (`facetCountsQO`), e `/kit/<slug>` mostrava "este kit
-- ainda nao tem itens" com o botao "Adicionar todos" desabilitado.
--
-- O mapa foi escrito a mao, produto a produto, a partir do nome/categoria/
-- material real do catalogo — nao ha inferencia por palavra-chave aqui, porque
-- `evento`/`publico` descrevem intencao de compra, nao texto do produto. A
-- chave e o slug do produto e o slug do termo dentro do eixo, entao editar
-- nome de produto nao quebra o vinculo.
--
-- `product_commemorative_dates` e derivada do mesmo mapa do eixo `data`: as 12
-- `commemorative_dates` usam exatamente os mesmos slugs dos 12 termos de
-- `data`. Derivar evita manter duas listas que divergem.
--
-- `kit_items.suggested_quantity` recebe o `min_order_quantity` do produto:
-- e a quantidade que `/kit/<slug>` manda para o carrinho de orcamento
-- (`src/routes/kit.$slug.tsx:205`), entao sugerir menos que o minimo vendavel
-- geraria item invalido no orcamento.
--
-- Idempotente: todas as insercoes usam `on conflict do nothing` sobre as PKs
-- `(product_id, term_id)`, `(product_id, date_id)` e `(kit_id, product_id)`.

with mapa (product_slug, axis_slug, term_slug) as (
  values
    -- evento: em que tipo de encontro o brinde e distribuido
    ('agenda-executiva-couro',        'evento', 'congressos'),
    ('agenda-executiva-couro',        'evento', 'cursos-e-treinamentos'),
    ('camiseta-polo-algodao-premium', 'evento', 'confraternizacao'),
    ('camiseta-polo-algodao-premium', 'evento', 'feiras-e-eventos'),
    ('camiseta-polo-algodao-premium', 'evento', 'viagens-corporativas'),
    ('caneca-ceramica-personalizada', 'evento', 'confraternizacao'),
    ('caneca-ceramica-personalizada', 'evento', 'cursos-e-treinamentos'),
    ('caneta-metalica-premium',       'evento', 'congressos'),
    ('caneta-metalica-premium',       'evento', 'feiras-e-eventos'),
    ('caneta-metalica-premium',       'evento', 'palestras'),
    ('chaveiro-metalico',             'evento', 'confraternizacao'),
    ('chaveiro-metalico',             'evento', 'feiras-e-eventos'),
    ('copo-termico-inox-500ml',       'evento', 'congressos'),
    ('copo-termico-inox-500ml',       'evento', 'viagens-corporativas'),
    ('ecobag-algodao-cru',            'evento', 'congressos'),
    ('ecobag-algodao-cru',            'evento', 'feiras-e-eventos'),
    ('kit-boas-vindas-corporativo',   'evento', 'cursos-e-treinamentos'),
    ('kit-boas-vindas-corporativo',   'evento', 'viagens-corporativas'),
    ('mochila-executiva-notebook',    'evento', 'congressos'),
    ('mochila-executiva-notebook',    'evento', 'viagens-corporativas'),
    ('pen-drive-metalico-16gb',       'evento', 'congressos'),
    ('pen-drive-metalico-16gb',       'evento', 'cursos-e-treinamentos'),
    ('pen-drive-metalico-16gb',       'evento', 'palestras'),
    ('power-bank-10000mah',           'evento', 'palestras'),
    ('power-bank-10000mah',           'evento', 'viagens-corporativas'),
    ('squeeze-eco-inox-750ml',        'evento', 'confraternizacao'),
    ('squeeze-eco-inox-750ml',        'evento', 'feiras-e-eventos'),
    ('caneca-ceramica-personalizada', 'evento', 'casamento'),
    ('chaveiro-metalico',             'evento', 'casamento'),
    ('ecobag-algodao-cru',            'evento', 'casamento'),
    ('copo-termico-inox-500ml',       'evento', 'casamento'),
    ('caneta-metalica-premium',       'evento', 'formatura'),
    ('agenda-executiva-couro',        'evento', 'formatura'),
    ('mochila-executiva-notebook',    'evento', 'formatura'),
    ('chaveiro-metalico',             'evento', 'formatura'),
    -- publico: para quem o brinde e comprado
    ('agenda-executiva-couro',        'publico', 'colaboradores'),
    ('agenda-executiva-couro',        'publico', 'executivos'),
    ('camiseta-polo-algodao-premium', 'publico', 'colaboradores'),
    ('camiseta-polo-algodao-premium', 'publico', 'jovens'),
    ('caneca-ceramica-personalizada', 'publico', 'clientes'),
    ('caneca-ceramica-personalizada', 'publico', 'colaboradores'),
    ('caneta-metalica-premium',       'publico', 'clientes'),
    ('caneta-metalica-premium',       'publico', 'colaboradores'),
    ('caneta-metalica-premium',       'publico', 'executivos'),
    ('chaveiro-metalico',             'publico', 'clientes'),
    ('chaveiro-metalico',             'publico', 'colaboradores'),
    ('copo-termico-inox-500ml',       'publico', 'colaboradores'),
    ('copo-termico-inox-500ml',       'publico', 'executivos'),
    ('ecobag-algodao-cru',            'publico', 'clientes'),
    ('ecobag-algodao-cru',            'publico', 'jovens'),
    ('kit-boas-vindas-corporativo',   'publico', 'colaboradores'),
    ('kit-boas-vindas-corporativo',   'publico', 'executivos'),
    ('mochila-executiva-notebook',    'publico', 'executivos'),
    ('mochila-executiva-notebook',    'publico', 'jovens'),
    ('pen-drive-metalico-16gb',       'publico', 'colaboradores'),
    ('pen-drive-metalico-16gb',       'publico', 'jovens'),
    ('power-bank-10000mah',           'publico', 'executivos'),
    ('power-bank-10000mah',           'publico', 'jovens'),
    ('squeeze-eco-inox-750ml',        'publico', 'colaboradores'),
    ('squeeze-eco-inox-750ml',        'publico', 'jovens'),
    ('caneca-ceramica-personalizada', 'publico', 'feminino'),
    ('ecobag-algodao-cru',            'publico', 'feminino'),
    ('squeeze-eco-inox-750ml',        'publico', 'feminino'),
    ('agenda-executiva-couro',        'publico', 'feminino'),
    ('chaveiro-metalico',             'publico', 'infantil'),
    ('caneca-ceramica-personalizada', 'publico', 'infantil'),
    ('copo-termico-inox-500ml',       'publico', 'idosos'),
    ('agenda-executiva-couro',        'publico', 'idosos'),
    -- data: campanha sazonal em que o brinde entra
    ('agenda-executiva-couro',        'data', 'ano-novo'),
    ('agenda-executiva-couro',        'data', 'dia-do-cliente'),
    ('camiseta-polo-algodao-premium', 'data', 'dia-do-trabalhador'),
    ('camiseta-polo-algodao-premium', 'data', 'festa-junina'),
    ('caneca-ceramica-personalizada', 'data', 'dia-das-maes'),
    ('caneca-ceramica-personalizada', 'data', 'dia-dos-pais'),
    ('caneca-ceramica-personalizada', 'data', 'natal'),
    ('caneta-metalica-premium',       'data', 'dia-do-cliente'),
    ('caneta-metalica-premium',       'data', 'volta-as-aulas'),
    ('chaveiro-metalico',             'data', 'ano-novo'),
    ('chaveiro-metalico',             'data', 'dia-das-criancas'),
    ('copo-termico-inox-500ml',       'data', 'dia-do-trabalhador'),
    ('copo-termico-inox-500ml',       'data', 'natal'),
    ('ecobag-algodao-cru',            'data', 'black-friday'),
    ('ecobag-algodao-cru',            'data', 'dia-do-cliente'),
    ('kit-boas-vindas-corporativo',   'data', 'ano-novo'),
    ('mochila-executiva-notebook',    'data', 'dia-dos-pais'),
    ('mochila-executiva-notebook',    'data', 'volta-as-aulas'),
    ('pen-drive-metalico-16gb',       'data', 'black-friday'),
    ('pen-drive-metalico-16gb',       'data', 'natal'),
    ('pen-drive-metalico-16gb',       'data', 'volta-as-aulas'),
    ('power-bank-10000mah',           'data', 'black-friday'),
    ('power-bank-10000mah',           'data', 'natal'),
    ('squeeze-eco-inox-750ml',        'data', 'dia-do-trabalhador'),
    ('squeeze-eco-inox-750ml',        'data', 'festa-junina'),
    ('caneca-ceramica-personalizada', 'data', 'dia-da-mulher'),
    ('ecobag-algodao-cru',            'data', 'dia-da-mulher'),
    ('squeeze-eco-inox-750ml',        'data', 'dia-da-mulher'),
    ('chaveiro-metalico',             'data', 'dia-da-mulher'),
    ('caneca-ceramica-personalizada', 'data', 'pascoa'),
    ('chaveiro-metalico',             'data', 'pascoa')
)
insert into public.product_facets (product_id, term_id)
select p.id, t.id
from mapa m
join public.products p on p.slug = m.product_slug and p.deleted_at is null
join public.facet_terms t on t.slug = m.term_slug and t.is_active
join public.facet_axes a on a.id = t.axis_id and a.is_active and a.slug = m.axis_slug
on conflict do nothing;

-- Vitrines de data comemorativa: derivadas do eixo `data` acima.
insert into public.product_commemorative_dates (product_id, date_id)
select pf.product_id, d.id
from public.product_facets pf
join public.facet_terms t on t.id = pf.term_id
join public.facet_axes a on a.id = t.axis_id and a.slug = 'data'
join public.commemorative_dates d on d.slug = t.slug
on conflict do nothing;

-- Itens dos 4 kits publicados. `sort_order` define a ordem exibida em
-- `/kit/<slug>`; `suggested_quantity` vem do minimo vendavel do produto.
with itens (kit_slug, product_slug, sort_order) as (
  values
    ('boas-vindas',          'caneca-ceramica-personalizada', 1),
    ('boas-vindas',          'caneta-metalica-premium',       2),
    ('boas-vindas',          'agenda-executiva-couro',        3),
    ('boas-vindas',          'chaveiro-metalico',             4),
    ('eventos-corporativos', 'ecobag-algodao-cru',            1),
    ('eventos-corporativos', 'squeeze-eco-inox-750ml',        2),
    ('eventos-corporativos', 'caneta-metalica-premium',       3),
    ('eventos-corporativos', 'pen-drive-metalico-16gb',       4),
    ('sustentavel',          'ecobag-algodao-cru',            1),
    ('sustentavel',          'squeeze-eco-inox-750ml',        2),
    ('sustentavel',          'caneca-ceramica-personalizada', 3),
    ('fim-de-ano',           'agenda-executiva-couro',        1),
    ('fim-de-ano',           'copo-termico-inox-500ml',       2),
    ('fim-de-ano',           'caneta-metalica-premium',       3),
    ('fim-de-ano',           'power-bank-10000mah',           4)
)
insert into public.kit_items (kit_id, product_id, sort_order, suggested_quantity)
select k.id, p.id, i.sort_order, p.min_order_quantity
from itens i
join public.kits k on k.slug = i.kit_slug
join public.products p on p.slug = i.product_slug and p.deleted_at is null
on conflict do nothing;

-- `publico/pet` fica sem produto: o catalogo nao tem brinde para animal de
-- estimacao, e vitrine indexada e vazia custa ranking (o oposto do objetivo
-- do eixo). Desativar o termo tira a pagina do hub e do sitemap sem apagar o
-- trabalho de quem criou o eixo — reativar quando entrar o primeiro produto.
update public.facet_terms t
set is_active = false
from public.facet_axes a
where a.id = t.axis_id and a.slug = 'publico' and t.slug = 'pet'
  and not exists (select 1 from public.product_facets pf where pf.term_id = t.id);