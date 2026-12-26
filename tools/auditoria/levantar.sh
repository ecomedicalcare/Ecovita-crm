#!/usr/bin/env bash
# Levanta Ecognia en local para los auditores, con datos FICTICIOS (docs/auditoria/README.md):
# base de prueba recreada (npm run e2e:base), API compilada en :4000, web compilada en :5173 (proxy /api) y datos de muestra.
# Requiere npm run build antes. Para apagar: bash tools/auditoria/levantar.sh --apagar
set -euo pipefail
cd "$(dirname "$0")/../.."
LOG="${AUDIT_LOG:-${TMPDIR:-/tmp}/ecognia-auditoria}"; mkdir -p "$LOG"
# Apaga solo lo que levantó este script (PID guardados); nunca «pkill -f», que también mata a quien lo llama
apagar() {
  for f in "$LOG"/*.pid; do
    [ -f "$f" ] || continue
    p=$(cat "$f"); rm -f "$f"
    # solo si ese PID encabeza su propia sesión (la que creó setsid) y no es la nuestra
    if [ -n "$p" ] && [ "$(ps -o sid= -p "$p" 2>/dev/null | tr -d ' ')" = "$p" ] && [ "$p" != "$(ps -o sid= -p $$ | tr -d ' ')" ]; then kill -- -"$p" 2>/dev/null || true; fi
  done
  return 0
}
if [ "${1:-}" = "--apagar" ]; then apagar; echo "✓ Apagado"; exit 0; fi
apagar
source e2e/entorno.sh
export DB_HOST=127.0.0.1 DB_NAME=no_se_usa DB_USER=no_se_usa DB_PASSWORD='' COOKIE_SECURE=false NEXT_TELEMETRY_DISABLED=1 \
  JWT_ACCESS_SECRET="${JWT_ACCESS_SECRET:-e2e-acceso-ficticio-solo-para-pruebas-0123456789}" \
  JWT_REFRESH_SECRET="${JWT_REFRESH_SECRET:-e2e-renovacion-ficticia-solo-para-pruebas-012345}" \
  CORS_ORIGINS=http://localhost:5173 APP_URL=http://localhost:5173 \
  ANTHROPIC_BASE_URL=http://127.0.0.1:4600 META_GRAPH_URL=http://127.0.0.1:4800 META_INSTAGRAM_URL=http://127.0.0.1:4800 GOOGLE_CLIENT_ID=e2e-google-ficticio GOOGLE_CLIENT_SECRET=e2e-ficticio MICROSOFT_CLIENT_ID=e2e-microsoft-ficticio \
  MICROSOFT_CLIENT_SECRET=e2e-ficticio MICROSOFT_TENANT=00000000-0000-0000-0000-0000000000e2
[ "${SIN_BASE:-}" = "1" ] || bash e2e/preparar-base.sh
# Cada servidor en su propia sesión (setsid) y escribe su PID desde adentro: así --apagar mata su grupo y nada más
(cd apps/api && LOG="$LOG" setsid sh -c 'echo $$ > "$LOG/api.pid"; exec node server.js' < /dev/null > "$LOG/api.log" 2>&1 &)
(cd apps/web && LOG="$LOG" setsid sh -c 'echo $$ > "$LOG/web.pid"; exec npx vite preview --port 5173 --strictPort' < /dev/null > "$LOG/web.log" 2>&1 &)
for i in $(seq 60); do curl -sf localhost:4000/api/health >/dev/null && curl -sf localhost:5173/login >/dev/null && break; sleep 1; done
curl -sf localhost:4000/api/health >/dev/null || { echo "✗ La API no arrancó: $LOG/api.log"; exit 1; }
[ "${SIN_BASE:-}" = "1" ] || node tools/auditoria/sembrar-demo.mjs
echo "✓ Ecognia en http://localhost:5173 · usuario $E2E_USUARIO (ficticio) · registros en $LOG"
