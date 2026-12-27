#!/usr/bin/env bash
# pacs-d6a · prueba del servidor en local, sin cuentas ni datos reales: cubeta S3 y Ecognia de mentira (perfil «prueba»).
#   bash prueba/probar.sh        (necesita Docker y python3 con pydicom: pip install pydicom numpy)
# Sube dos estudios ficticios con la clave del puente y comprueba que cada clave abre SOLO su estudio, que nada sin
# clave pasa, que la búsqueda entre todos está cerrada y que en la cubeta los archivos están cifrados.
set -uo pipefail
cd "$(dirname "$0")/.."
E="--env-file prueba/.env.prueba"
[ -s llaves/maestra.key ] || { mkdir -p llaves; openssl rand -base64 -out llaves/maestra.key 32; }
docker compose $E --profile prueba up -d --quiet-pull >/dev/null 2>&1
sleep 12
docker compose $E --profile prueba exec -T s3-prueba sh -c 'echo "s3.bucket.create -name ecognia-dicom" | weed shell' >/dev/null 2>&1
docker compose $E restart orthanc >/dev/null 2>&1; sleep 8

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 - "$T" <<'PY'
import sys, numpy as np
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import generate_uid, ExplicitVRLittleEndian, UltrasoundImageStorage
for uid, nombre, f in [("1.2.826.0.1.3680043.8.498.1001", "Prueba^Ana", "a"), ("1.2.826.0.1.3680043.8.498.2002", "Prueba^Luis", "b")]:
    m = FileMetaDataset(); m.MediaStorageSOPClassUID = UltrasoundImageStorage; m.MediaStorageSOPInstanceUID = generate_uid(); m.TransferSyntaxUID = ExplicitVRLittleEndian
    d = Dataset(); d.file_meta = m; d.SOPClassUID = m.MediaStorageSOPClassUID; d.SOPInstanceUID = m.MediaStorageSOPInstanceUID
    d.PatientName = nombre; d.PatientID = "FICT-" + f; d.StudyInstanceUID = uid; d.SeriesInstanceUID = generate_uid(); d.Modality = "US"; d.StudyDate = "20261226"
    d.Rows = d.Columns = 256; d.SamplesPerPixel = 1; d.PhotometricInterpretation = "MONOCHROME2"; d.BitsAllocated = d.BitsStored = 8; d.HighBit = 7; d.PixelRepresentation = 0
    y, x = np.mgrid[0:256, 0:256]; d.PixelData = ((x ^ y) % 256).astype(np.uint8).tobytes()
    d.save_as(f"{sys.argv[1]}/{f}.dcm", enforce_file_format=True)
PY

B=http://127.0.0.1:8080 A=1.2.826.0.1.3680043.8.498.1001 OTRO=1.2.826.0.1.3680043.8.498.2002 mal=0
c() { curl -s -o /dev/null -w "%{http_code}" "$@"; }
ver() { if [ "$2" = "$3" ]; then echo "  ✓ $1 ($3)"; else echo "  ✗ $1: esperaba $2, dio $3"; mal=1; fi; }

ver "subir sin clave" 403 "$(c -X POST $B/instances --data-binary @$T/a.dcm)"
ver "subir con clave del visor" 403 "$(c -X POST -H "Authorization: Bearer visor:$A" $B/instances --data-binary @$T/a.dcm)"
ver "subir A con clave del puente" 200 "$(c -X POST -H 'Authorization: Bearer puente-prueba' $B/instances --data-binary @$T/a.dcm)"
ver "subir B con clave del puente" 200 "$(c -X POST -H 'Authorization: Bearer puente-prueba' $B/instances --data-binary @$T/b.dcm)"
ver "ver A sin clave" 403 "$(c $B/dicom-web/studies/$A/metadata)"
ver "ver A con su clave" 200 "$(c -H "Authorization: Bearer visor:$A" $B/dicom-web/studies/$A/metadata)"
ver "ver B con la clave de A" 403 "$(c -H "Authorization: Bearer visor:$A" $B/dicom-web/studies/$OTRO/metadata)"
ver "borrar A con su clave" 404 "$(c -X DELETE -H "Authorization: Bearer visor:$A" $B/dicom-web/studies/$A)"
ver "buscar todos sin clave" 403 "$(c $B/dicom-web/studies)"
ver "buscar todos con clave" 403 "$(c -H "Authorization: Bearer visor:$A" $B/dicom-web/studies)"
ver "buscar A con su clave" 200 "$(c -H "Authorization: Bearer visor:$A" "$B/dicom-web/studies?StudyInstanceUID=$A")"
ver "buscar B con la clave de A" 403 "$(c -H "Authorization: Bearer visor:$A" "$B/dicom-web/studies?StudyInstanceUID=$OTRO")"
ver "buscar con comodín" 403 "$(c -H "Authorization: Bearer visor:$A" "$B/dicom-web/studies?StudyInstanceUID=*")"
ver "todas las series" 404 "$(c -H "Authorization: Bearer visor:$A" $B/dicom-web/series)"
# SEG-C-003 y SEG-C-004 (auditoría 27-dic-2026): búsquedas de series e instancias, una serie de otro estudio, sin clave.
# Fuera de /dicom-web/studies/{UID}/… Caddy responde 404 sin preguntarle a Orthanc.
ver "todas las series sin clave" 404 "$(c $B/dicom-web/series)"
ver "todas las instancias sin clave" 404 "$(c $B/dicom-web/instances)"
ver "todas las instancias con clave" 404 "$(c -H "Authorization: Bearer visor:$A" $B/dicom-web/instances)"
ver "series de A sin clave" 403 "$(c $B/dicom-web/studies/$A/series)"
SB=$(curl -s -H "Authorization: Bearer visor:$OTRO" "$B/dicom-web/studies/$OTRO/series" | python3 -c 'import sys,json; print(json.load(sys.stdin)[0]["0020000E"]["Value"][0])' 2>/dev/null)
ver "serie de B sin clave" 403 "$(c $B/dicom-web/studies/$OTRO/series/$SB/metadata)"
ver "serie de B por la ruta de A con la clave de A" 404 "$(c -H "Authorization: Bearer visor:$A" $B/dicom-web/studies/$A/series/$SB/metadata)"
ver "serie de B sola (sin estudio) sin clave" 404 "$(c $B/dicom-web/series/$SB/metadata)"
ver "Host con valores pegados" 400 "$(c -H 'Host: visor.test;proto=http' $B/salud)"
cc=$(curl -s -D - -o /dev/null -H "Authorization: Bearer visor:$A" $B/dicom-web/studies/$A/metadata | tr -d '\r' | grep -i '^cache-control:' | tr 'A-Z' 'a-z')
case "$cc" in *no-store*) echo "  ✓ DICOMweb sin guardar en caché ($cc)";; *) echo "  ✗ DICOMweb sin Cache-Control no-store ($cc)"; mal=1;; esac
ver "API de Orthanc" 404 "$(c -H "Authorization: Bearer visor:$A" $B/patients)"
ver "explorador de Orthanc" 404 "$(c $B/ui/app/)"
ver "visor OHIF" 200 "$(c $B/ohif/)"
ver "latido" 200 "$(c $B/salud)"

archivo=$(docker compose $E --profile prueba exec -T s3-prueba sh -c 'echo "fs.ls /buckets/ecognia-dicom/dicom" | weed shell' 2>/dev/null | grep -m1 '\.dcm\.enc$' | tr -d '\r')
docker compose $E --profile prueba exec -T s3-prueba sh -c "echo 'fs.cat /buckets/ecognia-dicom/dicom/$archivo' | weed shell" > "$T/obj" 2>/dev/null
if [ -s "$T/obj" ] && ! grep -aq "Prueba\|DICM\|FICT" "$T/obj"; then echo "  ✓ en la cubeta el archivo está cifrado (sin nombre ni DICOM legible)"; else echo "  ✗ archivo en la cubeta legible o ausente"; mal=1; fi

[ $mal = 0 ] && echo "Todo bien." || { echo "Hay fallas."; exit 1; }
