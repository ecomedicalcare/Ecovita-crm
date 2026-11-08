# Despliegue en SmarterASP (IIS + iisnode)

Todo va en **un solo subdominio** (por ejemplo `ecovita.ecomedicc.do`): un sitio iisnode corre la API de Next.js y
también sirve la web (React), así que no hace falta CORS y la cookie de sesión funciona sin configuración extra.

## Antes de empezar: comprobar el hosting

1. **Versión de Node en iisnode.** Next.js 15 necesita Node **18.18 o superior** (recomendado 20 LTS). En el panel de
   SmarterASP revisa la versión disponible o pregunta a soporte. Si solo ofrecen una versión vieja, la API **no
   arrancará**: la alternativa es llevarla a un VPS.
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

## 3 · Variables de entorno del sitio

En el panel de SmarterASP (o dentro del `web.config` **del servidor** con `<environmentVariables>`; nunca en el repo):

| Variable | Valor |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | los de la MySQL del CRM |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | dos secretos distintos de 48+ caracteres (`openssl rand -base64 48`) |
| `COOKIE_SECURE` | `true` |
| `CORS_ORIGINS` | `https://<tu subdominio>` |

## 4 · Subir por FTP

1. Descomprime el zip en tu PC.
2. Sube **todo su contenido** (incluidas las carpetas ocultas `.next`) a la raíz del subdominio.
3. En el panel, si existe la opción, recicla el pool de aplicaciones del sitio.

## 5 · Comprobar

- `https://<tu subdominio>/api/health` → `{"ok":true,"db":"ok"}`
- `https://<tu subdominio>/` → pantalla de login de Ecovita CRM. Entra con un usuario del CRM.

Si algo falla, los errores de Node quedan en la carpeta `iisnode/` del sitio (bloqueada al público por el `web.config`).

## Notas

- `server.js` (copia de `tools/iisnode-server.js`) existe porque iisnode entrega un *named pipe* en `PORT`, que el
  arranque estándar de Next no acepta. El paquete se probó escuchando en un socket igual que en iisnode.
- El zip se arma en Linux: incluye binarios opcionales de `sharp` para Linux que no se usan (no hay optimización de
  imágenes). No afectan el arranque en Windows.
