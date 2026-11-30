#!/usr/bin/env bash
# A1 (docs/plan-pruebas.md): base PostgreSQL de prueba con todas las migraciones y la semilla ficticia.
# Uso: bash e2e/preparar-base.sh (toma PG* y E2E_CLAVE de e2e/entorno.sh si no vienen puestos). BORRA y recrea la base $PGDATABASE.
set -euo pipefail
export PGOPTIONS="${PGOPTIONS:---client-min-messages=warning}"
cd "$(dirname "$0")/.."
source e2e/entorno.sh
psql -q -v ON_ERROR_STOP=1 -d postgres -c "DROP DATABASE IF EXISTS \"$PGDATABASE\"" -c "CREATE DATABASE \"$PGDATABASE\""
for f in sql/pg/[0-9][0-9][0-9]-*.sql; do psql -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null; done
HASH=$(cd apps/api && E2E_CLAVE="$E2E_CLAVE" node -e "console.log(require('bcryptjs').hashSync(process.env.E2E_CLAVE, 10))")
psql -q -v ON_ERROR_STOP=1 -v hash="$HASH" -f e2e/semilla.sql
echo "✓ Base $PGDATABASE lista ($(ls sql/pg/[0-9][0-9][0-9]-*.sql | wc -l) migraciones + semilla ficticia)"
