#!/usr/bin/env bash
# pacs-d6a · copia nocturna del índice de Orthanc (qué archivo es de qué estudio) a la misma cubeta de R2, cifrada con
# la llave maestra. Con esta copia, la llave maestra y los originales de R2 se rehace el servidor en otro lado.
# Guarda las últimas 30 noches. La corre cron (instalar.sh); a mano: bash copia-indice.sh
set -euo pipefail
cd "$(dirname "$0")"
set -a; . ./.env; set +a

nombre="indice-$(date -u +%Y%m%d-%H%M).sql.gz.enc"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

docker compose exec -T postgres pg_dump -U orthanc -d orthanc --no-owner | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass file:llaves/maestra.key -out "$tmp/$nombre"

s3() { docker run --rm ${RED_PRUEBA:+--network "$RED_PRUEBA"} -v "$tmp:/c" -e AWS_ACCESS_KEY_ID="$R2_ACCESO" -e AWS_SECRET_ACCESS_KEY="$R2_SECRETO" \
  -e AWS_DEFAULT_REGION=auto amazon/aws-cli:2.22.0 --endpoint-url "$R2_ENDPOINT" "$@"; }

s3 s3 cp "/c/$nombre" "s3://$R2_CUBETA/copias/$nombre" --only-show-errors
# Quedan las 30 más nuevas
s3 s3 ls "s3://$R2_CUBETA/copias/" | awk '{print $4}' | grep '^indice-' | sort | head -n -30 | while read -r viejo; do
  s3 s3 rm "s3://$R2_CUBETA/copias/$viejo" --only-show-errors
done
date -u +%FT%TZ > .ultima-copia
echo "$(date -u +%FT%TZ) copia $nombre subida"
