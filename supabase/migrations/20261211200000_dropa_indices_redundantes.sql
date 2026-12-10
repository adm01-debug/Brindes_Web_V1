-- Quatro pares de indices identicos medidos em producao (11/12/2026) com
-- pg_get_indexdef. Cada par custa escrita extra em toda linha inserida e mais
-- um caminho na escolha do planejador, sem cobrir nenhuma consulta a mais.
--
--   companies_owner_id_key  UNIQUE (owner_id)          x idx_companies_owner (owner_id)
--   uq_categories_slug_lower UNIQUE (lower(slug))      x categories_slug_lower_uniq UNIQUE (lower(slug))
--   uq_product_price_tiers_product_min UNIQUE (product_id, min_qty)
--                                                       x idx_product_price_tiers_product_qty (product_id, min_qty)
--   idx_product_facets_term (term_id, product_id)      x idx_product_facets_term_product (term_id, product_id)
--
-- Derruba sempre o membro nao-UNIQUE ou o duplicado posterior, preservando a
-- garantia de unicidade e o indice que cobre a consulta existente.

-- UNIQUE em (owner_id) continua garantindo a unicidade; o comum so duplica.
DROP INDEX IF EXISTS public.idx_companies_owner;

-- Os dois sao UNIQUE em lower(slug); fica o mais antigo.
DROP INDEX IF EXISTS public.categories_slug_lower_uniq;

-- UNIQUE em (product_id, min_qty) continua garantindo a unicidade.
DROP INDEX IF EXISTS public.idx_product_price_tiers_product_qty;

-- `product_facets_pkey` UNIQUE (product_id, term_id) cobre as consultas por
-- product_id; a busca por term_id usa idx_product_facets_term, que fica.
DROP INDEX IF EXISTS public.idx_product_facets_term_product;
