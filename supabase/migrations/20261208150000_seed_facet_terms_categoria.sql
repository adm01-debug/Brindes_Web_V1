-- Semeia o eixo `categoria` da taxonomia multi-eixo.
--
-- Medido em 08/12/2026: `facet_axes` tem 5 eixos, mas o eixo `categoria`
-- estava com 0 termos ativos, enquanto os outros quatro (evento, publico,
-- data, tipo) tinham 8, 8, 12 e 12. Consequencias:
--
--  - `product_facets` nunca guardava categoria, entao a navegacao cruzada da
--    pagina de produto (`src/components/product-facet-links.tsx`) nunca
--    mostrava "Categoria" -- so os eixos que foram semeados;
--  - o painel de filtros de `/buscar` (`src/routes/buscar.tsx`) listava o
--    grupo `categoria` vazio;
--  - `facet_term_counts('categoria')` nao devolvia nenhuma categoria.
--
-- Os termos espelham `categories` (mesmo slug e nome) porque a vitrine de
-- categoria ja existe e e a rota real: `/categorias` lista as categorias e
-- `/categoria/<slug>` mostra os produtos (`src/routes/categoria.$slug.tsx`).
-- Espelhar o slug mantem `/categoria/<slug-do-termo>` funcionando, sem criar
-- uma segunda URL para o mesmo conteudo.
--
-- Idempotente: casa por (axis_id, slug). Roda de novo sem duplicar nem
-- sobrescrever nome editado a mao depois (o `update` so roda quando o termo
-- ainda nao existe).

with eixo as (
  select id from public.facet_axes where slug = 'categoria'
)
insert into public.facet_terms (axis_id, slug, name, description, sort_order, is_active)
select e.id, c.slug, c.name, c.description, c.sort_order, true
from eixo e
join public.categories c on c.is_active
on conflict (axis_id, slug) do nothing;

-- Liga cada produto aprovado ao termo da sua categoria.
insert into public.product_facets (product_id, term_id)
select p.id, t.id
from public.products p
join public.categories c on c.id = p.category_id and c.is_active
join public.facet_axes a on a.slug = 'categoria'
join public.facet_terms t on t.axis_id = a.id and t.slug = c.slug and t.is_active
where p.moderation_status = 'approved' and p.deleted_at is null
on conflict do nothing;
