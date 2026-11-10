# Reglas para trabajar en este repo

- Responde en español. Este repo (Ecovita-crm) es la migración a JS del CRM ECOMEDICC; la referencia del comportamiento actual es el repo
  `ecomedicalcare/carcopilator` (PHP). Antes de migrar un módulo, lee su sección en `MAPA-CRM.md` de ese repo
  (archivos, tablas, permisos) y su código PHP.
- La API usa **la misma base MySQL** que el PHP mientras convivan: no se renombran ni se borran tablas o columnas del CRM.
  Tablas nuevas, solo con un script en `sql/NNN-*.sql` idempotente (`CREATE TABLE IF NOT EXISTS`).
- Cada módulo migrado: tipos y esquemas Zod en `packages/shared`, modelo(s) en `apps/api/src/models`, endpoints en
  `apps/api/src/app/api/<modulo>` protegidos con `conAuth('puede_…')`, pantalla en `apps/web/src/pages` y entrada en el
  menú (`Layout.tsx`). Marca el avance en `docs/plan-migracion.md`.
- Mismos permisos que el PHP (`puede_*` de la tabla `permisos`; `superadmin` = todos).
- Diseño: la línea gráfica del CRM y `docs/guia-diseno-modulos.md` del repo PHP (pestañas liquid, `ck-btn`, scroll sin
  barra nativa, nada que dependa del mouse en táctil, celular/tablet/escritorio, claro y oscuro).
- Antes de cada commit: `npm run typecheck`, `npm run build` y `npm run escanear-secretos`.
- Nunca subas `.env`, claves, SQL con datos ni nada de pacientes. Para desarrollo, una base con datos ficticios.
