# Despliegue en SmarterASP (IIS + iisnode)

Se publican **dos sitios** (o un sitio y un subdominio):

| Sitio | Contenido | Ejemplo |
|---|---|---|
| Web | `apps/web/dist/` (archivos estáticos + `web.config` con la regla de SPA) | `crm.ecomedicc.do` |
| API | `apps/api/` compilada, servida por iisnode con `server.js` | `api.ecomedicc.do` |

## Antes de empezar: comprobar el hosting

1. **Versión de Node en iisnode.** Next.js 15 necesita Node **18.18 o superior** (recomendado 20 LTS). En el panel de
   SmarterASP revisa la versión disponible o pregunta a soporte. Si solo ofrecen una versión vieja, la API **no
   arrancará**: la alternativa es llevar solo la API a un VPS/Docker y dejar la web estática en SmarterASP.
2. **Módulos de IIS:** iisnode y URL Rewrite instalados (SmarterASP suele tenerlos).
3. **MySQL:** la API se conecta a la misma base del CRM; desde el mismo hosting basta con `localhost` o el host que da el panel.

## Pasos

1. En la base, ejecuta `sql/001-jwt-sesiones.sql` (una vez; se puede repetir sin daño).
2. En tu PC: `npm ci` y `npm run build` (con `VITE_API_URL=https://api.ecomedicc.do` si la API está en otro dominio).
3. **Web:** sube el contenido de `apps/web/dist/` a la raíz del sitio web (incluye `web.config`).
4. **API:** sube a la raíz del sitio de la API:
   - `apps/api/.next/` (sin `.next/cache`), `apps/api/server.js`, `apps/api/web.config`, `apps/api/package.json`, `apps/api/next.config.ts`
   - `node_modules` de producción. Lo más simple: en una carpeta aparte copia `apps/api/package.json`, reemplaza
     `"@ecomedicc/shared": "0.1.0"` por la carpeta compilada de `packages/shared` (o súbela a `node_modules/@ecomedicc/shared`
     con su `package.json` y `dist/`) y corre `npm install --omit=dev`. Sube ese `node_modules`.
5. **Variables de entorno** de la API (las de `apps/api/.env.example`) en el panel de SmarterASP o dentro de
   `<iisnode>`/`<environmentVariables>` del `web.config` **del servidor** (nunca en el repo). En producción:
   `COOKIE_SECURE=true` y `CORS_ORIGINS=https://crm.ecomedicc.do`.
6. Abre `https://api.ecomedicc.do/api/health`: debe responder `{"ok":true,"db":"ok"}`.

## Notas

- `server.js` existe porque iisnode pasa un *named pipe* en `PORT`; `next start` no lo acepta.
- Si web y API están en dominios distintos, la cookie del refresh usa `SameSite=None; Secure` (requiere HTTPS en ambos).
  Alternativa sin CORS: una regla de URL Rewrite (ARR) en el sitio web que envíe `/api/*` al sitio de la API.
- Los logs de iisnode quedan en `iisnode/` dentro del sitio (bloqueado al público por el `web.config`).
- Pendiente: script `tools/empaquetar-api.mjs` que arme el zip de la API listo para FTP.
