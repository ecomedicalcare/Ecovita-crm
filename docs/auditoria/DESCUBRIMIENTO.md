# Descubrimiento técnico de Ecognia (Fase 0 del sistema de auditores, 30-nov-2026)

Lo que cada auditor necesita saber antes de revisar. Plan: `docs/plan-auditores-crm-moderno.md`. Formato de hallazgos:
`estandares/_formato.md`. Cómo correr todo: `README.md`.

## Pila
- **Web:** React 19 + Vite + Tailwind v4 (`@tailwindcss/vite`, capas `theme, base, crm, components, utilities`). El kit va en `layer(crm)`.
- **API:** Next.js 15, solo rutas `/api/*`, con PostgreSQL. En producción, IIS + iisnode (`apps/api/server.js`).
- **Tipos y cálculos compartidos:** `packages/shared`. Sin i18n: todos los textos en español, en línea.

## Rutas y navegación
- `react-router-dom` 7 declarativo en `apps/web/src/main.tsx`. Unas 22 rutas fijas: acceso, `/tv`, `/pos`, `/validar/*`,
  `/privacidad`, `/legal`…
- **Módulos:** `apps/web/src/modulos/registro.ts` (`MODULOS: {clave, ruta, permiso, soloSuperadmin, datos, Pagina}`), unas 77
  rutas dentro de `<Marco>` → `<RequireAuth>` → `<Suspense fallback={<EsqueletoPagina/>}>`. El comodín muestra `PaginaPendiente`.
- **Carga:** `React.lazy` por pantalla. `precargarModulos()` (`marco/Marco.tsx:41`) baja todo en `requestIdleCallback`;
  `datos: () => precargar(...)` trae los datos al pasar el cursor o enfocar. Ante `vite:preloadError`, recarga una vez.
- **Menú:** `packages/shared/src/menu-ecognia.ts` (sobre `menu.generado.ts`, que no se edita a mano). Permisos en
  `permisos.generado.ts`.
- **Búsqueda y atajos:**
  - `marco/encabezado/Buscador.tsx`: Ctrl/⌘+K, «/» y la lupa en el celular; ignora acentos, con recientes y acciones.
  - `marco/barra/Atajos.tsx`: G+letra, «[», «?» y Esc.
  - Las capas que se cierran con Esc están en `kit/capas.ts`.

## Datos
- **`useConsulta`** (`apps/web/src/lib/consulta.ts`):
  - caché en memoria que muestra lo guardado y actualiza por detrás: 15 s de frescura, máximo 60 entradas;
  - una sola petición si varias pantallas piden lo mismo; la clave es la URL de la API;
  - `invalidar`, `precargar`, `useVista` (filtros que se conservan); `cadaMs` se pausa con la pestaña oculta o un modal abierto.
- **Cliente** (`apps/web/src/lib/api.ts`):
  - `api<T>()` y `ErrorApi`; tiempo máximo de 30 s para leer y 120 s para escribir;
  - access token solo en memoria (Bearer) y refresh en una cookie httpOnly; un 401 renueva una vez y reintenta.
- Sin React Query, Redux ni Zustand.

## Kit (`apps/web/src/kit/`)
- **CSS** en `kit/estilos/01…20` (`01-variables` sale del CRM PHP; `03-ck-base` tiene los tokens; `09-listas`,
  `10-responsive`, `19-estado-carga`, `20-graficas`), más `global/`, `marco-*`, `ecovita/` (hojas por módulo, paletas,
  `personalizar.css`) y `modulos/`.
- **Tokens:** `--ck-card, soft, bg, line, text, muted, ok, warn, danger, info, acc, acc2, sh, sh-hover, hi, r, ease, spring`
  (`03-ck-base.css:20-45`, con su versión oscura) y `--ck-hondo-*`. Además, unas 168 variables del PHP (`--sidebar-*`,
  `--shadow-*`, `--font-*`, `--glass-*`, `--z-*`) y la paleta `--eco-*`.
- **Acento:** `--ck-acc` (por defecto `#0d9488`, `@property <color>`); con `data-shell="v2"` toma `var(--eco-acc)` de la paleta
  (`data-pal`). En JS se lee con `usePaleta()`.
- **Personalizar:**
  - `marco/personalizar/ModalPersonalizar.tsx`; `marco/prepintado.ts` lee `crmPrefs` y pone `data-pal`, `data-density`
    (compacta, cómoda, amplia), `data-container` (fluido, encajado), `data-glass`, `data-motion` y `data-lista-*` en `<html>`;
  - reglas en `kit/estilos/marco-vidrio/41-shell-v2.css`.
- **Piezas** (`kit/index.ts`):
  - `Boton`, `BotonIcono`, `Modal` (`tamano`), `Panel` (cajón), `toast`, `confirmar`;
  - `PestanasGoo` (3 o más secciones), `Alternar` (2–3 opciones), `Paginacion`, `Autocompletar`, `MenuContextual`;
  - `EstadoCarga` (esqueleto `.ck-skel` → error con «Reintentar» → vacío → contenido), `FilasCargando`, `FilaVacia`,
    `FilaError`, `Vacio`;
  - `Entrada`, `AreaTexto`, `CampoValidado`, `Interruptor`, `Segmentado`, `Acordeon`, `LineaTiempo`, `SelectorColumnas`,
    `PadFirma`, `KpiChispa`.
- **Listas:** `.ck-lista` + `.ck-filas` con la columna «Acciones» y `Paginacion` dentro.
- **Íconos:** diccionario SVG propio (`kit/iconos/diccionario.json`, 434), nombres al estilo Lucide: `<Icono n="…"/>`.

## Responsive
- Hay unas 791 reglas `@media` y unas 45 `@container`, **sin una escala única**. Los cortes más usados son 640, 1100, 760,
  560, 900, 700, 420 y 520, y los `min-width` 768 y 1400. Los ultra pequeños usan 299.98 y 259.98.
- `kit/estilos/10-responsive.css`: `clamp()`, acciones a ≤640, `.ck-cifras` con `auto-fit` y container queries.
  Por debajo de 300 px la base es de 13 px, y por debajo de 260 px, de 12 px.
- **Capturas de los auditores:** 360, 768, 1024, 1366 y 1920 px. La revisión fina de 240 a 1440 px la hace `qa-responsive.cjs`.

## Modo oscuro
- `<html data-theme="dark">`, manejado por `kit/tema.ts`: elección manual, si no oscuro desde las 18:00, si no
  `prefers-color-scheme`. Claves `user-theme-preference` y `user-theme-manual`. En Tailwind, `@custom-variant dark`.
- **Contra el destello:** `iniciarTema()` y `prepintarMarco()` antes de `render`, más el telón `#eco-telon`
  (`lib/telon.ts`) y `meta color-scheme`. No hay script en línea, por la CSP.

## Gráficas
- `chart.js` 4. Piezas en `kit/graficas/`: `Grafica` (líneas y donas), `BarrasEstado`, `BarrasSeries`, `Barras3D`,
  `MapaCalor`, `Calor3D`, `BurbujaEstado`, `ConmutadorVista`, `TarjetaGrafica`. Tema en `kit/temaChart.ts`.
- 18 archivos importan `chart.js` directo: son candidatos a revisar con la regla 2D·3D.

## Formularios
- `useState` a mano con `Entrada`, `CampoValidado` y `validar`, sin librería de formularios. `zod` solo en la API y en shared.
- Validaciones comunes en `packages/shared/src/validaciones.ts` (`MENSAJES_VALIDACION`).

## Piloto: `/contactos`
- Pantallas en `apps/web/src/modulos/contactos/`: `PaginaContactos` (con `PestanasGoo` y filtros en la URL), `Lista`,
  `FormContacto` (`Modal lg` + `Alternar`), `EstadoCuenta` y `DatoPadron`.
- API: `/api/contactos/{lista, guardar, accion, importar_empresas, estado, estado_csv}`, que llama a
  `apps/api/src/modulos/maestros/`.

## Herramientas que reúsan los auditores
| Herramienta | Qué hace |
|---|---|
| `npm run auditar-kit` | Análisis estático de 13 criterios del kit → `docs/auditoria-kit.md` |
| `tools/qa-responsive.cjs` | Desbordes y texto cortado de 240 a 1440 px (web y API reales) |
| `tools/qa-saltos.cjs` | Saltos al tocar pestañas y filtros |
| `npm run presupuesto-peso` | JS y CSS iniciales con gzip (topes de 300 y 90 KB) |
| `tools/auditoria/levantar.sh` | Base ficticia, API, web y datos de muestra en local |
| `tools/auditoria/capturas.cjs` | Capturas por ruta × ancho × tema × estado, con métricas en JSON |
| `@axe-core/playwright`, `lighthouse`, `rollup-plugin-visualizer` | Accesibilidad, Web Vitals y peso por módulo (instalados el 30-nov) |
