# Decisiones de arquitectura (ADR)

Decisiones **permanentes**: no se reabren sin motivo nuevo. Para cambiar una, se agrega un ADR nuevo que diga que
reemplaza al anterior; el viejo no se borra. El estado actual del proyecto va en [`memoria.md`](memoria.md), no aquí.

Formato: **Decisión · Razón · Consecuencia · Fuente.** Las fechas y autores salen de los documentos de origen.

---

### ADR-001 · Migrar módulo por módulo, conviviendo con el PHP
- **Decisión:** el CRM PHP sigue en uso mientras Ecognia se construye en un subdominio; se migra un módulo a la vez.
- **Razón:** la clínica no puede parar; permite validar cada módulo contra el comportamiento real.
- **Consecuencia:** hay que traer lo último del PHP antes de cada ronda; no se avanza de módulo hasta cerrar el actual.
- **Fuente:** [`flujo-migracion.md`](flujo-migracion.md) §0 y §1.

### ADR-002 · Migrar es reestructurar, no copiar
- **Decisión:** se preservan todas las funciones (acciones, validaciones, cálculos, PDF, permisos, datos); solo cambian el
  estilo y el orden. Los errores del PHP no se replican: se corrigen y se anotan en la ficha.
- **Razón:** paridad funcional sin heredar deuda.
- **Fuente:** [`flujo-migracion.md`](flujo-migracion.md) §1 y §1c (Carlos).

### ADR-003 · Todo en TypeScript con monorepo
- **Decisión:** web, API y `packages/shared` en TypeScript, npm workspaces.
- **Razón:** los tipos y los esquemas Zod se escriben una vez y los usan los dos lados.

### ADR-004 · Web = React + Vite (SPA); API = Next.js solo con route handlers
- **Decisión:** la interfaz es una SPA (React 19, Vite 6, React Router 7); Next.js 15 se usa únicamente como API.
- **Razón:** el hosting es IIS con iisnode (SmarterASP): un solo sitio sirve ambos; no se necesita SSR.
- **Consecuencia:** la guía genérica de vibe coding propone Next.js de punta a punta; aquí **no** se aplica.
- **Fuente:** [`traspaso.md`](traspaso.md) §2, [`despliegue-smarterasp.md`](despliegue-smarterasp.md).

### ADR-005 · Kit CSS propio como base visual; Tailwind solo para maquetación
- **Decisión:** toda pieza visual sale de `apps/web/src/kit/` (~1 700 líneas de CSS en 20+ archivos); cada pieza se ve igual en todos los módulos y solo cambia el
  acento. Pestañas `PestanasGoo`, botones `ck-btn`, tablas `.ck-lista`.
- **Razón:** conservar la línea gráfica del CRM y que **Personalizar** (paleta, vidrio, densidad, claro/oscuro) funcione en todo.
- **Consecuencia:** Tailwind 4 sigue instalado y se usa para utilidades de maquetación, con sus colores enlazados a las variables `--ck-*` (`index.css`); el CSS del kit va en su propia capa. No se usan librerías de componentes. *(Corrección: una versión anterior de este documento decía «sin Tailwind»; era inexacta.)*
- **Fuente:** [`flujo-migracion.md`](flujo-migracion.md) §1b–1h (Carlos).

### ADR-006 · Base de datos: PostgreSQL ordenada, «camino A»
- **Decisión (Carlos, 13-nov-2026):** migrar toda la base a PostgreSQL con esquemas por área, `legacy_id`, `deleted_at` y
  auditoría única; Ecognia se desvincula del MySQL del PHP. Sequelize sale; se usa `pg.ts`.
- **Razón:** el MySQL del CRM no tiene llaves foráneas suficientes, tiene 140 columnas de permisos y 11 papeleras.
- **Consecuencia:** el MySQL solo se lee (copia en `/migracion`); el corte se hace al final.
- **Fuente:** [`postgres/plan.md`](postgres/plan.md).

### ADR-007 · Fechas en `timestamptz`; zona de negocio en el código
- **Decisión:** todas las fechas en `timestamptz`; `America/Santo_Domingo` se aplica con `AT TIME ZONE`.
- **Razón:** el servidor está en `America/Los_Angeles` y no somos dueños de la base.

### ADR-008 · Autenticación con JWT de vida corta y refresh rotativo
- **Decisión:** access token 15 min solo en memoria; refresh en cookie `httpOnly` que rota en cada uso y revoca la cadena
  si se reutiliza uno viejo. Hash de contraseña compatible con PHP (`$2y$`). `conAuth` revalida la cuenta en cada llamada.
- **Razón:** que quitar permisos o cerrar sesión surta efecto inmediato y sin guardar tokens en el navegador.
- **Fuente:** [`seguridad.md`](seguridad.md) (H-03, R-05, H-09).

### ADR-009 · Mismos permisos que el PHP
- **Decisión:** los `puede_*` de `seguridad.usuario_permisos` se conservan; `superadmin` = todos. Cada endpoint y cada ruta
  de la web declaran el suyo.
- **Razón:** que cada rol vea y haga exactamente lo mismo que hoy.

### ADR-010 · Máximo 300 líneas por archivo
- **Decisión:** límite duro, revisado por `npm run limite-lineas` en el CI.
- **Razón:** mantenibilidad y que la IA lea archivos completos sin gastar contexto.

### ADR-011 · Sin JavaScript en línea (CSP estricta)
- **Decisión:** el HTML generado usa `data-accion` + `activarDoc`. `script-src` solo suma `'wasm-unsafe-eval'` por OCR y
  código de barras (WebAssembly), con los motores servidos desde el propio sitio.
- **Fuente:** [`seguridad.md`](seguridad.md) (H-04, pacientes-5).

### ADR-012 · Borrado lógico y auditoría única
- **Decisión:** `deleted_at` en vez de borrar; las listas lo excluyen. Toda exportación queda en la bitácora.

### ADR-013 · Gráficas de barras y mapas de calor con vista 2D · 3D
- **Decisión (Carlos, 28-nov-2026):** `Alternar` 2D·3D y burbuja de estado; líneas y donas quedan en 2D.
- **Fuente:** [`flujo-migracion.md`](flujo-migracion.md) §1i.

### ADR-014 · Un chat por ronda; PR con fusión automática
- **Decisión (Carlos, 28-nov-2026):** ahorrar tokens: chat nuevo por ronda, PR con auto-merge, pocas capturas, decisiones
  agrupadas, agentes solo para leer mucho.
- **Fuente:** [`traspaso.md`](traspaso.md) §4.3.

### ADR-015 · Auditoría por agentes `auditor-*`
- **Decisión:** los agentes de `.claude/agents/` auditan por etapas y solo leen; los arreglos los aplica la sesión
  principal y **solo lo que Carlos apruebe**.
- **Fuente:** [`plan-auditoria-agentes.md`](plan-auditoria-agentes.md).

### ADR-016 · Eco IA y Communication Hub, al final
- **Decisión:** se construyen después de terminar la migración.
- **Fuente:** [`planes.md`](planes.md).

### ADR-017 · Pruebas automáticas: Vitest y Playwright en el CI
- **Decisión (aprobada por Carlos en la sesión del 28-nov-2026):** añadir **Vitest** para `packages/shared` y los cálculos
  de los servicios (ITBIS, totales, NCF, nómina, permisos) y **Playwright** (`--trace off`) para los flujos críticos de
  [`plan-pruebas.md`](plan-pruebas.md) §4, contra una base de datos **ficticia** en el CI.
- **Razón:** hoy el CI solo verifica de forma estática; los errores de cálculo o de flujo se descubren a mano.
- **Consecuencia:** nueva ronda `pruebas-1` (Vitest) y `pruebas-2` (Playwright); el check «revisar» las incluirá cuando estén estables.
- **Estado:** aprobada, **sin implementar**.

---
## Plantilla para un ADR nuevo
```
### ADR-0NN · Título corto
- **Decisión:** qué se decidió (y quién, si es de Carlos, con fecha).
- **Razón:** por qué.
- **Consecuencia:** qué cambia o se prohíbe a partir de ahora.
- **Reemplaza a:** ADR-0XX (si aplica).
- **Fuente:** documento o PR.
```
