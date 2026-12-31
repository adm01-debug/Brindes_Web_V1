#!/bin/bash
# Ensaio da migration 20270101090000_series_diarias_fuso_brasilia.sql num banco DESCARTÁVEL.
# Prova: com o banco em UTC (como produção), lead e visita de 24/12 22h de Brasília
# (25/12 01:00 UTC) caem no dia 24 nas quatro séries (empresa e admin).
# Uso: pg-descartavel subir --imagem postgres:17 --nome ensaio-series-fuso --horas 1
#      scripts/sql/ensaio-series-fuso/rodar.sh
#      pg-descartavel apagar ensaio-series-fuso
set -euo pipefail
NOME="${PGD_NOME:-ensaio-series-fuso}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(cd "$DIR/../../.." && pwd)"
MIG="$RAIZ/supabase/migrations/20270101090000_series_diarias_fuso_brasilia.sql"
rodar_sql() { pg-descartavel psql "$NOME" -v ON_ERROR_STOP=1 -q -f - < "$1" 2>&1 >/dev/null; }
zerar() {
  pg-descartavel psql "$NOME" -q -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" >/dev/null
  rodar_sql "$DIR/1-base.sql"
}
zerar
rodar_sql "$MIG"
rodar_sql "$DIR/2-prova.sql"
