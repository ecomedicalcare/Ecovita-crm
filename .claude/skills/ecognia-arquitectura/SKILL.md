---
name: ecognia-arquitectura
description: |
  Cómo está hecho Ecognia (Ecovita-crm) y cómo se escribe y organiza el código de cada módulo: el lenguaje (TypeScript),
  la web (React 19 + Vite + Tailwind v4 + shadcn), la API (Next.js 15 + PostgreSQL), los tipos compartidos, permisos,
  migraciones, datos con useConsulta, el kit, los tokens, las pruebas y los límites del repo. ÚSALA SIEMPRE en este repo
  antes de escribir, mover, revisar o explicar código de Ecognia, al crear un módulo nuevo o una pantalla, un endpoint, una
  tabla o una prueba, y en el encargo de cada subagente que toque código. No reemplaza a CLAUDE.md: lo aterriza en código.
---

# Ecognia: arquitectura y forma de escribir el código

Regla de Carlos (8-dic-2026): esta skill se usa **siempre** que se toca código de Ecognia. Si algo de aquí choca con
`CLAUDE.md`, manda `CLAUDE.md`; si choca con el código real, manda el código y se corrige esta skill en el mismo PR.

Antes de leer código, pregúntale al mapa: `graphify def X`, `graphify callers X`, `graphify outline ARCHIVO`. Lee solo
las líneas que señale. Después de cambiar código, `graphify update .`.

## 1. El lenguaje y las capas

Todo es **TypeScript estricto** en un monorepo de npm workspaces (Node ≥ 20.9):

| Carpeta | Qué es | Con qué |
|---|---|---|
| `packages/shared` (`@ecovita/shared`) | Lo que viaja entre web y API: tipos y esquemas Zod, una sola vez | TypeScript + Zod |
| `apps/api` (`@ecovita/api`) | La API: rutas delgadas + servicios con SQL | Next.js 15 (route handlers), PostgreSQL (`pg`), JWT |
| `apps/web` (`@ecovita/web`) | La aplicación (SPA) | React 19, Vite, React Router, Tailwind v4, shadcn/ui |
| `sql/pg/NNN-*.sql` | Migraciones de la base | SQL de PostgreSQL, aplicadas con `node tools/sql-pg.mjs` |
| `e2e/` | Pruebas de punta a punta | Playwright, base ficticia (`e2e/semilla.sql`) |
| `tools/` | Revisores del CI (líneas, rutas, CSS, peso) | Node |

Nombres **en español** (archivos, funciones, variables, tablas): `listar`, `guardar`, `PaginaTareas`, `useVista`.
Comentarios que expliquen el **porqué** y con fecha cuando es una regla de Carlos. Sin comentarios que repitan el código.

## 2. Estructura de un módulo (la real, hoy)

```
packages/shared/src/<modulo>.ts               tipos y esquemas Zod; se exporta desde src/index.ts
apps/api/src/app/api/<modulo>/[accion]/route.ts   rutas delgadas: permiso, despacho por acción, json()
apps/api/src/modulos/<modulo>/
  comun.ts      SQL base, tipo Quien, filas → objetos, permisos finos (puede), errores
  leer.ts       lecturas (sel / uno)
  escribir.ts   escrituras (ej / tx), cada una a la bitácora
  <tema>.ts     lo demás por responsabilidad (exportar.ts, bandeja.ts…)
apps/web/src/modulos/<modulo>/
  Pagina<Modulo>.tsx   la pantalla de entrada (export con nombre)
  api.ts               claves de consulta + llamadas; las escrituras hacen invalidar()
  use<Algo>.ts         estado y lógica de la pantalla
  <Parte>.tsx          partes (Bandeja, ModalTarea…); una sección grande → subcarpeta
apps/web/src/modulos/registro.ts   UNA entrada: clave, ruta, permiso, Pagina: cargar(() => import(...)), datos a precargar
docs/modulos/<modulo>.md           ficha: lo que Carlos aprobó; nada de ella puede faltar
```

Ejemplo vivo y chico: `tareas` (web, API y shared). No se crean modelos Sequelize ni se lee el CRM PHP: lo que falte se
diseña aquí y se le propone a Carlos.

**Máximo 300 líneas por archivo** (`npm run limite-lineas`). Se divide por responsabilidad, no por tamaño.

## 3. API: ruta, permiso, SQL

Ruta delgada con un mapa de acciones (ver `apps/api/src/app/api/tareas/[accion]/route.ts`):

```ts
export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
export const GET = conAuth<P>('puede_ver_x', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = { listar: () => listar(q, s) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});
```

- **Permiso en cada endpoint:** `conAuth('puede_…')` (`lib/auth/guard.ts`); los permisos viven en
  `seguridad.usuario_permisos` y `superadmin` los tiene todos. Lo fino (dueño, rol) se revisa en el servicio.
- **SQL solo con `lib/pg.ts`:** `sel` (filas), `uno` (una o null), `ej` (filas afectadas), `tx(fn)` (transacción). Parámetros
  con nombre `:uid`, nunca texto pegado. Tablas con esquema (`agenda.tareas`, `seguridad.usuarios`).
- **Borrado lógico:** `deleted_at`; toda lista lleva `WHERE … deleted_at IS NULL`. Fechas `timestamptz`.
- **Errores:** `throw new HttpError(status, 'Mensaje para el usuario.', 'campo')`; mensajes en español con salida.
- **Escrituras y exportaciones van a la bitácora** con la `Peticion` (`peticionDe(req)`), como `exportarCitas`.
- **Tablas o columnas nuevas:** solo con una migración nueva `sql/pg/NNN-tema.sql` (número siguiente, idempotente).
  Nunca SQL con datos reales. El MySQL viejo solo se lee en /migracion.
- Archivos clínicos y firmas nunca públicos: `lib/imagenes.ts` / `lib/archivos.ts`, jamás una URL abierta.

## 4. Web: datos, estado, navegación

- Datos con `useConsulta(clave, pedir)` de `lib/consulta.ts` (la clave es la URL de la API): lo visto aparece al instante
  y se refresca detrás. Nunca `useEffect` + `api()` sueltos.
- Después de escribir: `invalidar('/api/<modulo>/')` (lo hace `api.ts` del módulo).
- Filtros, búsqueda, página y orden: `useVista('<clave>', inicial)`.
- Llamadas con `api<T>(url, init)` de `lib/api.ts`; errores como `ErrorApi`.
- Rutas solo en `modulos/registro.ts` (con `permiso`); enlaces con React Router (transición en `marco/transicion.ts`).
- Pantallas pesadas o secundarias, perezosas (`cargar(() => import(...))`). Presupuesto de JS inicial: 300 KB gzip.
- Imágenes con `urlArchivo()` (`lib/archivos.ts`). Nada abre el CRM viejo.

## 5. Interfaz: piezas, tokens y clases

Orden para elegir una pieza: **kit / `components/ecognia` → `components/ui` (shadcn) → crearla en `components/` y
agregarla a `/kit`**. Una pantalla nunca da estilo propio.

- `components/ui`: primitivas shadcn (Button, Card, Field, InputGroup, Dialog, Table…).
- `components/ecognia`: piezas de la casa (Aviso, Casilla, Lista, TarjetaTono, Acceso…).
- `kit/`: `Alternar` (2–3 opciones), `PestanasGoo` (3+ secciones), `Modal`, `Paginacion`, gráficas `kit/graficas/`.
- Tablas: la de Órdenes (`.ck-lista` + `.ck-filas`, columna «Acciones», paginación dentro).
- Gráficas Chart.js: **solo** con `Lienzo` (`@/kit/graficas/Lienzo`) o `Grafica`; nunca `new Chart` ni `Chart.register` en un
  módulo (arq-1). La configuración va con `useMemo`/`useCallback`; barras y calor con `GraficaBarras`/`MapaCalor` (no usan Chart.js).

Tailwind v4 con reglas R1–R14 (`docs/plan-css-propio.md` §6):
- **Tokens solo en `apps/web/src/estilos/tokens*.css`** (`@theme`). Si falta un color, animación o medida, se agrega ahí
  con su razón. Nada de `bg-[#…]`, `p-[13px]`, `style={{…}}` ni variantes `data-[…]` en `modulos/` (el contador
  `claseArbitraria` solo baja): usa estado de React y `cn()`.
- **Cero CSS nuevo en `modulos/`**, cero `!important`. `npm run css-tope` solo puede bajar.
- Clases repetidas de un módulo → un `clases.ts` con constantes comentadas (ejemplo: `modulos/login/clases.ts`).
- Variantes útiles: `dark:` (sigue `data-theme`), `animable:` (respeta movimiento reducido), `xxs:` (< 300 px).
- Un `border` suelto lleva `border-border` (si no, toma el color del texto).
- Acento con `var(--ck-acc)` / `usePaleta()`, nunca fijo; solo los colores semánticos son fijos.
- Identidad Ecognia (`docs/marca-ecognia.md` §10): paleta Ecognia por defecto, letra del sistema, la red y el hilo
  neuronal como símbolo, nada de «ECOMEDICC».
- Accesibilidad: etiquetas visibles, foco visible, objetivos ≥ 44 px en táctil, nada que dependa del mouse, contraste AA
  en claro y oscuro. Responsive de 240 a 1440 px sin texto cortado ni página ensanchada.
- CSP: sin JS ni estilos en línea en el HTML.

## 6. Pruebas y cierre

1. `npm run verificar` antes de cada commit (líneas, rutas, CSS, lint, vitest, tipos, secretos, build y peso).
2. Pruebas unitarias con vitest en `packages/*/test/` o `apps/*/test/` (`*.test.ts`), sobre todo cálculos (dinero, ITBIS, NCF); e2e en `e2e/flujos/N-tema.spec.ts` con el usuario ficticio.
   Selectores por rol y texto o por `data-*` estable, nunca por clases.
3. Capturas 1440 y 390 px en claro y oscuro (`tools/qa-responsive.cjs`, `tools/auditoria/capturas.cjs`) y axe limpio.
4. Antes de cerrar un módulo: `antislop-ui`, `unslop-ui --surface`, `critique` + `audit` + `polish` de `ecovita-diseno`,
   `npm run auditar-kit` sin ✗, ficha `docs/modulos/<modulo>.md` y `docs/modulos/README.md` al día.
5. Rama `modulo/<clave>`, PR hacia `main` con fusión automática, nunca en `main`. «Dónde quedamos» del traspaso al día.

## 7. Plantilla para un módulo nuevo

Ver `plantilla.md` en esta carpeta: los archivos mínimos (shared, ruta, servicio, `api.ts`, pantalla, registro, ficha,
migración y prueba) con el esqueleto de cada uno.
