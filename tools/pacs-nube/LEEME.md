# Visor avanzado en la nube (pacs-d6)

Servidor propio con **Orthanc** y el visor **OHIF**, con los originales DICOM **cifrados** en **Cloudflare R2**. Opción A
elegida por Carlos el 24-dic-2026. Plan: https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1. El informe de Ecognia no
depende de esto: sigue con sus PNG y MP4; la nube solo suma el original y el visor avanzado.

```
Puente (clínica) ──POST /instances + clave del puente──┐
                                                        ▼
Médico ──visor.<dominio>──▶ Cloudflare ──túnel──▶ Caddy ──▶ Orthanc ──cifrado AES-256──▶ R2 (cubeta privada)
   ▲                                                         │  índice en su PostgreSQL (copia nocturna a R2)
   └── Ecognia: «Abrir en visor avanzado» (clave 30 min) ◀───┘  pregunta en /api/pacs/visor/validar si la clave vale
```

## Cómo se protege (probado el 26-dic-2026 con Orthanc 26.11.1)
- **Sin puertos abiertos:** el servidor sale a Cloudflare por un túnel (`cloudflared`); el cortafuegos de Hetzner cierra
  toda entrada. Caddy solo escucha en `127.0.0.1`.
- **Una sola puerta (Caddyfile):** pasan el visor (`/ohif/`), DICOMweb de lectura y la subida del puente. La API de
  Orthanc, su explorador y cualquier borrado dan 404.
- **Cada pedido se pregunta a Ecognia** (plugin de autorización): la clave del visor (`ecv_…`) abre solo SU estudio,
  dura 30 minutos y solo mira; la clave del puente (`ecp_…`, la de pacs-d1) solo sube. Orthanc guarda cada «sí» 60 s.
- **Búsqueda cerrada:** el plugin deja pasar `GET /dicom-web/studies` sin revisar y sin filtro devuelve todos los
  estudios. Caddy solo acepta buscar un estudio por su UID y antes pregunta a Orthanc si la clave abre ese estudio.
- **Doble cifrado:** Orthanc cifra cada archivo con la llave maestra (`llaves/maestra.key`) antes de subirlo; R2 lo
  cifra otra vez. En la cubeta no se lee ni el nombre del paciente.

## Instalar en el servidor (ronda d6a, cuando existan las cuentas de d6-0)
1. Hetzner CX33 con Ubuntu 24.04 y tu llave SSH; cortafuegos de Hetzner sin reglas de entrada (salvo SSH desde tu IP
   mientras instalas).
2. Como root: `git clone https://github.com/ecomedicalcare/ecovita-crm && cd ecovita-crm/tools/pacs-nube && bash instalar.sh`.
   Pide la dirección de Ecognia, los datos de R2 y el token del túnel.
3. Guarda la **llave maestra** que imprime al final en tu gestor de claves y en un sobre sellado.
4. En el `.env` de Ecognia: `VISOR_URL` y `VISOR_CLAVE_SERVICIO` (los imprime el instalador).
5. En Cloudflare, el túnel apunta `visor.<dominio>` a `http://caddy:80`.

## Probar en local, sin cuentas ni datos reales
```bash
pip install pydicom numpy
bash prueba/probar.sh      # cubeta S3 y Ecognia de mentira: 19 comprobaciones
```
Contra una Ecognia de verdad en la misma máquina (API en el puerto 4000 con `VISOR_URL` y `VISOR_CLAVE_SERVICIO`), con
`CLAVE_SERVICIO` igual a esa clave:
`docker compose --env-file prueba/.env.prueba -f docker-compose.yml -f prueba/con-ecognia.yml --profile prueba up -d`.

## Archivos
| Archivo | Qué es |
|---|---|
| `docker-compose.yml` | PostgreSQL (índice), Orthanc, Caddy, túnel (perfil `nube`) y lo de prueba (perfil `prueba`) |
| `orthanc.json` | Orthanc: índice en PostgreSQL, R2 con cifrado, autorización contra Ecognia, DICOMweb y OHIF |
| `Caddyfile` | La única puerta: qué rutas pasan y encabezados de seguridad |
| `instalar.sh` | Prepara el servidor: Docker, actualizaciones automáticas, SSH sin contraseña, claves, cron |
| `copia-indice.sh` | Copia nocturna del índice, cifrada, a R2 (quedan 30) |
| `ohif-ecognia.js` | Marca, colores y español de Ecognia para OHIF |
| `prueba/` | Prueba local: `probar.sh`, Ecognia y cubeta de mentira |

Nunca se suben `.env` ni `llaves/` (están en `.gitignore`). Hasta cerrar la revisión de seguridad y la legal, **solo
estudios ficticios** en la nube.

## Lo que ya está en Ecognia y en el puente (27-dic, probado con datos ficticios)
- **d6b:** el puente (`tools/puente-pacs/nube.mjs`, versión `pacs-d6b`) sube cada original a `POST /instances` con su
  clave, 50 por vuelta, con reintentos; la primera vez sube todo lo que ya tenía. Solo arranca cuando el latido le trae
  la dirección del visor (`VISOR_URL` en la API). Ecognia guarda lo subido en `pacs.nube_instancias` (migración 168).
- **d6c:** botón «Visor avanzado» en el estudio (aparece solo con `VISOR_URL`; si los originales aún no llegan, lo dice).
  `ohif-ecognia.js` da a OHIF el nombre, los colores y el español de Ecognia, sin lista de estudios ni avisos en inglés.
- **d6d (parte):** aviso en la lista de PACS cuando hay originales en cola y no llega ninguno desde hace 1 hora; la cola
  se ve en Configuración › PACS › Puente.

## Lo que sigue
- Instalar el servidor (después de d6-0) y poner `VISOR_URL` y `VISOR_CLAVE_SERVICIO` en la API.
- CSP del visor; revisión de `/salud` cada 5 minutos con aviso al administrador; alertas de gasto.
- **d6e:** retención y clase infrecuente de R2.
