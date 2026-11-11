#!/usr/bin/env bash
# Revisa el repo antes de un push: claves, contraseñas, config.php y archivos que no deben subirse.
# Uso: tools/escanear-secretos.sh   (sale con código 1 si encuentra algo)
cd "$(dirname "$0")/.." || exit 2
fallo=0
avisar() { echo "✗ $1"; fallo=1; }
git ls-files | grep -E '(^|/)config/config\.php$|(^|/)\.env($|\.(local|production|development))|\.sql\.gz$|\.bak$|\.dump$|backup' && avisar "archivo prohibido en el índice"
# Única excepción: los íconos de la marca (apps/web/public/marca/), que no tienen datos de nadie
git ls-files | grep -iE '\.(png|jpe?g|gif|pdf|dcm|docx?|xlsx?|mp4|zip)$' | grep -v '^apps/web/public/marca/' && avisar "binarios (podrían ser de pacientes)"
patrones='sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xkeysib-[a-f0-9]{20,}|xsmtpsib-[a-f0-9]{20,}|0x4AAA[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|define\(\s*["'"'"'](DB_PASS|DB_PASSWORD|SMTP_PASS)["'"'"']\s*,\s*["'"'"'][^"'"'"']+'
git ls-files -z | xargs -0 grep -nIPH "$patrones" 2>/dev/null && avisar "posible clave en el código"
git ls-files -z | xargs -0 grep -nIPH '(\$|["\x27])(password|passwd|pass|secret|api_?key|apikey|token)["\x27]?\s*(=>|=)\s*["\x27][A-Za-z0-9_+/=.@!#$%-]{10,}["\x27]' 2>/dev/null \
  | grep -viE "csrf|placeholder|_POST|_GET|name=|autocomplete|nonce|token_tipo" && avisar "posible contraseña escrita"
git ls-files -z -- '*.sql' | xargs -0 -r grep -nIiPH 'INSERT INTO\s+\x60?(pacientes|citas|pacs_|evaluaciones|legal_documents_signed|certificados|recetas|admin_users)' && avisar "SQL con datos de pacientes o usuarios"
[ $fallo = 0 ] && echo "✓ Sin secretos ni datos sensibles"
exit $fallo
