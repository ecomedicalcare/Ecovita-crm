# Reglas para trabajar en este repo

- Responde en español. Este repo (Ecovita-crm) es la migración a React + Next.js del CRM ECOMEDICC (PHP). La referencia
  del comportamiento actual es el repo `ecomedicalcare/carcopilator`: antes de migrar un módulo, lee su sección en
  `MAPA-CRM.md` y su código PHP/JS/CSS.
- **Sigue `docs/flujo-migracion.md`** (es la regla de cada ronda): migrar tal cual el diseño y el comportamiento,
  con la estructura de módulos, el kit visual y la lista de paridad de `docs/modulos/<clave>.md`.
- **Máximo 300 líneas por archivo.** Si crece, se divide (componentes, hooks, servicios, una sección por subcarpeta).
  `npm run limite-lineas` lo revisa y el PR queda en rojo si se pasa.
- La API usa **la misma base MySQL** que el PHP mientras convivan: no se renombran ni se borran tablas o columnas del CRM.
  Tablas nuevas, solo con un script en `sql/NNN-*.sql` idempotente (`CREATE TABLE IF NOT EXISTS`).
- Mismos permisos que el PHP (`puede_*` de la tabla `permisos`; `superadmin` = todos): `conAuth('puede_…')` en cada
  endpoint y `permiso` en `apps/web/src/modulos/registro.ts`.
- Diseño: la línea gráfica del CRM y `docs/guia-diseno-modulos.md` del repo PHP, siempre con el kit `apps/web/src/kit/`
  (nada de estilos sueltos): pestañas liquid, `ck-btn`, scroll sin barra nativa, nada que dependa del mouse en táctil,
  celular/tablet/escritorio, claro y oscuro.
- Ramas: nunca trabajar en `main` (= lo publicado). Cada ronda en `modulo/<clave>` con PR hacia `main`; al fusionar se
  despliega solo. Antes de cada commit: `npm run verificar`. Al terminar un módulo, actualiza `docs/modulos/README.md`.
- Nunca subas `.env`, claves, SQL con datos ni nada de pacientes. Para desarrollo, una base con datos ficticios.
