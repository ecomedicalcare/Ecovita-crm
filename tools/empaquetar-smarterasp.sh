#!/usr/bin/env bash
# Arma el zip para subir por FTP a UN subdominio de SmarterASP (web + API en el mismo sitio iisnode).
# Uso: tools/empaquetar-smarterasp.sh        → deploy/ecovita-crm-smarterasp.zip
set -euo pipefail
cd "$(dirname "$0")/.."

export NEXT_TELEMETRY_DISABLED=1
export VITE_API_URL=""   # misma URL: la SPA llama a /api en el mismo subdominio

npm run build -w @ecovita/shared
npm run build -w @ecovita/web
npm run build -w @ecovita/api

SALIDA=deploy/sitio
rm -rf deploy
mkdir -p "$SALIDA"

# Next standalone: server + node_modules mínimos (la ruta interna repite apps/api por el monorepo)
cp -r apps/api/.next/standalone/. "$SALIDA/"
mv "$SALIDA/apps/api/.next" "$SALIDA/.next"
mkdir -p "$SALIDA/.next/static"
cp -r apps/api/.next/static/. "$SALIDA/.next/static/"
rm -rf "$SALIDA/apps"

# SPA compilada como archivos públicos (sin su web.config de sitio estático)
mkdir -p "$SALIDA/public"
cp -r apps/web/dist/. "$SALIDA/public/"
rm -f "$SALIDA/public/web.config"

# Arranque y configuración para iisnode
cp tools/iisnode-server.js "$SALIDA/server.js"
cp tools/iisnode-web.config "$SALIDA/web.config"
rm -f "$SALIDA"/.env*  # por si acaso: los secretos van en el panel, nunca en el zip

# Marca de versión: el flujo de GitHub la sube al FINAL para que iisnode reinicie la app con todo ya copiado.
echo "$(cat "$SALIDA/.next/BUILD_ID") $(date -u +%Y-%m-%dT%H:%M:%SZ)" > deploy/reinicio.txt
cp deploy/reinicio.txt "$SALIDA/reinicio.txt"  # va en el zip para la subida manual

(cd "$SALIDA" && zip -qr ../ecovita-crm-smarterasp.zip .)
echo "✓ deploy/ecovita-crm-smarterasp.zip ($(du -h deploy/ecovita-crm-smarterasp.zip | cut -f1))"
