# Arquitectura de Ecognia

> Arquitectura = **cómo**. El qué y el por qué están en [`prd.md`](prd.md). Las decisiones y sus razones, en
> [`decisiones.md`](decisiones.md).

## Pila
| Capa | Tecnología | Carpeta |
|---|---|---|
| Lenguaje | TypeScript en todo (Node ≥ 20.9), monorepo con npm workspaces | raíz |
| Web | React 19 + Vite 6 + React Router 7 (SPA). **Kit CSS propio** (piezas y tokens `--ck-*`) + **Tailwind 4** para utilidades de maquetación; sin librerías de componentes (MUI, shadcn…) | `apps/web` |
| API | Next.js 15 **solo como API** (route handlers), JWT con `jose`, `zod`, `nodemailer`, `bcryptjs` | `apps/api` |
| Base de datos | PostgreSQL con esquemas por área, consultas con `sel`/`uno`/`ej`/`tx` | `sql/pg/NNN-*.sql` |
| Compartido | Tipos, catálogos y esquemas Zod que usan web y API | `packages/shared` |
| Publicación | Un solo sitio iisnode en SmarterASP (IIS) sirve API y web | `docs/despliegue-smarterasp.md` |
| CI | GitHub Actions: **Calidad** (PR) y **Desplegar** (al fusionar a `main`) | `.github/workflows/` |

## Flujo de una petición
```
Navegador ──► SPA React (apps/web)
                │  api.ts: fetch con access token en memoria, renueva solo
                ▼
        /api/<modulo>/<accion>   (apps/api/src/app/api/…/route.ts)   ← delgado
                │  conAuth('puede_…') → valida entrada (zod) → llama al servicio
                ▼
        servicio del módulo      (apps/api/src/modulos/<clave>/servicio.ts)  ← lógica
                │  sel / uno / ej / tx  (lib/pg.ts, SQL con :parámetros)
                ▼
        PostgreSQL (esquema por área)  ·  archivos privados (ARCHIVOS_DIR)
```
Sesión: access token (15 min) solo en memoria + refresh en cookie `httpOnly`, que rota en cada uso. `conAuth` consulta
la cuenta en la base (caché de 10 s), así que quitar un permiso o desactivar a alguien surte efecto enseguida.

## Estructura de carpetas
```
apps/web/src/
  kit/            piezas visuales únicas (PestanasGoo, ck-btn, Modal, Alternar, gráficas 2D/3D…); demo en /kit
  marco/          shell: menú, header, pie, Personalizar (el menú sale del catálogo del CRM)
  modulos/<clave>/  Pagina<Modulo>.tsx · api.ts · use<Algo>.ts · componentes/ · pdf/
  modulos/registro.ts   UNA entrada por módulo: ruta, permiso, pantalla
  lib/            api.ts (fetch + token), crm.ts (urlCrm para imágenes del PHP)
apps/api/src/
  app/api/<modulo>/[accion]/route.ts    endpoints delgados
  modulos/<clave>/                       servicios y lógica
  lib/            pg.ts, auth/, http.ts, env.ts, limites.ts, archivos.ts, cifrado.ts
packages/shared/src/<modulo>.ts          tipos y Zod, una sola vez
sql/pg/NNN-*.sql                         migraciones numeradas (la siguiente es la que sigue a la última)
docs/modulos/<clave>.md                  ficha de paridad de cada módulo
tools/                                   verificaciones, extractores del PHP, QA responsive, empaquetado
```

## Reglas de arquitectura (las que el CI o la revisión hacen cumplir)
1. **Un módulo = una carpeta** con la misma clave que en `MAPA-CRM.md`. Nombres en español, iguales a los del CRM.
2. **Las pantallas no tocan la base.** Web → `api.ts` → ruta → servicio → `pg.ts`. La ruta valida, revisa permiso y
   delega; la lógica de negocio vive en el servicio.
3. **Permiso en el servidor, siempre.** Toda ruta usa `conAuth('puede_…')` (o `rutaPerfil`/`rutaAdmin`/`soloSuperadmin`, o
   está en la lista de públicas). `npm run revisar-rutas` deja el PR en rojo si no. La web además lleva `permiso` en
   `registro.ts` (solo para mostrar u ocultar; no es seguridad).
4. **Tipos compartidos una sola vez** en `packages/shared`; la web y la API no duplican esquemas.
5. **Cambios de base solo por migración** `sql/pg/NNN-*.sql` (se aplica con `node tools/sql-pg.mjs`). Nunca a mano. El
   MySQL del CRM solo se **lee** (copia en `/migracion`) y nunca se escribe.
6. **Esquema**: un esquema por área; `id bigint identity`, `legacy_id`, `timestamptz`, borrado lógico con `deleted_at`
   (las listas lo excluyen), auditoría única en `sistema.auditoria`. Detalle: [`postgres/plan.md`](postgres/plan.md).
7. **PgBouncer**: nada de sentencias preparadas con nombre ni estado de sesión; el esquema siempre escrito en la consulta.
8. **Todo estilo sale del kit.** Tailwind solo para maquetación (flex, grid, espacios) y con colores enlazados a `--ck-*`; nunca un color fijo ni una pieza visual nueva suelta. Si falta una pieza, se agrega al kit primero y luego se usa. El acento va con
   `var(--ck-acc)` o `usePaleta()`, nunca con un color fijo.
9. **Máximo 300 líneas por archivo** (TS, TSX, CSS); se divide por responsabilidad: una pantalla grande → carpeta de
   componentes, estado → hook, módulo con secciones → una subcarpeta por sección.
10. **Sin JavaScript en línea** (la CSP lo prohíbe): `data-accion` + `activarDoc` en el HTML que se genera.
11. **Archivos clínicos y firmas nunca por URL pública**: por ruta con sesión, o incrustados en páginas públicas.
12. **Exportaciones** (CSV, Excel, ZIP, PDF masivo) siempre con `registrarLog`.
13. **Impresos**: HTML en el navegador → hojas paginadas, iguales al mPDF del CRM y al papel configurado.
14. **Fluidez**: ningún módulo vuelve a cargar desde cero al navegar ([`flujo-migracion.md`](flujo-migracion.md) §2b).

## Puertas automáticas (`npm run verificar`)
límite de 300 líneas → rutas protegidas → typecheck → escaneo de secretos → build → presupuesto de peso.
Detalle y lo que falta: [`plan-pruebas.md`](plan-pruebas.md).

## Entornos
| Entorno | Qué es |
|---|---|
| Local | `npm run dev` (web 5173, API 4000) con una base de **datos ficticios**; `.env.local` desde `apps/*/.env.example` |
| Pruebas | `db_ab9605_ecotest`: copias repetibles del MySQL |
| Producción | `medicrm.ecomedicc.do`; al fusionar a `main` se despliega solo. El `.env` del servidor se configura aparte ([`pendientes-produccion.md`](pendientes-produccion.md)) |
| Corte (final) | PHP en solo lectura; Ecognia pasa a `db_ab9605_ecognia` |
