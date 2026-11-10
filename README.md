# Ecovita-crm

Migración del CRM ECOMEDICC (PHP + MySQL) a JavaScript/TypeScript.

| Parte | Tecnología | Carpeta |
|---|---|---|
| Web (SPA) | React 19 · TypeScript · Tailwind CSS 4 · Vite 6 · React Router 7 | `apps/web` |
| API | Next.js 15 (solo Route Handlers en `/api`) · Sequelize 6 · mysql2 · JWT (`jose`) | `apps/api` |
| Tipos y validaciones compartidas | TypeScript · Zod | `packages/shared` |

La API usa **la misma base MySQL del CRM PHP**: los dos sistemas conviven y los módulos se migran uno por uno
siguiendo el [flujo de migración](docs/flujo-migracion.md). Avance por módulo: [`docs/modulos/README.md`](docs/modulos/README.md).

## Arranque en desarrollo

Requisitos: Node 20.9 o superior, acceso a una MySQL con el esquema del CRM (una copia **sin datos reales** para desarrollo).

```bash
npm install
```

```bash
cp apps/api/.env.example apps/api/.env.local
```

Edita `apps/api/.env.local` con los datos de la base y dos secretos JWT largos (`openssl rand -base64 48`).
Ejecuta una vez `sql/001-jwt-sesiones.sql` en la base (crea la tabla nueva `jwt_sesiones`; no toca las del CRM).

```bash
npm run dev
```

- Web: http://localhost:5173 (Vite redirige `/api` a la API, así no hace falta CORS en desarrollo)
- API: http://localhost:4000/api/health

Antes de cada PR: `npm run verificar` (300 líneas por archivo, tipos, secretos y compilación). Lo mismo corre en GitHub en cada PR.

## Autenticación (JWT)

1. `POST /api/auth/login` con `{ usuario, password }` contra `admin_users` (acepta los hashes `$2y$` de PHP).
   Respeta `is_active`, el bloqueo por intentos fallidos (`intentos_fallidos`, `bloqueado_hasta`) y el 2FA
   (si está activo responde `202 { requiere2fa: true }` sin tokens; la verificación está pendiente de migrar).
2. Devuelve un **access token** (JWT HS256, 15 min) con el rol y los permisos `puede_*` de la tabla `permisos`.
   La web lo guarda **solo en memoria** y lo manda como `Authorization: Bearer`.
3. El **refresh token** (JWT, 7 días) va en una cookie `httpOnly` limitada a `/api/auth`. Se guarda su hash en
   `jwt_sesiones`, **rota en cada uso** y, si alguien reutiliza uno viejo, se revoca toda la cadena (posible robo).
4. `POST /api/auth/logout` revoca la cadena y borra la cookie. `GET /api/auth/me` devuelve el usuario.

Cada endpoint protegido se envuelve con `conAuth('puede_ver_x', handler)` (`apps/api/src/lib/auth/guard.ts`).

## Estructura

```
apps/api/src/app/api/…      endpoints delgados (un route.ts por ruta)
apps/api/src/modulos/…      lógica de cada módulo (servicio.ts)
apps/api/src/models/        modelos Sequelize sobre las tablas existentes
apps/api/src/lib/           db, env, http, auth (jwt, password, sesión, guard)
apps/api/server.js          arranque para iisnode (SmarterASP)
apps/web/src/modulos/…      un módulo por carpeta + registro.ts (rutas y menú)
apps/web/src/kit/           kit visual (equivalente a crm-kit del CRM PHP)
apps/web/src/lib/api.ts     fetch con access token y renovación automática
packages/shared/src/        tipos y esquemas Zod usados por web y API
sql/                        scripts nuevos (solo estructura, nunca datos)
docs/                       plan de migración y despliegue
```

## Ramas y despliegue

- `main` = lo publicado en `medicrm.ecomedicc.do`. Cada fusión a `main` se despliega sola por FTP (GitHub Actions).
- Cada módulo en su rama `modulo/<clave>` con PR hacia `main`.
- Detalles de SmarterASP e iisnode: [`docs/despliegue-smarterasp.md`](docs/despliegue-smarterasp.md).
