# Despliegue · Cómo se publica

> Los pasos para sacar una versión y volver atrás si sale mal. Detalle de SmarterASP e iisnode:
> `docs/despliegue-smarterasp.md`.

## Entornos
- **Local:** `npm run dev` (API + web) con PostgreSQL local y datos ficticios (`docs/traspaso.md` §5).
- **Pruebas:** la base ficticia del CI (`npm run e2e:base`) en GitHub Actions; no hay servidor de pruebas aparte.
- **Producción:** el subdominio de Ecognia en SmarterASP (IIS + iisnode); `main` = lo publicado.

## Variables de entorno
- Los valores están en el servidor (`.env.production` del sitio) y en los secretos de GitHub (FTP); nunca en el repo.
- Los nombres, en `apps/api/.env.example` (PG*, secretos JWT, `COOKIE_SECURE`, SMTP, `APP_URL`, captcha…).

## Publicar
1. Rama `modulo/<clave>` → PR hacia `main`; el CI «revisar» (`npm run verificar` + e2e) en verde.
2. Carlos dice «Aprobar y subir» → fusión squash a `main`.
3. `.github/workflows/desplegar-smarterasp.yml` arma el paquete y lo sube por FTPS (solo lo que cambió) con un usuario
   FTP limitado a la carpeta del sitio; al final sube `reinicio.txt`, que reinicia **solo** esta app.
4. Las migraciones nuevas de `sql/pg` se aplican al arrancar la API.
5. Comprobar `/api/health` → `{"ok":true,"db":"ok"}` y el recorrido crítico a mano.

## Si sale mal
- Revertir el PR en GitHub (`Revert`) y fusionar el revert: el despliegue vuelve a subir la versión anterior.
- Reiniciar sin cambios: re-ejecutar el último despliegue en la pestaña Actions.
- Una migración no se deshace sola: se escribe otra migración que corrige; respaldo de la base antes de cambios grandes
  (`docs/plan-respaldos.md`).

## Qué falta por reforzar
1. **`docs/despliegue-smarterasp.md` dice que el despliegue corre con push a `feature/initialize`**; el workflow real
   corre con `main`. Corregirlo.
2. **No hay entorno de pruebas** (staging) con datos ficticios en un servidor: todo pasa de local/CI a producción.
3. **Volver atrás con migraciones** no está ensayado: escribir y probar el procedimiento (respaldo → restaurar).
4. Sin alerta automática si `/api/health` falla después de desplegar.
