#!/usr/bin/env bash
# pacs-d4 · instala el puente PACS en una Mac (o Linux) con Docker Desktop (Carlos 23-dic-2026: guía para Windows y Mac).
# Lo mismo que instalar.ps1: pide la dirección de Ecognia y el código, elige el puerto DICOM libre y levanta Orthanc y el
# puente. Uso, en Terminal dentro de esta carpeta:  bash instalar.sh
set -euo pipefail
cd "$(dirname "$0")"
rojo() { printf '\033[31m%s\033[0m\n' "$*"; }; amarillo() { printf '\033[33m%s\033[0m\n' "$*"; }; verde() { printf '\033[32m%s\033[0m\n' "$*"; }

command -v docker >/dev/null || { rojo 'Falta Docker Desktop: instálalo desde docker.com, ábrelo y vuelve a ejecutar este archivo.'; exit 1; }
docker info >/dev/null 2>&1 || { rojo 'Docker Desktop no está encendido: ábrelo y espera a que diga «Engine running».'; exit 1; }

ocupado() { if command -v lsof >/dev/null; then lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; else nc -z 127.0.0.1 "$1" >/dev/null 2>&1; fi; }

if [ ! -f .env ]; then
  # Se vuelve a pedir si se pega otra cosa (un comando, espacios): solo una dirección http(s)
  while :; do
    read -r -p 'Dirección de Ecognia, tal como sale en el navegador (por ejemplo https://ecognia.tuclinica.do): ' url
    url="$(printf '%s' "$url" | tr -d '[:space:]')"
    [[ "$url" =~ ^https?://[^/]+(/.*)?$ ]] && break
    amarillo 'Escribe solo la dirección, empezando por http:// o https://'
  done
  read -r -p 'Código de vinculación (Ecognia › Configuración › PACS › Vincular con código): ' codigo
  orthanc="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  # Si otro PACS ya escucha en 4242 en esta máquina (por ejemplo Kontab), el puente usa 4243
  p=4242; while ocupado "$p"; do p=$((p + 1)); done
  printf '%s\n' "ECOGNIA_URL=${url%/}" "PUENTE_CODIGO=$codigo" "PUERTO_DICOM=$p" 'ORTHANC_USUARIO=ecognia' "ORTHANC_CLAVE=$orthanc" > .env
  chmod 600 .env
  amarillo "Clave de la web de Orthanc (guárdala): $orthanc"
fi
puerto="$(sed -n 's/^PUERTO_DICOM=//p' .env)"; puerto="${puerto:-4242}"

docker compose pull orthanc
docker compose up -d --build
sleep 10
docker compose ps
docker compose logs --tail 20 puente

# La IP de la red de la clínica: la de la tarjeta que sale a internet (no la virtual de Docker)
if [ "$(uname)" = Darwin ]; then
  tarjeta="$(route -n get default 2>/dev/null | awk '/interface:/{print $2}')"; ip="$(ipconfig getifaddr "${tarjeta:-en0}" 2>/dev/null || true)"
  if /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate 2>/dev/null | grep -qi enabled; then
    amarillo 'El firewall de la Mac está activado: si sale «¿Permitir conexiones entrantes?» para Docker, elige Permitir.'
    amarillo 'O en Ajustes del Sistema › Red › Firewall › Opciones, agrega Docker con «Permitir conexiones entrantes».'
  fi
  amarillo 'Para que reciba imágenes siempre: Ajustes del Sistema › Batería (o Energía) › evita el reposo automático.'
else
  ip="$(ip route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i <= NF; i++) if ($i == "src") print $(i + 1)}')"
fi

echo
verde 'Puente instalado. En el ecógrafo (Configuración › Red › DICOM) agrega dos servidores:'
echo "  Almacenamiento (Storage):     IP ${ip:-de esta máquina} · puerto $puerto · AE Title ECOGNIA"
echo "  Lista de trabajo (Worklist):  IP ${ip:-de esta máquina} · puerto $puerto · AE Title ECOGNIA"
echo 'Y da de alta el AE Title del ecógrafo en Ecognia › Configuración › PACS › Equipos de imágenes.'
