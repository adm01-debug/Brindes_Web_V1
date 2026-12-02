-- Desempata a ordem dos eixos de faceta.
--
-- O eixo "tipo" foi adicionado por uma migration POSTERIOR já com
-- `sort_order = 40`, valor que o eixo "data" já usava. Com dois eixos no mesmo
-- sort_order e as consultas ordenando só por ele, a ordem dos filtros na busca
-- e no formulário de produto ficava indefinida — o Postgres devolve na ordem
-- que quiser, e ela pode mudar entre execuções. Para quem usa o portal, é um
-- filtro que troca de lugar sem motivo.
--
-- Aqui o dado é corrigido; nas consultas foi adicionado `slug` como critério de
-- desempate, para a ordem ser determinística mesmo que um eixo novo volte a
-- repetir o valor.

UPDATE public.facet_axes SET sort_order = 50 WHERE slug = 'tipo' AND sort_order = 40;
