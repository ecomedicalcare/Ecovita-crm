#!/usr/bin/env bash
# pacs-d6a · prepara el servidor del visor en la nube (Hetzner, Ubuntu 24.04) en un solo comando, como root:
#   git clone … && cd ecovita-crm/tools/pacs-nube && bash instalar.sh
# Instala Docker y las actualizaciones de seguridad automáticas, cierra el SSH con contraseña, crea las claves
# (.env y llaves/maestra.key), programa la copia nocturna del índice y arranca todo con el túnel de Cloudflare.
# Se puede volver a correr: no pisa claves que ya existan.
set -euo pipefail
cd "$(dirname "$0")"

[ "$(id -u)" = 0 ] || { echo "Córrelo como root (sudo bash instalar.sh)."; exit 1; }

echo "== 1/6 Sistema: Docker y actualizaciones de seguridad automáticas"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl unattended-upgrades openssl >/dev/null
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh >/dev/null; fi
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null
systemctl enable --now docker >/dev/null

echo "== 2/6 SSH solo con llave (sin contraseña)"
if ls /root/.ssh/authorized_keys >/dev/null 2>&1 && [ -s /root/.ssh/authorized_keys ]; then
  printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/10-ecognia.conf
  systemctl reload ssh || systemctl reload sshd || true
else
  echo "   AVISO: no hay llave SSH en /root/.ssh/authorized_keys; no cierro la contraseña para no dejarte fuera."
fi

echo "== 3/6 Claves"
mkdir -p llaves && chmod 700 llaves
if [ ! -s llaves/maestra.key ]; then
  openssl rand -base64 -out llaves/maestra.key 32
  chmod 400 llaves/maestra.key
  NUEVA_MAESTRA=1
fi
if [ ! -s .env ]; then
  pedir() { local v; read -r -p "   $1: " v; printf '%s' "$v"; }
  echo "   Datos de Cloudflare (guía d6-0). Se guardan solo en este servidor, en .env."
  ECOGNIA_URL=$(pedir "Dirección de Ecognia (https://…, sin barra al final)")
  R2_ENDPOINT=$(pedir "Endpoint S3 de R2 (https://<cuenta>.r2.cloudflarestorage.com)")
  R2_CUBETA=$(pedir "Nombre de la cubeta de R2")
  R2_ACCESO=$(pedir "Access Key ID de R2 (solo para esa cubeta)")
  R2_SECRETO=$(pedir "Secret Access Key de R2")
  TUNEL_TOKEN=$(pedir "Token del túnel de Cloudflare")
  umask 077
  cat > .env <<EOF
# Creado por instalar.sh el $(date -u +%F). Nunca lo subas a GitHub.
ECOGNIA_URL=${ECOGNIA_URL%/}
R2_ENDPOINT=${R2_ENDPOINT%/}
R2_CUBETA=$R2_CUBETA
R2_ACCESO=$R2_ACCESO
R2_SECRETO=$R2_SECRETO
TUNEL_TOKEN=$TUNEL_TOKEN
PG_CLAVE=$(openssl rand -hex 24)
CLAVE_SERVICIO=$(openssl rand -base64 48 | tr -d '\n=+/')
EOF
fi
chmod 600 .env

echo "== 4/6 Arrancar Orthanc, su índice, Caddy y el túnel"
docker compose --profile nube up -d --quiet-pull

echo "== 5/6 Copia nocturna del índice a R2 (3:15 a. m. hora de RD)"
install -m 755 copia-indice.sh /usr/local/sbin/ecognia-copia-indice
printf 'CRON_TZ=America/Santo_Domingo\n15 3 * * * root cd %s && /usr/local/sbin/ecognia-copia-indice >> /var/log/ecognia-copia.log 2>&1\n' "$PWD" > /etc/cron.d/ecognia-copia
chmod 644 /etc/cron.d/ecognia-copia

echo "== 6/6 Comprobar"
sleep 8
if curl -fsS http://127.0.0.1:${PUERTO_LOCAL:-8080}/salud >/dev/null; then echo "   El servidor responde."; else echo "   AVISO: /salud no responde todavía: docker compose logs orthanc"; fi

echo
echo "Listo. Pon en el .env de Ecognia (SmarterASP):"
echo "   VISOR_URL=https://<el subdominio del visor>"
echo "   VISOR_CLAVE_SERVICIO=$(grep ^CLAVE_SERVICIO= .env | cut -d= -f2-)"
if [ "${NUEVA_MAESTRA:-}" = 1 ]; then
  echo
  echo "IMPORTANTE: guarda esta LLAVE MAESTRA en tu gestor de claves y en un sobre sellado. Sin ella los originales de R2"
  echo "no se pueden leer, ni siquiera por nosotros:"
  echo "   $(cat llaves/maestra.key)"
fi
