#!/usr/bin/env bash
# A1: certificado .p12 FICTICIO y autofirmado para probar la firma de e-CF contra el simulador. No sirve ante la DGII.
# Uso: bash e2e/certificado.sh <salida.p12> <clave>
set -euo pipefail
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=Prueba E2E/O=Clinica de Prueba/serialNumber=RNC101000007" -keyout "$d/k.pem" -out "$d/c.pem" 2>/dev/null
openssl pkcs12 -export -inkey "$d/k.pem" -in "$d/c.pem" -out "$1" -passout "pass:$2" -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
