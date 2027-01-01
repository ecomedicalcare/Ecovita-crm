# Despliegue en SmarterASP (IIS + iisnode)

Todo va en **un solo subdominio** (por ejemplo `ecovita.ecomedicc.do`): un sitio iisnode corre la API de Next.js y
también sirve la web (React), así que no hace falta CORS y la cookie de sesión funciona sin configuración extra.

## Antes de empezar: comprobar el hosting

1. **Versión de Node en iisnode.** Next.js 16 necesita Node **20.9 o superior**. El servidor corre la **26** (se ve en
   `/base-datos` › Servidor; el panel de SmarterASP no la dice) y el CI prueba con la misma: si el servidor cambia de
   versión, se cambia `node-version` en `.github/workflows/`. No se guarda nada en el panel «Aplicación Node.js»: el sitio usa
   su propio `web.config` y el panel podría reemplazarlo.
2. **Módulos de IIS:** iisnode y URL Rewrite (SmarterASP suele tenerlos).
3. **HTTPS** activo en el subdominio (la cookie de sesión va con `Secure`).
4. **MySQL:** la API se conecta a la misma base del CRM.

## 1 · Armar el zip

```bash
npm ci
```

```bash
tools/empaquetar-smarterasp.sh
```

Genera `deploy/ecovita-crm-smarterasp.zip` (≈ 26 MB) con: `server.js` (arranque para iisnode), `web.config`, `.next/`
(API compilada), `node_modules/` (solo lo necesario), `public/` (la web compilada) y `packages/`. No incluye `.env`.

## 2 · Base de datos (una vez)

Ejecuta `sql/001-jwt-sesiones.sql` en la base del CRM (phpMyAdmin). Crea la tabla nueva `jwt_sesiones`; no toca las
tablas existentes y se puede repetir sin daño.

## 3 · Variables de entorno: archivo `.env.production`

SmarterASP no ofrece campos de variables para iisnode, así que van en un archivo **`.env.production`** (con el punto
inicial) en la raíz del sitio, subido a mano por FTP. `server.js` lo carga al arrancar. Los despliegues no lo tocan y el
`web.config` impide leerlo desde la web. Nunca va al repositorio.

```
DB_HOST=…            DB_PORT=3306
DB_NAME=…            DB_USER=…
DB_PASSWORD='…'
JWT_ACCESS_SECRET=…  (openssl rand -base64 48)
DOSFA_CLAVE=…  (openssl rand -base64 48; cifra el secreto del 2FA, no se cambia después)
GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… MICROSOFT_CLIENT_ID=… MICROSOFT_CLIENT_SECRET=… MICROSOFT_TENANT=…  (docs/guia-google-microsoft.md)
JWT_REFRESH_SECRET=… (otro distinto)
COOKIE_SECURE=false  (true cuando el subdominio tenga HTTPS)
CORS_ORIGINS=http://<subdominio>
```

La lista completa de variables y lo que hay que comprobar al final está en `docs/pendientes-produccion.md`.

Si `/api/health` responde `"motivo":"variables_de_entorno"`, mira `archivos_parecidos_en_la_carpeta`: suele ser el
archivo sin el punto inicial o con `.txt` al final.

## 4 · Despliegue automático (GitHub Actions)

`.github/workflows/desplegar-smarterasp.yml` arma el paquete y lo sube por FTPS con cada fusión a `main`
(o a mano). Secretos del repo: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (opcional `FTP_SERVER_DIR`); la subida va siempre por FTPS.

- Usar un **usuario FTP limitado a la carpeta del sitio** (en producción: `ecovita-deploy` → `/Eco-crm`), nunca el
  usuario raíz de la cuenta: así un despliegue no puede tocar el CRM PHP (`ecomedicc-do`).
- Solo sube lo que cambió. Al final sube `reinicio.txt` (vigilado por iisnode en `web.config`), que reinicia **solo
  esta app**. No hace falta "Reciclar pool": el pool es compartido con el CRM y lo interrumpiría.
- Para reiniciar sin cambios de código: re-ejecutar el último despliegue en la pestaña Actions.

Subida manual (alternativa): `tools/empaquetar-smarterasp.sh` genera `deploy/ecovita-crm-smarterasp.zip`; se descomprime y
se sube todo su contenido (incluida `.next`) a la raíz del sitio.

## 5 · Comprobar

- `http://<subdominio>/api/health` → `{"ok":true,"db":"ok"}`; si falla, el campo `motivo` dice por qué.
- `http://<subdominio>/` → login de Ecovita CRM.
- El panel **Aplicación Node.js** del sitio dice «Apagado» y así se queda (ver «Antes de empezar»).

## Notas

- `server.js` (copia de `tools/iisnode-server.js`) existe porque iisnode entrega un *named pipe* en `PORT`, que el
  arranque estándar de Next no acepta. El paquete se probó escuchando en un socket igual que en iisnode.
- El zip se arma en Linux: incluye binarios opcionales de `sharp` para Linux que no se usan (no hay optimización de
  imágenes). No afectan el arranque en Windows.

## Poner Ecognia en pausa (mantenimiento)

Sube por FTP `tools/pausa/pausa-ecognia.html` a la carpeta del sitio con el nombre `app_offline.htm`; para volver, bórralo.
La página trae la identidad de Ecognia, avisa sola cuando el sitio vuelve y tiene un juego con Eco. Detalle en
`tools/pausa/LEEME.md`. En el repositorio el archivo nunca se llama `app_offline.htm`.
