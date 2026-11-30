# Revisión del documento de arquitectura hecho por otra IA (30-nov-2026)

Carlos recibió un PDF, «Documento técnico de arquitectura de Ecognia», hecho por otra IA. Esta es la revisión contra el
repositorio real, para que lo que dice no se tome como cierto sin comprobarlo.

## 1. Lo que está bien (coincide con el repo)
- **Pila:** React 19, Vite, TypeScript, Next.js solo como API (route handlers), PostgreSQL con `sel`/`uno`/`ej`/`tx`, JWT,
  monorepo con `packages/shared`, GitHub Actions y SmarterASP (IIS + iisnode).
- **Forma de trabajo:**
  - módulo por módulo, con su ficha de paridad;
  - 300 líneas por archivo;
  - `conAuth` en cada ruta, revisado por `revisar-rutas`;
  - kit propio con tokens `--ck-*`;
  - CSP sin JS en línea;
  - archivos clínicos privados;
  - exportaciones registradas en la bitácora;
  - `deleted_at`, `legacy_id` y `timestamptz`.
- **Convivencia con el PHP:** el MySQL solo se lee para la copia y al final se hace el corte.
- **Sus 4 riesgos son reales:**
  - no hay pruebas automáticas;
  - el kit propio exige disciplina;
  - Next.js se usa solo como API por el hosting;
  - el PHP sigue cambiando durante la convivencia.

## 2. Lo que no es exacto
- Cita documentos que **no existen** en el repo: `docs/indice.md`, `docs/arquitectura.md`, `docs/decisiones.md` («17 ADR»,
  con un «ADR-017» que aprobaría Vitest y Playwright), `docs/plan-pruebas.md` y `en-curso.md`.
- Lo que sí existe:
  - la coordinación entre cuentas está en `docs/traspaso.md` («En curso»);
  - los planes, en `docs/planes.md`;
  - las reglas, en `CLAUDE.md`.
- Dice 78 migraciones: hoy son 79 (`079-archivos-copiados.sql`). Es un detalle, pero muestra que es una foto que envejece.
- Faltan cosas que pesan:
  - los PDF se generan como imagen (html2canvas + jsPDF): `docs/plan-editores-impresos.md`, opt-2;
  - no hay tiempo real ni Redis: `docs/plan-centro-seguridad.md` §8;
  - el POS funciona sin conexión;
  - la fuente única del dinero es `agenda/dinero.ts`, comprobada con `tools/cuadre.sql`.

## 3. Lo que se suma a «En curso» (por prioridad)
| # | Acción | Por qué | Dónde |
|---|---|---|---|
| A1 | **Pruebas automáticas mínimas:** Vitest para los cálculos de dinero (`calcularTotales`, `dinero.ts`, cuadre de caja, ITBIS) y Playwright para 5 flujos (login, cita → cobro → factura, POS, emitir e-CF, cierre de caja). Corren en el check «revisar» | El riesgo más grande que señala el documento y el más barato de bajar: hoy un cambio puede romper el dinero sin que el CI lo note. El agente `auditor-pruebas` ya existe para proponerlas | Nuevo `docs/plan-pruebas.md`, ronda `test-1` |
| A2 | **Documentar la arquitectura de verdad:** `docs/arquitectura.md` corto (lo bueno de este PDF, corregido) y `docs/decisiones.md` con las decisiones que ya tomó Carlos (PostgreSQL camino A, Next.js solo API por IIS, kit propio, una secuencia NCF, SSE en lugar de sockets…) | Que una persona o IA nueva no tenga que adivinar, y que nadie cite documentos que no existen | `docs/` |
| A3 | **Protección de la rama `main`** con el check «revisar» obligatorio | Sin eso, la fusión automática de GitHub no funciona; con eso, los PR se fusionan solos | Carlos: GitHub › Settings › Branches |
| A4 | **Revisar el riesgo del hosting** (IIS + iisnode, un solo servidor): copias, reinicios, memoria para PDF y OCR, y si conviene un VPS más adelante | Afecta al Centro de seguridad (Redis, S4) y al motor del PDF (Chromium, opt-2) | `docs/pendientes-produccion.md` |

Las acciones A1 y A2 se hacen en un chat nuevo, sin tocar módulos. La A3 la hace Carlos.
