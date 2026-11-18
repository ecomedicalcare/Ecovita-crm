# Plan · Documentos médicos (Recetas, Órdenes y referimientos, Certificados, Médico-legales, Plantillas, Vademécum)

> Pedido de Carlos (brief de otra IA): reordenar el menú con el grupo **Documentos médicos** y, al migrar esos módulos,
> seguir su modelo «con criterio y siguiendo lo ya establecido». Paso 1 (menú y rutas) hecho; el resto espera validación.

## Paso 1 · Menú y rutas ✅ (rama `modulo/menu-documentos`)

| Grupo | Ítems (ruta) |
|---|---|
| Módulos clínicos | Pacientes, Médicos, Historia clínica, Evaluación médica, Notas de evolución, PACS, Laboratorio (F2), Hospitalización (F3), Salud Ocupacional |
| **Documentos médicos** (nuevo, colapsable) | Recetas `/recetas` · Órdenes y referimientos `/ordenes` · Certificados médicos `/certificados` · Docs. médico-legales `/medico-legales` · Plantillas `/plantillas` · Vademécum `/vademecum` |

- Desaparecen el submenú «Receta Médica» y el nombre «Indicaciones médicas». El menú del CRM se sigue extrayendo de
  `crm-shell.php` (`menu.generado.ts`) y Ecognia lo reorganiza en `packages/shared/src/menu-ecognia.ts`.
- **Redirecciones** (reemplazan la entrada del historial): `/indicaciones?tipo=receta|general|reposo|dieta` → `/recetas`;
  `imagen` → `/ordenes?pestana=estudios`; `laboratorio` → `/ordenes?pestana=laboratorio`; `interconsulta` →
  `/ordenes?pestana=referimientos`; sin tipo → `/recetas` (se conservan los demás parámetros). `/documentos_legales` →
  `/medico-legales`.
- **Página puente:** cada ruta nueva abre la pantalla correcta del CRM (`indicaciones?vista=documentos&tipo=…`,
  `configuracion?tab=indicaciones` para Plantillas, `documentos_legales`).
- **Contadores:** Recetas (`rec_hoy`) y Órdenes (`ord_hoy`) por separado; también en las notificaciones.
- **Ctrl K:** Nueva receta, Nueva orden de estudio o laboratorio, Nuevo referimiento, Nuevo certificado (con su permiso;
  abren el CRM en otra pestaña hasta que el módulo se migre).
- **Atajos G + letra:** G I → Recetas (antes Indicaciones), G O → Órdenes, G V → Vademécum.
- **Permisos:** Recetas y Órdenes usan `puede_ver_indicaciones` (los mismos del CRM). Plantillas se ve con cualquiera de
  `puede_cfg_indicaciones`, `puede_editar_certificados` o `puede_gestionar_plantillas_doc`. No se crearon permisos nuevos.

## Lo que encontré en el CRM (fuente de verdad)

- **Tipos de `indicaciones_medicas`** (`im_tipos_base`): `laboratorio`, `imagen`, `interconsulta`, `reposo`, `dieta`,
  `receta`, `general`, **más tipos propios** creados en Configuración › Indicación médica (`indicacion_plantillas`).
- **Estados:** `activa` y `anulada`. «Impresa» no es un estado de `indicaciones_medicas`: es el contador
  `veces_impresa` (y la vigencia se calcula con `fecha_vencimiento`). «Impresa» sí es un estado de la tabla vieja
  `recetas_medicas` (`activa`, `impresa`, `vencida`), que aún valida su QR en `validar-receta.php`.
- **Numeración:** `PREFIJO-AAAA-NNNN` **por tipo** (`REC`, `LAB`, `IMG`, `INT`, `REP`, `DIE`, `IM`), correlativo por
  prefijo y año contando también la papelera. `IM-MIG-…` son registros migrados de `recetas_medicas`.
- **Plantillas** hoy están repartidas: `indicacion_plantillas` (Configuración, y además definen tipos propios),
  plantillas de certificados (`certificados-plantillas-admin.php`), de documentos legales
  (`documentos_legales_plantillas.php`) y de PACS.
- **Vacunas:** `hc_vacunas` ya guarda vacuna, dosis, fecha, próximo refuerzo, lote, lugar y notas.

## Discrepancias con el brief (necesito tu decisión)

1. **Base de datos (la más importante).** El brief pide PostgreSQL nuevo con ETL, `legacy_id`, `deleted_at` y auditoría
   única. La regla vigente del repo es que **la API usa la misma base MySQL que el PHP mientras convivan** (sin
   renombrar ni borrar; tablas nuevas solo con `sql/NNN-*.sql`). Si Ecognia escribe en PostgreSQL mientras el CRM sigue
   en producción, lo que se cree en un sistema no se verá en el otro. Opciones:
   - **A (recomendada):** seguir en MySQL ahora; las tablas nuevas (`documentos_medicos`, `receta_items`,
     `orden_items`, `referimientos`, catálogo de vacunas) se crean ya con el diseño del brief (`legacy_id`,
     `deleted_at`/`deleted_by`, numeración, código de verificación); el ETL a PostgreSQL se hace una sola vez cuando
     se apague el PHP.
   - **B:** PostgreSQL desde ya, con el CRM PHP en solo lectura para estos módulos (hay que cerrarlos en el PHP).
2. **«22 de 43 módulos migrados»:** ese número es el roadmap del CRM PHP. En Ecognia están migrados el marco, Login,
   Mi perfil, Usuarios y Pacientes.
3. **Plataforma:** la web es Vite + React y la API Next.js (no Next.js en la web).
4. **Tipos propios** de `indicacion_plantillas`: los mandé a **Recetas** (indicaciones generales). ¿Correcto, o alguno
   es una orden?
5. **Dos tablas de recetas:** `recetas_medicas` (vieja, con «impresa») e `indicaciones_medicas` tipo `receta`. Ambas
   pasan al motor nuevo; los QR de las dos deben seguir validando.
6. **Prefijos por tipo:** ya existen (`REC`, `LAB`, `IMG`, `INT`…). Propongo mantenerlos para los documentos nuevos
   (`REC`, `OES` orden de estudio, `OLB` laboratorio, `REF` referimiento) en lugar de inventar otros. ¿Te parece?
7. **Plantillas en el menú:** hoy se editan en Configuración (con `puede_cfg_*`). Resuelto en plantillas-1: cada pestaña
   aparece con su permiso y ya no se abre Configuración del CRM.
8. **Conteos reales y valores en producción:** no tengo acceso a la base de producción (solo la de pruebas con datos
   ficticios). Para confirmar tipos y estados reales necesito que corras, o me autorices a dejar listas, estas consultas
   de solo lectura:
   `SELECT tipo, estado, COUNT(*) FROM indicaciones_medicas GROUP BY tipo, estado;`
   `SELECT LEFT(numero_indicacion, 7), COUNT(*) FROM indicaciones_medicas GROUP BY 1;`
   `SELECT estado, COUNT(*) FROM recetas_medicas GROUP BY estado;`

## Pasos siguientes (después de tu validación)

2. Esquema (según la decisión 1) · 3. Recetas, Vademécum y Plantillas (✅ plantillas-1: `docs/modulos/plantillas.md`) · 4. Órdenes y referimientos (destino
externo/interno del laboratorio, resultado en PDF, vínculo orden → cita → estudio PACS → informe) · 5. Certificados
(servicios compartidos: PDF, QR, firma y exequátur, numeración, auditoría) · 6. Historia clínica (✅ historia-docs: `docs/modulos/historia_clinica.md`): pestaña Documentos con
secciones y acciones rápidas, «Receta con la activa», pestaña Vacunas con catálogo editable del MSP (sin inventar
calendarios) · 7. ETL y QA. Cada paso: migración, servicio, API, pantallas, pruebas, redirecciones y lista de paridad.
