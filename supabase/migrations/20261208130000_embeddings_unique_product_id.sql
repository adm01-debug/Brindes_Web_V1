-- Fecha o `42P10` do reindexador de embeddings em producao.
--
-- A migration 20261206210000 tinha a intencao certa, mas a guarda dela
-- (`not exists (contype in ('u','p'))`) encontrava a primary key
-- `product_embeddings_pkey (id)` e concluia que a unicidade ja existia. Em
-- producao o `UNIQUE (product_id)` nunca foi criado: medido em 08/12/2026,
-- nenhum indice unico cobre `product_id` -- so `product_embeddings_pkey (id)`
-- e o HNSW de `embedding`. Resultado: todo
-- `upsert(..., { onConflict: "product_id" })`
-- (`src/routes/api/public/hooks/embeddings.ts:124`,
-- `src/lib/vector-search.functions.ts:159`) falha com "there is no unique or
-- exclusion constraint matching the ON CONFLICT specification", entao
-- reindexar quebra e produto novo nunca entra na busca vetorial.
--
-- Aqui a unicidade e checada pela COLUNA, nao por "existe alguma constraint
-- unica", e o indice e criado sobre `product_id` apenas.

do $$
begin
  if exists (
    select 1
    from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indrelid = 'public.product_embeddings'::regclass
      and i.indisunique
      and i.indnatts = 1
      and a.attname = 'product_id'
  ) then
    raise notice 'product_embeddings ja tem indice unico em product_id; nada a fazer';
    return;
  end if;

  -- Fica uma linha por produto: a mais recente. `row_number` e usado em vez de
  -- comparacao de tupla para o caso de `updated_at`/`created_at` nulos.
  delete from public.product_embeddings pe
  using (
    select id,
           row_number() over (
             partition by product_id
             order by coalesce(updated_at, created_at) desc nulls last, id
           ) as rn
    from public.product_embeddings
  ) ranked
  where pe.id = ranked.id
    and ranked.rn > 1;

  alter table public.product_embeddings
    add constraint product_embeddings_product_id_key unique (product_id);
end $$;

-- Guarda: falha alto se a unicidade nao ficou de pe.
do $$
begin
  if not exists (
    select 1
    from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indrelid = 'public.product_embeddings'::regclass
      and i.indisunique
      and i.indnatts = 1
      and a.attname = 'product_id'
  ) then
    raise exception 'UNIQUE (product_id) ausente em product_embeddings apos a migration';
  end if;
end $$;
