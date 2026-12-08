-- Fecha a busca semântica.
--
-- A migration 20260802120917 criou `product_embeddings`, o índice HNSW e a RPC
-- `match_products`, mas nada gerava o embedding: a tabela nasceu vazia. O código
-- que a consumia chamava `search_products` (textual) apesar do nome, então o
-- índice nunca foi usado.
--
-- Aqui só falta o que o schema original não tinha para o reindexador funcionar:
--
-- 1. `product_id` era NOT NULL, mas sem UNIQUE: dois reindexamentos gravariam
--    duas linhas para o mesmo produto, e o `upsert(onConflict: "product_id")`
--    do cliente falharia com "no unique or exclusion constraint matching".
-- 2. Trigger de `updated_at`, para saber quando o vetor ficou velho.
--
-- A geração do vetor fica no runtime (src/lib/embeddings.ts): é lá que o texto
-- do produto já está disponível e onde a troca por um modelo real acontece sem
-- mexer no banco.

-- 1. Um embedding por produto (idempotente: só cria se ainda não existir).
--
-- A guarda olha a coluna, não a existência de QUALQUER constraint `u`/`p`: a
-- tabela já tem `product_embeddings_pkey (id)`, então uma guarda genérica dava
-- "já existe único" e pulava o bloco — o `upsert(onConflict: "product_id")` do
-- reindexador seguia falhando com `42P10`. Provado em produção.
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
    -- Mantém a linha mais recente de cada produto antes de criar a restrição.
    delete from public.product_embeddings pe
    using public.product_embeddings dup
    where pe.product_id = dup.product_id
      and pe.updated_at < dup.updated_at;

    alter table public.product_embeddings
      add constraint product_embeddings_product_id_key unique (product_id);
  end if;
end $$;

-- 2. `updated_at` automático.
create or replace function public.set_product_embeddings_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_product_embeddings_updated_at on public.product_embeddings;

create trigger trg_product_embeddings_updated_at
before update on public.product_embeddings
for each row
execute function public.set_product_embeddings_updated_at();

-- 3. Reindexação só por service_role (o reindexador é server-side). O GRANT de
--    ALL já existe desde a 20260802120917; mantido explícito para leitura.
grant select on public.product_embeddings to anon, authenticated;
