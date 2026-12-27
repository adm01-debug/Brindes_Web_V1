#!/bin/bash
# Ensaio de `20261226235000_salvar_produto_com_faixas.sql` num banco DESCARTÁVEL.
#
# Prova (detalhe de cada caso em 2-prova.sql):
#   1. a migration pode ser aplicada duas vezes, a volta existe e funciona, e a
#      reaplicação depois da volta também passa;
#   2. uma falha no meio da gravação (faixas sobrepostas recusadas pela trigger do
#      banco) NÃO apaga as faixas que o produto já tinha — nem grava metade do
#      produto. Com o caminho antigo (vários pedidos separados), o DELETE das
#      faixas já tinha acontecido quando o INSERT falhava.
#
# Uso (na raiz do repositório):
#   pg-descartavel subir --imagem postgres:17 --nome ensaio-salvar-produto --horas 1
#   scripts/sql/ensaio-salvar-produto/rodar.sh
#   pg-descartavel apagar ensaio-salvar-produto
#
# O schema `auth`, os papéis `anon`/`authenticated` e as tabelas são recortados
# das migrations do repositório em 1-base.sql (cada bloco cita o arquivo de
# origem; o que ficou de fora está no corpo da PR): num Postgres limpo quem os
# cria é o Supabase. RLS fica LIGADA, com as policies reais, porque um dos casos
# roda como `authenticated` (dono, outro vendedor e administrador).
#
# A volta é `volta.sql`, nesta mesma pasta — NÃO é migração: ficava em
# supabase/migrations com número seguinte e, ao aplicar as pendentes, criaria a
# função e a apagaria logo depois.
#
# Nada aqui toca produção — o ensaio só lê arquivos deste repositório.
set -euo pipefail

NOME="${PGD_NOME:-ensaio-salvar-produto}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$DIR/../../.." && pwd)"
MIG_DIR="$RAIZ/supabase/migrations"
MIG="20261226235000_salvar_produto_com_faixas.sql"
VOLTA="$DIR/volta.sql"

# A saída do psql (tags de comando, SELECTs) some; NOTICE (o que cada caso
# provou) e ERROR (com contexto) continuam aparecendo.
rodar_sql() { pg-descartavel psql "$NOME" -v ON_ERROR_STOP=1 -q -f - < "$1" 2>&1 >/dev/null; }
funcoes() { pg-descartavel psql "$NOME" -tA -c "select count(*) from pg_proc where proname = 'save_product_with_tiers'"; }
zerar() {
  pg-descartavel psql "$NOME" -q -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE;" >/dev/null
  rodar_sql "$DIR/1-base.sql"
}

exigir() { # exigir <esperado> <recebido> <texto>
  if [ "$1" != "$2" ]; then
    echo "FALHOU: $3 (esperado $1, veio $2)"
    exit 1
  fi
  echo "ok: $3"
}

zerar
for passo in "$MIG 1a" "$MIG 2a"; do
  arquivo="${passo% *}"; rotulo="${passo#* }"
  rodar_sql "$MIG_DIR/$arquivo"
  exigir 1 "$(funcoes)" "aplicação $rotulo"
done
rodar_sql "$DIR/2-prova.sql"
rodar_sql "$VOLTA"
exigir 0 "$(funcoes)" "volta remove a função"
rodar_sql "$MIG_DIR/$MIG"
exigir 1 "$(funcoes)" "reaplicação depois da volta"
rodar_sql "$DIR/2-prova.sql"

echo "ENSAIO OK: aplicada duas vezes, volta, reaplicação e prova de atomicidade"
