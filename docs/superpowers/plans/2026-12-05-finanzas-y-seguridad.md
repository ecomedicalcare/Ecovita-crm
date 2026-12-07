# Finanzas + Seguridad de Ecognia: plan de ejecución por orden

> **REEMPLAZADO (Carlos, 7-dic-2026).** No se ejecuta. Manda `docs/plan-finanzas.md`. Lo útil de aquí pasó a la ronda
> **fin-14 · Integridad contable** de ese plan (triggers de cuadre e inmutabilidad, periodo cerrado, `idempotency_key`,
> `public_id` en lo financiero, pruebas de concurrencia y redondeo). La auditoría de seguridad por niveles sigue en
> `docs/plan-auditoria-seguridad.md` y va en la auditoría final. Rama, migraciones (079) y «sin PR» ya no aplican.

> **Para quien ejecute:** usar superpowers:executing-plans (o subagent-driven-development). Los pasos usan casillas `- [ ]`.

**Meta:** instalar las skills, agentes y guías de los tres documentos y ejecutar en orden la auditoría de seguridad y el cierre de brechas de los módulos financieros de Ecognia.

**Arquitectura:** primero herramientas (skills y agentes), luego seguridad (el documento financiero exige respetarla), luego finanzas partiendo de una auditoría de lo que ya existe, no de cero.

**Tech:** React 19 + Vite, Next.js 15 (solo API), PostgreSQL 16 (`sql/pg/NNN-*.sql`, última: 079), Zod, Vitest, plugins en `ecomedicalcare/ecovita-skills`.

**Fuentes (copiadas a este repo en la Tarea 1):** `docs/finanzas-traspaso-claude-code.md`, `docs/guias/ids-predecibles-idor.md`, `docs/plan-auditoria-seguridad.md`.

## Hallazgo que cambia el plan

El traspaso financiero supone construir desde cero. **Ya existe gran parte**: `contabilidad.*` (006), `finanzas.*` (007, 040), compras (048), conciliación (049), asiento único por venta (051, 058), ARS con lotes y glosas (069, 073-077), fin-1…fin-12 en `docs/plan-finanzas.md`, módulos `ventas, compras, contabilidad, fiscal, tesoreria, seguros` en `apps/api/src/modulos/`, y 2FA (`acceso/totp.ts`). Faltan: la skill `ecognia-guidance` (no existe en ningún repo), `public_id` (ninguna migración lo usa; solo citas tienen uuid, 068) y varios agentes. Por eso la Fase 0 del traspaso es una **brecha contra lo existente**, y las Fases 1-8 solo cubren lo que falte.

## Restricciones globales (de CLAUDE.md y los documentos)

- Rama `claude/focused-heisenberg-lwt4x8`; nunca `main`; sin PR salvo que Carlos lo pida. Español en todo.
- Máximo 300 líneas por archivo; `npm run verificar` antes de cada commit; migraciones solo en `sql/pg/NNN-*.sql`.
- Dinero `NUMERIC(18,2)`, tasas `NUMERIC(18,6)`, decimal.js en TS; asientos inmutables (reverso, no edición); `idempotency_key` en todo lo que asienta.
- Todo dato fiscal DGII (tipos, tasas, 606/607/608, fechas e-CF) se verifica contra fuente oficial antes de codificar; lo marcado ⚠️ lo confirma Carlos.
- Seguridad: auditoría **solo lectura**, un nivel a la vez, esperar «continúa»; pruebas dinámicas solo en staging; evidencia `archivo:línea` o «NO VERIFICADO».
- No copiar código de los repos de referencia (AGPL/GPL).

## Revisión de riesgos (sin prueba en tareas previas; cada uno recibe su prueba en la tarea indicada)

1. Dos usuarios facturan a la vez → NCF o n.º de asiento repetido (Tarea 11).
2. Reverso en un periodo cerrado o doble reverso del mismo asiento (Tarea 11).
3. Usuario A abre `/ventas/<id>` o descarga PDF de factura del usuario B; 403 vs 404 distinto (Tarea 8).
4. Redondeo de ITBIS/retenciones por línea vs por total produce centavos de diferencia con el mayor (Tarea 11).
5. Pago de ARS que cubre varias reclamaciones con glosas parciales deja saldo mal aplicado (Tarea 12).

---

## Bloque A · Instalación (hoy)

### Tarea 1: Fuentes en el repo y registro en el índice de planes
**Files:** Create `docs/finanzas-traspaso-claude-code.md`, `docs/guias/ids-predecibles-idor.md`, `docs/plan-auditoria-seguridad.md` (ya copiados); Modify `docs/planes.md` (2 filas: «Seguridad por niveles», «Traspaso financiero»), `CLAUDE.md` (una línea que apunte a `docs/planes.md`, no al plan completo).
- [x] Copiar los tres documentos.
- [ ] Añadir las filas a `docs/planes.md` con la regla vigente: «finanzas respeta IDOR/public_id desde el primer endpoint».
- [ ] `npm run limite-lineas` y `node tools/escanear-secretos.sh` (o el script equivalente en `tools/`) en verde. Commit «Docs: traspaso financiero, auditoría de seguridad y guía IDOR».

### Tarea 2: Skill `ecognia-guidance` (no existe todavía)
**Files:** Create en `ecovita-skills`: `plugins/ecognia/skills/ecognia-guidance/SKILL.md`, `guides/seguridad/ids-predecibles-idor.md` (la guía, con su front-matter), `guides/seguridad/auditoria-por-niveles.md` (resumen operativo de los Niveles 0-8 con enlace al plan completo), `cli/guidance.mjs` (`search <texto>`, `retrieve <id>`), `evals/ids-idor.json`; Modify `.claude-plugin/marketplace.json` y `scripts/sincronizar.mjs` si exige registro de plugins; Modify `Ecovita-crm/.claude/settings.json` (`ecognia@ecovita-skills`: true).
**Interfaces — Produce:** `node cli/guidance.mjs search "<q>" → lista {id,titulo,categoria}`; `retrieve <id> → markdown`. Las guías usan el front-matter del documento IDOR (`id, titulo, categoria, tags, aplica_a, severidad`); es el contrato que usa `ecognia-finanzas`.
- [ ] Escribir eval primero: `evals/ids-idor.json` con 4 casos (consulta solo `WHERE id=$1` → debe fallar; 403 vs 404 → fallar; `tenantId` desde el body → fallar; UUID sin filtro de alcance → fallar).
- [ ] Probar el CLI: `search idor` devuelve `ids-predecibles-idor`; `retrieve` devuelve el texto completo. Falla si no existe.
- [ ] Implementar CLI (lectura de front-matter con un parser mínimo, sin dependencias nuevas) y SKILL.md con «cuándo aplica».
- [ ] Commit en ecovita-skills.

### Tarea 3: Skill `ecognia-finanzas` (esqueleto del §12)
**Files:** Create `plugins/ecognia/skills/ecognia-finanzas/SKILL.md`, `guides/{libro-mayor,ventas-facturacion,cuentas-por-cobrar,cuentas-por-pagar,tesoreria-conciliacion,fiscal-rd,migracion-php-react,ui-financiera}.md`, `cli/` (reutiliza el de Tarea 2), `evals/`.
- [ ] Cada guía con las secciones: cuándo aplica, reglas obligatorias, ejemplo en el stack, errores comunes, checklist. Primero `libro-mayor.md` y `fiscal-rd.md`.
- [ ] Las rutas, esquemas (`contabilidad.*`, `finanzas.*`) y nombres de los ejemplos salen del repo real, no del SQL genérico del traspaso §6.
- [ ] `fiscal-rd.md` lleva cada dato DGII con `fuente:` y `verificado: AAAA-MM-DD`; los no verificados se marcan `⚠️ por verificar`.
- [ ] Evals mínimos de `libro-mayor`: nunca `number` para dinero; siempre reversar en vez de editar; asiento sin cuadre rechazado.
- [ ] Commit.

### Tarea 4: Agentes (§13) alineados con los que ya existen
**Files:** Create en `Ecovita-crm/.claude/agents/`: `arquitecto-contable.md`, `agente-fiscal-rd.md`, `agente-cobranza-ars.md`, `agente-cxp-tesoreria.md`, `agente-migracion.md`, `auditor-integridad.md`; Modify `auditor-seguridad.md` (añadir 4F y el checklist IDOR; cubre «auditor-seguridad-finanzas»), `auditor-ui.md` (añadir `ui-financiera`; cubre «auditor-ui-financiera»), `auditor-finanzas.md` (añadir referencia a `ecognia-finanzas`).
- [ ] Formato igual al de los agentes existentes (front-matter `name, description, tools`; auditores solo con Read/Glob/Grep/Bash).
- [ ] `auditor-integridad`: asientos cuadran, sin huecos de numeración, auxiliares = cuenta de control, sin UPDATE/DELETE sobre asientos; se corre en cada PR financiero.
- [ ] Añadir las filas a la tabla de `docs/traspaso.md` §4.2.

### Tarea 5: Activar en esta sesión
- [ ] `for d in /home/user/ecovita-skills/plugins/ecognia/skills/*/; do ln -sfn "$d" ~/.claude/skills/$(basename $d); done` (receta de `docs/traspaso.md` §4.2).
- [ ] Comprobar con `ListSkills` que aparecen `ecognia-guidance` y `ecognia-finanzas`. Actualizar «Dónde quedamos» en `docs/traspaso.md`.

---

## Bloque B · Seguridad (solo lectura, por niveles; espera «continúa» entre niveles)

### Tarea 6: Nivel 0 y 1 (Ola 1, días)
**Files:** Create `docs/auditoria/seguridad-n0-n1.md`. Usa agente `auditor-seguridad`.
- [ ] Antes de auditar, pedir a Carlos lo que falta: `web.config` real, configuración de SmarterASP, roles actuales, esquema de BD, si el PHP sigue público.
- [ ] Verificar por `curl` lo verificable (HTTPS/HSTS, `.env`, `.git`, cabeceras); lo demás «NO VERIFICADO».
- [ ] `gitleaks`/`tools/escanear-secretos.sh` en los 3 repos incluido historial.
- [ ] Informe en formato `ID (N#-##) | Severidad | Ubicación | …`, con estado de cada control y las 5 acciones más rentables. Detenerse.

### Tarea 7: Nivel 2 (Ola 2): identidad y acceso, con el inventario de IDs
**Files:** Create `docs/auditoria/seguridad-n2-inventario-ids.md`, `docs/auditoria/seguridad-n2.md`.
- [ ] Inventario de rutas con ID (`apps/api/app/api/**/route.ts`) × método × permiso × filtro por objeto; marcar los `WHERE id = :id` sueltos. Empezar por ventas, compras, tesorería, contabilidad, seguros.
- [ ] Verificar 2A-2C contra `acceso/totp.ts`, `acceso/dosPasos.ts` y JWT (MFA validado en servidor, token `mfa_pendiente` sin alcance).
- [ ] Matriz resultado esperado vs real con 3 usuarios en staging. Detenerse.

### Tarea 8: Corrección IDOR en lo financiero (antes de tocar finanzas)
**Files:** Create `sql/pg/081-public-id-finanzas.sql` (expandir: `public_id uuid NOT NULL DEFAULT gen_random_uuid()` + índice único en facturas, cobros, asientos, facturas de proveedor, reclamaciones ARS, conciliaciones), `apps/api/src/acceso/finanzas.ts` (`filtroFacturas(actor)` etc.), test `apps/api/src/acceso/finanzas.test.ts`; Modify rutas financieras.
**Interfaces:** `filtroX(actor: Actor, desde?: number): {sql: string; params: unknown[]}`, patrón de la guía; rol sin política → `FALSE`.
- [ ] Escribir primero pruebas de acceso cruzado por módulo financiero: dueño 200; otro rol/sede 404; sin sesión 401; ID numérico 404 tras la etapa 3; respuesta sin `id` interno; mismo 404 exista o no.
- [ ] Prueba de inventario en CI: falla si una ruta con `[id]` no está registrada con su política (extender `npm run revisar-rutas`).
- [ ] Implementar filtros y DTO con `public_id`; etapas 1→3 de la guía (las etapas 4-5 solo con aprobación de Carlos por los enlaces ya enviados).
- [ ] `npm run verificar` + pruebas; commit.

### Tarea 9: Niveles 3-7 (Olas 3 y 4)
- [ ] Un informe por nivel (`docs/auditoria/seguridad-nN.md`), cada uno con «continúa» de Carlos. Nivel 4F (antifraude, separación de funciones, numeración fiscal) se ejecuta junto con la Tarea 10. Nivel 8: informe final con tablero de madurez y decisiones para Carlos.

---

## Bloque C · Finanzas (parte de lo que existe)

### Tarea 10: Fase 0, brecha del traspaso contra Ecognia
**Files:** Create `docs/auditoria/finanzas-fase0.md`, `docs/adr/finanzas-001-decisiones-abiertas.md`. Agentes `arquitecto-contable`, `auditor-finanzas`, `auditor-datos`, `agente-migracion`.
- [ ] Tabla: cada requisito de §4, §6, §7 del traspaso → existe / parcial / falta, con `archivo:línea` (ej. ¿trigger de cuadre?, ¿bloqueo UPDATE/DELETE?, ¿`idempotency_key`?, ¿periodo cerrado rechaza?, ¿auxiliar = cuenta de control?).
- [ ] Inventario del PHP (`carcopilator/MAPA-CRM.md`) y del Excel ECO MEDIC CARE (pedir archivo a Carlos).
- [ ] **Una sola pregunta agrupada** a Carlos con las 10 de §19, marcando las que el repo ya responde (ej. servicios de salud con ITBIS exento por defecto en ventas, fin-1; nómina con plan propio `docs/plan-nomina.md`). Sin código de producción hasta que Carlos valide.

### Tarea 11: Fase 1, fundamentos contables (solo las brechas de Tarea 10)
**Files:** Create `sql/pg/082-ledger-integridad.sql` (triggers: cuadre al contabilizar, bloqueo UPDATE/DELETE de contabilizados, bloqueo en periodo cerrado, `idempotency_key`), `apps/api/src/modulos/contabilidad/*.test.ts`, `packages/shared/src/dinero.ts`.
- [ ] Pruebas de propiedad (fast-check o equivalente, aleatorias) que fallan primero: siempre cuadra; reverso deja saldo neto 0; el balance de comprobación suma 0; segundo reverso rechazado; reverso en periodo cerrado rechazado.
- [ ] Prueba de concurrencia: 20 emisiones paralelas de NCF y de n.º de asiento sin repetidos ni huecos (`INSERT … ON CONFLICT … RETURNING`).
- [ ] Prueba de redondeo: ITBIS por línea = por total con decimal.js; centavos conciliados con el mayor.
- [ ] Implementar migración y `dinero.ts` (`sumar`, `redondear2`, `aTasa6`) y migrar los usos de `number`.
- [ ] Aceptación (§16): desbalanceado imposible de guardar; periodo cerrado rechaza; `auditor-integridad` sin hallazgos.

### Tarea 12: Fases 2-3, ventas y CxC/ARS (brechas)
- [ ] Capa de emisión intercambiable NCF/e-CF; notas de crédito/débito referenciadas; anulación → 608.
- [ ] Aplicación de cobros a varias facturas con saldo a favor; antigüedad 0-30/31-60/61-90/+90; pago de ARS contra varias reclamaciones con glosas (prueba del riesgo 5).
- [ ] Aceptación: auxiliar de CxC = cuenta de control del mayor (prueba automática); estado de cuenta imprimible. Cada endpoint pasa los filtros de la Tarea 8.

### Tarea 13: Fase 4, CxP y tesorería (brechas)
- [ ] Facturas de proveedor con NCF validado y retenciones; programación, aprobación (≠ quien registra) y pago; cambio de datos bancarios de proveedor con alerta (4F).
- [ ] Conciliación bancaria cierra en cero diferencias; auxiliar de CxP = mayor.

### Tarea 14: Fase 5, fiscal DGII
- [ ] `agente-fiscal-rd` verifica tipos B/E, tasas, formatos 606/607/608 y calendario e-CF contra fuentes oficiales; registra cada dato con fuente y fecha en `fiscal-rd.md`.
- [ ] Generar 606/607/608 y comprobar contra el mayor; e-CF (XSD, firma, certificación) según el estado de fin-5/fin-6.

### Tarea 15: Fase 6, reportes y dashboards
- [ ] Estados financieros, flujo de caja, indicadores; exportaciones con permiso, bitácora y protección de fórmulas (3A); cuadran con el mayor; skeletons, 2D·3D con burbuja en gráficas de barras (regla de Carlos).

### Tarea 16: Fase 7, migración y operación en paralelo
- [ ] Scripts idempotentes MySQL/Excel → PostgreSQL con reporte de conciliación por periodo, tercero y cuenta; lista de excepciones revisada por Carlos; continuidad de las secuencias fiscales.

### Tarea 17: Fase 8, multi-tenant (solo si Carlos decide vender Ecognia)
- [ ] `tenant_id` en todas las tablas, RLS de PostgreSQL, pruebas de acceso cruzado entre inquilinos (Nivel 7). Si se decide **sí**, esto debe ir antes de la Tarea 11 para no migrar dos veces.

---

## Autorrevisión

- Cobertura: instalación (T1-5), 8 niveles de seguridad (T6-9), 8 fases financieras (T10-17), preguntas §19 (T10), agentes §13 (T4), IDOR completo (T8).
- Las Tareas 11-17 son deliberadamente de alto nivel: su contenido exacto depende del resultado de la Tarea 10 y de lo que Carlos valide; se detallan con este mismo formato al cerrar la Tarea 10.
- Dependencias: T2 → T3 → T4 → T5; T6 → T7 → T8 → T10; T10 → T11 → T12 → T13 → T14 → T15 → T16; T17 se decide en T10.
