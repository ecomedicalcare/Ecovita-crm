#!/usr/bin/env bash
# Ensayo del corte del 30-dic (docs/guia-corte-30dic.md) con datos FICTICIOS y una base local. Nunca toca producción.
# Imita lo de SmarterASP: «ensayo_ecotest» (dueño r_ecotest) se copia con pg_dump/pg_restore a «ensayo_ecognia»
# (dueño r_ecognia, otro usuario), se vacía la copia y se comprueba que el original quedó igual.
# Uso: PGHOST=127.0.0.1 PGUSER=eco PGPASSWORD=eco bash tools/limpiar/ensayo-corte.sh   (PGUSER = superusuario local)
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGOPTIONS="--client-min-messages=warning"
ADMIN=(psql -qtA -v ON_ERROR_STOP=1 -U "${PGUSER:-eco}" -d postgres)
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
paso() { printf '\n== %s\n' "$*"; }
como() { local u=$1; shift; PGUSER="$u" PGPASSWORD=ensayo "$@"; }
cuenta() { como "$1" psql -qtA -d "$2" -c "SELECT count(*) FROM $3"; }

paso "1. Base de prueba original (ensayo_ecotest) con migraciones y semilla ficticia"
for r in r_ecotest r_ecognia; do
  "${ADMIN[@]}" -c "DROP DATABASE IF EXISTS ensayo_${r#r_}" -c "DROP ROLE IF EXISTS $r" -c "CREATE ROLE $r LOGIN PASSWORD 'ensayo'"
  "${ADMIN[@]}" -c "CREATE DATABASE ensayo_${r#r_} OWNER $r"
done
for f in sql/pg/[0-9][0-9][0-9]-*.sql; do como r_ecotest psql -q -v ON_ERROR_STOP=1 -d ensayo_ecotest -f "$f" >/dev/null; done
HASH=$(cd apps/api && node -e "console.log(require('bcryptjs').hashSync('Clave-ensayo-ficticia-1', 10))")
como r_ecotest psql -q -v ON_ERROR_STOP=1 -v hash="$HASH" -d ensayo_ecotest -f e2e/semilla.sql
como r_ecotest psql -q -v ON_ERROR_STOP=1 -d ensayo_ecotest -f tools/limpiar/ensayo-datos.sql
echo "ok: $(ls sql/pg/[0-9][0-9][0-9]-*.sql | wc -l) migraciones"

paso "2. Respaldo (pg_dump -Fc) de la original, como lo hará Carlos"
como r_ecotest pg_dump -Fc -d ensayo_ecotest -f "$TMP/respaldo.dump"
echo "ok: $(du -h "$TMP/respaldo.dump" | cut -f1)"

paso "3. Copia a la base nueva con su propio usuario (pg_restore --no-owner --no-acl)"
como r_ecognia pg_restore --no-owner --no-acl --no-comments --exit-on-error -d ensayo_ecognia "$TMP/respaldo.dump"
echo ok

paso "4. Comprobación: la copia tiene las mismas filas que la original, tabla por tabla"
LISTA="SELECT table_schema||'.'||table_name FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1"
dif=0
for t in $(como r_ecotest psql -qtA -d ensayo_ecotest -c "$LISTA"); do
  a=$(cuenta r_ecotest ensayo_ecotest "$t"); b=$(cuenta r_ecognia ensayo_ecognia "$t")
  [ "$a" = "$b" ] || { echo "  distinta: $t ($a ≠ $b)"; dif=1; }
done
[ $dif = 0 ] && echo "ok: todas iguales" || { echo "✗ la copia no es igual"; exit 1; }
PAC=$(cuenta r_ecotest ensayo_ecotest clinico.pacientes)

paso "5. El vaciado se NIEGA a correr sobre la original (…_ecotest)"
if como r_ecotest env PGDATABASE=ensayo_ecotest node tools/limpiar-datos.mjs --ejecutar --respaldo "$TMP/respaldo.dump" --confirmo "VACIAR ensayo_ecotest" >"$TMP/neg.txt" 2>&1; then
  echo "✗ corrió sobre la original"; exit 1; fi
grep -q "base de respaldo del corte" "$TMP/neg.txt" && echo "ok: se negó ($(grep '✗' "$TMP/neg.txt"))"

paso "6. Vaciado de la copia (…_ecognia)"
como r_ecognia env PGDATABASE=ensayo_ecognia ARCHIVOS_DIR="$TMP/archivos" node tools/limpiar-datos.mjs --ejecutar --respaldo "$TMP/respaldo.dump" --confirmo "VACIAR ensayo_ecognia" | tail -1

paso "7. Comprobaciones después del vaciado"
QUEDA=$(cuenta r_ecognia ensayo_ecognia clinico.pacientes)
[ "$QUEDA" = "$PAC" ] && echo "ok: pacientes en la copia = $QUEDA (iguales a la original)" || { echo "✗ pacientes $QUEDA ≠ $PAC"; exit 1; }
como r_ecognia env PGDATABASE=ensayo_ecognia node tools/limpiar/comprobar-corte.mjs
ORIG=$(cuenta r_ecotest ensayo_ecotest agenda.citas)
[ "$ORIG" -gt 0 ] && echo "ok: la original sigue intacta (citas: $ORIG)" || { echo "✗ la original perdió datos"; exit 1; }

paso "8. Volver atrás = apuntar PGDATABASE a la original: sigue respondiendo con todo"
cuenta r_ecotest ensayo_ecotest clinico.pacientes >/dev/null && echo "ok"
printf '\n✓ Ensayo completo\n'
