# A1: base y usuario de prueba (todo ficticio y local). Lo usa preparar-base.sh; la API la arranca e2e/playwright.config.ts.
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-eco}" PGPASSWORD="${PGPASSWORD:-eco}" PGDATABASE="${PGDATABASE:-e2e}"
export E2E_USUARIO="${E2E_USUARIO:-e2e}" E2E_CLAVE="${E2E_CLAVE:-Clave-E2E-ficticia-1}"
