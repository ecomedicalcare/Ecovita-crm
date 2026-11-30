#!/usr/bin/env bash
# Levanta Ecognia en local para los auditores, con datos FICTICIOS (docs/auditoria/README.md):
# base de prueba recreada (npm run e2e:base), API compilada en :4000, web compilada en :5173 (proxy /api) y datos de muestra.
# Requiere npm run build antes. Para apagar: bash tools/auditoria/levantar.sh --apagar
set -euo pipefail
cd "$(dirname "$0")/../.."
LOG="${AUDIT_LOG:-${TMPDIR:-/tmp}/ecognia-auditoria}"; mkdir -p "$LOG"
apagar() { pkill -f "node server.js" 2>/dev/null || true; pkill -f "vite preview --port 5173" 2>/dev/null || true; }
if [ "${1:-}" = "--apagar" ]; then apagar; echo "✓ Apagado"; exit 0; fi
apagar
source e2e/entorno.sh
export DB_HOST=127.0.0.1 DB_NAME=no_se_usa DB_USER=no_se_usa DB_PASSWORD='' COOKIE_SECURE=false NEXT_TELEMETRY_DISABLED=1 \
  JWT_ACCESS_SECRET="${JWT_ACCESS_SECRET:-e2e-acceso-ficticio-solo-para-pruebas-0123456789}" \
  JWT_REFRESH_SECRET="${JWT_REFRESH_SECRET:-e2e-renovacion-ficticia-solo-para-pruebas-012345}" \
  CORS_ORIGINS=http://localhost:5173 APP_URL=http://localhost:5173
[ "${SIN_BASE:-}" = "1" ] || bash e2e/preparar-base.sh
(cd apps/api && nohup node server.js > "$LOG/api.log" 2>&1 &)
(cd apps/web && nohup npx vite preview --port 5173 --strictPort > "$LOG/web.log" 2>&1 &)
for i in $(seq 60); do curl -sf localhost:4000/api/health >/dev/null && curl -sf localhost:5173/login >/dev/null && break; sleep 1; done
curl -sf localhost:4000/api/health >/dev/null || { echo "✗ La API no arrancó: $LOG/api.log"; exit 1; }
[ "${SIN_BASE:-}" = "1" ] || node tools/auditoria/sembrar-demo.mjs
echo "✓ Ecognia en http://localhost:5173 · usuario $E2E_USUARIO (ficticio) · registros en $LOG"
