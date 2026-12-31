#!/bin/bash
# Ensaio de `20261231233000_exclusao_recuperavel_de_produto.sql` num banco DESCARTÁVEL.
#
# Prova (detalhe de cada caso em 2-prova.sql):
#   ANTES da migration: excluir produto pelo gatilho antigo apagava product_images e os objetos do
#     bucket (CASO 1) — é a lacuna;
#   DEPOIS: excluir (deleted_at) mantém fotos (CASO 2) e objetos (CASO 3); restaurar devolve tudo
#     (CASO 4); anon não vê foto de produto excluído e volta a ver após restaurar (CASO 5);
#     apagar foto à mão ainda apaga o objeto (CASO 6); storage_purge_orphans não apaga a foto
#     guardada e continua apagando órfão de verdade (CASO 7);
#   e a volta (volta.sql) recria o gatilho antigo, e reaplicar a migration o remove de novo.
#
# Uso (na raiz do repositório):
#   pg-descartavel subir --imagem postgres:17 --nome ensaio-exclusao-recuperavel --horas 1
#   scripts/sql/ensaio-exclusao-recuperavel/rodar.sh
#   pg-descartavel apagar ensaio-exclusao-recuperavel
#
# O schema `storage` mínimo é recortado em 1-base.sql (com o gatilho protect_objects_delete que
# a plataforma Supabase impõe desde 16/08/2026). Nada aqui toca produção: o ensaio só lê
# arquivos deste repositório.
set -euo pipefail

NOME="${PGD_NOME:-ensaio-exclusao-recuperavel}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$DIR/../../.." && pwd)"
MIG_DIR="$RAIZ/supabase/migrations"
MIG="20261231233000_exclusao_recuperavel_de_produto.sql"
VOLTA="$DIR/volta.sql"

# O banco roda dentro de um contêiner: o caminho do arquivo tem de existir lá dentro, então
# cada script é copiado antes de rodar. Rodar por `-f -` faria o psql procurar o arquivo no
# próprio contêiner, onde ele não está.
enviar() { "${PGD_DOCKER:-/usr/bin/docker}" cp "$1" "$NOME:/tmp/ensaio.sql" >/dev/null 2>&1; }
rodar_sql() { enviar "$1"; pg-descartavel psql "$NOME" -v ON_ERROR_STOP=1 -q -f /tmp/ensaio.sql 2>&1 >/dev/null; }
# :'prova_antes' precisa existir sempre; sem -v, o psql substitui por vazio.
rodar_prova() {
  { echo "set ensaio.prova_antes = '${PGD_ANTES:-0}';"; cat "$DIR/$1"; } > "$DIR/.prova-ensaio.sql"
  enviar "$DIR/.prova-ensaio.sql"
  pg-descartavel psql "$NOME" -v ON_ERROR_STOP=1 -q -f /tmp/ensaio.sql 2>&1 >/dev/null || { echo "ok: $1 falhou (psql)"; exit 1; }
}
conta() { pg-descartavel psql "$NOME" -tA -c "$1"; }
gatilho() { conta "select count(*) from pg_trigger where tgname = 'trg_products_soft_delete_cascade_images' and not tgisinternal"; }
funcao()  { conta "select count(*) from pg_proc where proname = 'products_soft_delete_cascade_images'"; }
zerar() {
  pg-descartavel psql "$NOME" -q -c "DROP SCHEMA public CASCADE; DROP SCHEMA IF EXISTS storage CASCADE; DROP SCHEMA IF EXISTS auth CASCADE; CREATE SCHEMA public;" 2>&1 >/dev/null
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
exigir 1 "$(gatilho)" "base recria o gatilho antigo (antes da migration)"
exigir 1 "$(funcao)" "base recria a função antiga"
PGD_ANTES=1 rodar_prova 2-prova.sql   # só o bloco ANTES (CASO 1)

rodar_sql "$MIG_DIR/$MIG"
exigir 0 "$(gatilho)" "migration remove o gatilho da cascata"
exigir 0 "$(funcao)" "migration remove a função da cascata"
rodar_prova 2-prova.sql                     # só os blocos DEPOIS (CASOS 2..7)

rodar_sql "$VOLTA"
exigir 1 "$(gatilho)" "volta recria o gatilho antigo"
exigir 1 "$(funcao)" "volta recria a função antiga"
PGD_ANTES=1 rodar_prova 2-prova.sql   # com o gatilho de volta, o CASO 1 volta a provar o antigo

rodar_sql "$MIG_DIR/$MIG"
exigir 0 "$(gatilho)" "reaplicação depois da volta remove o gatilho de novo"
exigir 0 "$(funcao)" "reaplicação depois da volta remove a função de novo"
rodar_prova 2-prova.sql

rm -f "$DIR/.prova-ensaio.sql"
echo "ENSAIO OK: gatilho antigo apagava; migration preserva fotos e objetos; volta e reaplicação funcionam"
