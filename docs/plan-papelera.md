# Plan de la Papelera general (una pestaña por módulo)

> **Estado: aprobado v2 (1-ene-2027; Carlos aprobó P1–P5 tal como se recomiendan), reemplaza la del 29-nov.** Pedido de Carlos (1-ene): crear el módulo que falta,
> **Papelera**, que abarque todos los módulos que permiten eliminar, **cada uno con su pestaña**. Se revisó cómo lo hacía
> el CRM anterior y cómo lo hacen los CRM modernos (§2). Rondas `pap-0` … `pap-6` (§8). Decisiones P1–P5 (§9).

## 1. Dónde estamos hoy
- Los permisos ya existen (grupo «Papelera general» en Usuarios): `puede_ver_papelera`, `puede_restaurar_citas`
  («Restaurar elementos»), `puede_eliminar_permanente` y `puede_vaciar_papelera`. **Falta la pantalla**: el menú la tiene
  oculta (`menu-ecognia.ts`, `papelera: { oculto: true }`) y el contador `papelera_total` solo suma citas y pacientes.
- Lo borrado **ya se queda en su tabla** con `deleted_at` (casi todos los módulos). La papelera es una **vista** sobre
  eso: no se copia ni se mueve nada.
- Cada módulo resolvió su parte por su cuenta durante la Parte B, con piezas distintas:

| Pestaña | Borra con `deleted_at` | Restaurar hoy | Borrar para siempre hoy | Pantalla propia hoy |
|---|---|---|---|---|
| Agenda (citas) | sí | sí (Zafacón, 30 días, ajustable) | no | Zafacón |
| PACS | sí | sí | sí (con sus archivos) | sí |
| Evaluación médica | sí | por revisar (`papelera`) | no | sí |
| Consultorio (consultas) | sí | no | no | no |
| Historia clínica (alergias, vacunas…) | sí | solo alergias y vacunas | no | no |
| Recetas, órdenes y referimientos | sí | sí | no (solo «vaciar» con permiso) | sí |
| Médico-legales | sí | sí | no | sí |
| Empresas | sí (con motivo) | sí | no | modal |
| Certificados | sí | sí | permiso existe, sin pantalla | sí |
| Pacientes | sí | sí | permiso existe | sí |
| Notas de evolución | sí | por revisar (`papelera`) | no | sí |
| Ítems | sí | sí | sí (si nunca se usó) | sí |
| Inventario | sí | no | no | no |
| Seguros (ARS) | sí | no | no | no |
| Usuarios | sí | sí | sí | sí |
| Contactos | sí (si no tiene artículos ni órdenes) | no | no | no |

Conclusión: la mitad de las pestañas tienen que **ganar** restaurar, y cada papelera propia se ve y funciona distinto.

## 2. Qué se aprendió
**CRM anterior (PHP, solo como antecedente):** copiaba lo borrado a tablas aparte (`papelera_citas`, `logs_eliminados`),
cada módulo con su versión y su CSS, y tres crons la limpiaban. De ahí salieron los 4 permisos de arriba. No se porta nada.

**CRM modernos:**
| Producto | Cuánto guarda | Lo que vale copiar |
|---|---|---|
| Salesforce | 15 días | Papelera «mía» y «de toda la empresa»; al restaurar vuelven los registros hijos que se borraron con el padre |
| Microsoft Dynamics 365 | 30 días (ajustable) | El administrador activa la papelera por tabla y fija el plazo |
| Zoho CRM | 60 días | Filtro por módulo, por quién borró y por fecha; restaurar o borrar en lote |
| HubSpot | 90 días | Restaurar desde la propia lista del objeto; lo restaurado conserva su historial |
| Twenty / Attio / react-admin | — | «Borrados» es una **vista del mismo listado** (mismas columnas), con Restaurar y Destruir |
| Gmail, Linear, Notion | 30 días | Aviso «Deshacer» al instante; contador de «se borra en N días» en cada fila |

Patrones comunes que adoptamos: **Deshacer** en el aviso al borrar, **plazo visible** en cada fila, **restaurar en cascada**
(padre con hijos), **choques** al restaurar (p. ej. la misma cédula ya activa), **lote**, **borrar para siempre con
confirmación escrita** y todo en la bitácora. Diferencia médica: el **expediente clínico no se destruye** antes del plazo
legal (§5); en eso los CRM de salud (Epic, Medplum) solo «anulan» o «marcan con error», nunca borran.

## 3. Cómo se ve (`/papelera`)
```
Encabezado: Papelera · «124 elementos · 9 vencen esta semana»            [Vaciar vencidos]
PestanasGoo: Todo · Agenda 12 · PACS 3 · Evaluación · Consultorio · Historia · Recetas y órdenes · Médico-legales
             · Empresas · Certificados · Pacientes 9 · Notas · Ítems · Inventario · Seguros · Usuarios · Contactos
Filtros:     buscar · quién lo borró · desde/hasta · «solo lo que vence pronto»
Lista:       .ck-lista  ☐ | Elemento (título + paciente) | Borrado por · cuándo · motivo | Se borra en | Acciones
             Acciones: Ver · Restaurar · ⋯ (Borrar para siempre)
Barra lote:  N elegidos → Restaurar · Borrar para siempre
```
- **Una pestaña por módulo**, en el orden del menú, con su contador; solo aparecen las que el usuario puede ver. «Todo»
  junta las pestañas permitidas. En el celular, la fila de pestañas se desliza (kit), sin barra.
- La pestaña vive en la URL (`/papelera?tab=pacs`), así cada módulo enlaza directo a la suya.
- **Ver** abre el panel lateral del kit en solo lectura con lo que tenía el registro, quién, cuándo y el motivo. Un
  documento clínico se ve con la marca «En la papelera» y no se puede imprimir ni enviar.
- **Restaurar** muestra antes lo que arrastra («vuelve con sus 4 imágenes») y los choques; si choca, no restaura a ciegas.
- **Borrar para siempre** pide escribir el nombre del elemento (o «BORRAR» en lote) y la identidad de acciones delicadas
  (PR #735). No aparece en lo protegido por ley (§5).
- Estados del kit: esqueleto con la forma de la lista, vacío por pestaña («La papelera de PACS está vacía»), error con reintento.
- Tailwind + piezas Ecognia, sin CSS nuevo; responsive 240–1440 en claro y oscuro; reglas de espaciado.

## 4. En cada módulo
- Al borrar: aviso con **Deshacer** (unos segundos) y el motivo cuando el módulo lo pide.
- El botón «Papelera» de cada módulo **lleva a su pestaña** de la Papelera general. Se quitan las papeleras propias
  (Zafacón, modales de Empresas, Ítems, Usuarios…) para que haya **un solo lugar y una sola forma**.
- El Zafacón de la Agenda pasa a ser la pestaña Agenda; su ajuste `papelera_citas_dias` se vuelve el plazo de esa pestaña.

## 5. Plazos y lo que nunca se borra solo
- **Plazo por pestaña** (Configuración › Administración › Papelera): de fábrica **30 días**, de 1 a 365. Al vencer, un cron
  borra para siempre lo no protegido y le manda un resumen al administrador.
- **Protegido (expediente clínico):** consultas, historia, evaluaciones, notas de evolución, informes PACS firmados, recetas
  y órdenes emitidas, médico-legales firmados y certificados emitidos. Se pueden enviar a la papelera y restaurar, pero
  **no se destruyen** hasta que pase el plazo legal de conservación (lo confirma `asesor-legal` con la ley vigente). Al
  vencer su plazo de papelera quedan **archivados** (fuera de la lista, siguen en la base).
- **Fiscal** (facturas, e-CF, NCF, asientos, pagos): no entran; se **anulan**, como hoy.
- **Archivos** (imágenes PACS, adjuntos, firmas): siguen privados mientras el registro esté en la papelera; se borran del
  disco solo al borrar para siempre. Nunca se sirve un archivo de algo borrado fuera de la papelera.
- **Bitácora:** cada envío, restauración y borrado definitivo queda registrado y no se borra nunca.

## 6. Permisos
- **Papelera general:** `puede_ver_papelera` abre `/papelera` con todas las pestañas; `puede_restaurar_citas` restaura en
  cualquiera (se le cambia solo la etiqueta); `puede_eliminar_permanente` y `puede_vaciar_papelera` para lo definitivo.
- **Por módulo:** quien tiene la papelera de su módulo (`puede_ver_papelera_pacientes`, `puede_restaurar_pacs`…) ve solo
  esa pestaña. Los módulos que no tienen permisos de papelera (Evaluación, Notas, Inventario, Seguros, Contactos, Historia,
  Consultorio) usan su permiso de eliminar para ver y restaurar lo suyo.
- **Quien borró** puede deshacer lo suyo durante 24 h aunque no tenga permisos de papelera (P3).
- Todo se revisa en la API (`conAuth` por acción), no solo en la pantalla.

## 7. Cómo se construye
- **Registro único** `TIPOS_PAPELERA` en `packages/shared/src/papelera.ts`: por cada tipo, la pestaña, tabla, título y
  resumen de la fila, paciente si lo tiene, permisos, hijos para la cascada, archivos, choques (campos únicos) y si es
  protegido o fiscal. Añadir un módulo = añadir una entrada.
- **API** `/api/papelera/[accion]`: `resumen` (contadores), `lista` (una pestaña o todas, paginada), `detalle`,
  `restaurar`, `borrar` y `vaciar`. Cada tipo usa la función de restaurar de su módulo cuando ya existe (no se duplica la
  lógica); donde falta, se escribe en el módulo y la papelera la llama.
- **Datos:** migración `sql/pg/NNN-papelera.sql` que agrega `deleted_by` y `motivo_borrado` donde falten, índices parciales
  `WHERE deleted_at IS NOT NULL` y la tabla de plazos por tipo. `papelera_total` pasa a contar todas las pestañas.
- **Web:** módulo `modulos/papelera/` con la estructura de `ecognia-arquitectura`; pieza del kit `AvisoDeshacer`.

## 8. Rondas
| Ronda | Contenido | Hecho cuando |
|---|---|---|
| **pap-0** ✅ (Carlos aprobó el boceto el 1-ene-2027) | Ficha `docs/modulos/papelera.md` (con los cambios al plan que salieron de la revisión y de `docs/papelera-plazos-legales.md`); revisar tabla por tabla las 16 pestañas (`deleted_at`, `deleted_by`, motivo, hijos, archivos); `asesor-legal`: plazos del expediente; boceto en `/kit` | Carlos aprueba el boceto (P1–P5 ya aprobadas) |
| **pap-1** ✅ | Registro `TIPOS_PAPELERA`, migración y API (resumen, lista, detalle). Solo leer | `revisar-rutas` en verde; cada pestaña lista con datos ficticios (e2e `86-papelera`) |
| **pap-2** ✅ | Restaurar en todas las pestañas (cascada y choques); lo que falta en Evaluación, Notas, Consultorio, Historia, Inventario, Seguros y Contactos | Prueba por tipo: borrar → restaurar → queda igual (e2e `89-papelera-restaurar` y `90-papelera-efectos`) |
| **pap-3** ✅ | Página `/papelera`: pestañas, filtros, lista, lote, panel Ver, estados; menú y contador | Responsive 240–1440, claro y oscuro; `auditar-kit` sin ✗ |
| **pap-4** ✅ | Borrar para siempre y vaciar (con archivos y confirmación escrita), solo superadministrador; lo protegido a los 5 años, lo fiscal nunca | Prueba de que lo protegido no ofrece el botón ni la API lo acepta |
| **pap-5** ✅ | Cada módulo: aviso «Deshacer», botón a su pestaña, se quitan las papeleras propias | Ninguna papelera propia queda; `css-tope` baja |
| **pap-6** | Plazos en Configuración, cron de vencidos con resumen al administrador, aviso «vence pronto» | Prueba con fechas simuladas |

Al cerrar: `probador-botones`, `escritor-pruebas-modulo`, `auditor-contratos`, `guardian-espaciado`, `perfeccionador-ecognia`
(revisar) y su línea en `docs/novedades.md`.

## 9. Decisiones (aprobadas por Carlos el 1-ene-2027: las cinco recomendadas)
- **P1. Plazo:** 30 días de fábrica para todas las pestañas, ajustable de 1 a 365 por pestaña. *Recomendado.*
- **P2. Expediente clínico:** se envía a la papelera y se restaura, pero nunca se destruye antes del plazo legal; al vencer
  su plazo de papelera queda archivado. *Recomendado.*
- **P3. Deshacer propio:** quien borró algo lo puede restaurar durante 24 h sin permisos de papelera. *Recomendado.*
- **P4. Un solo lugar:** se quitan las papeleras propias de cada módulo y su botón lleva a su pestaña aquí. *Recomendado.*
  (La otra opción es dejar las propias y que la general solo las junte, con dos formas de hacer lo mismo.)
- **P5. Pestañas vacías:** se muestran con contador 0 (se sabe que existen). La otra opción es ocultarlas hasta que
  tengan algo. *Recomendado: mostrarlas.*
