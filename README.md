# Ecovita-crm

Migración del CRM ECOMEDICC (PHP + MySQL) a JavaScript/TypeScript.

| Parte | Tecnología | Carpeta |
|---|---|---|
| Web (SPA) | React 19 · TypeScript · Vite 6 · React Router 7 · kit CSS propio + Tailwind 4 (maquetación) | `apps/web` |
| API | Next.js 15 (solo Route Handlers en `/api`) · PostgreSQL (`lib/pg.ts`) · JWT (`jose`) | `apps/api` |
| Tipos y validaciones compartidas | TypeScript · Zod | `packages/shared` |

La API usa **PostgreSQL** ([plan](docs/postgres/plan.md)); el MySQL del CRM PHP solo se lee para copiar datos desde
`/migracion`. Los dos sistemas conviven y los módulos se migran uno por uno siguiendo el
[flujo de migración](docs/flujo-migracion.md). Avance por módulo: [`docs/modulos/README.md`](docs/modulos/README.md).

**Documentación:** empieza por el [índice](docs/indice.md) → [PRD](docs/prd.md) · [arquitectura](docs/arquitectura.md) ·
[decisiones](docs/decisiones.md) · [plan de pruebas](docs/plan-pruebas.md) · [ciclo de trabajo](docs/ciclo-de-trabajo.md) ·
[traspaso y estado](docs/traspaso.md). Las reglas que mandan están en [`CLAUDE.md`](CLAUDE.md).

## Arranque en desarrollo

Requisitos: Node 20.9 o superior y una PostgreSQL con las migraciones de `sql/pg/` aplicadas (base con **datos ficticios**; paso a paso en [`docs/traspaso.md`](docs/traspaso.md) §5).

```bash
npm install
```

```bash
cp apps/api/.env.example apps/api/.env.local
```

Edita `apps/api/.env.local` con los datos de PostgreSQL (`PG*`) y dos secretos JWT largos (`openssl rand -base64 48`).
Las migraciones se aplican en orden con `node tools/sql-pg.mjs` (o desde la pantalla `/migracion`).

```bash
npm run dev
```

- Web: http://localhost:5173 (Vite redirige `/api` a la API, así no hace falta CORS en desarrollo)
- API: http://localhost:4000/api/health

Antes de cada PR: `npm run verificar` (300 líneas por archivo, tipos, secretos y compilación). Lo mismo corre en GitHub en cada PR.

## Autenticación (JWT)

1. `POST /api/auth/login` con `{ usuario, password }` contra `seguridad.usuarios` (acepta los hashes `$2y$` de PHP).
   Respeta la cuenta activa, el bloqueo por intentos fallidos y el 2FA (si está activo responde `202 { requiere2fa: true }`
   sin tokens y se verifica con el segundo paso).
2. Devuelve un **access token** (JWT HS256, 15 min) con el rol y los permisos `puede_*` (`seguridad.usuario_permisos`).
   La web lo guarda **solo en memoria** y lo manda como `Authorization: Bearer`.
3. El **refresh token** (JWT, 7 días) va en una cookie `httpOnly` limitada a `/api/auth`. Se guarda su hash en
   la tabla de sesiones, **rota en cada uso** y, si alguien reutiliza uno viejo, se revoca toda la cadena (posible robo).
4. `POST /api/auth/logout` revoca la cadena y borra la cookie. `GET /api/auth/me` devuelve el usuario.

Cada endpoint protegido se envuelve con `conAuth('puede_ver_x', handler)` (`apps/api/src/lib/auth/guard.ts`).

## Estructura

```
apps/api/src/app/api/…      endpoints delgados (un route.ts por ruta)
apps/api/src/modulos/…      lógica de cada módulo (servicio.ts)
apps/api/src/lib/           pg, env, http, auth (jwt, password, sesión, guard), límites, archivos
apps/api/server.js          arranque para iisnode (SmarterASP)
apps/web/src/modulos/…      un módulo por carpeta + registro.ts (rutas y menú)
apps/web/src/kit/           kit visual (equivalente a crm-kit del CRM PHP)
apps/web/src/lib/api.ts     fetch con access token y renovación automática
packages/shared/src/        tipos y esquemas Zod usados por web y API
sql/pg/                     migraciones numeradas de PostgreSQL (solo estructura, nunca datos)
docs/                       documentación (índice en docs/indice.md)
```

## Ramas y despliegue

- `main` = lo publicado en `medicrm.ecomedicc.do`. Cada fusión a `main` se despliega sola por FTP (GitHub Actions).
- Cada módulo en su rama `modulo/<clave>` con PR hacia `main`.
- Detalles de SmarterASP e iisnode: [`docs/despliegue-smarterasp.md`](docs/despliegue-smarterasp.md).
