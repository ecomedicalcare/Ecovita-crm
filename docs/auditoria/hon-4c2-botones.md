# hon-4c2 · Prueba de botones de Nómina (BTN)

Agente `probador-botones` · 18-dic-2026 · estándar `docs/auditoria/estandares/botones.md` · formato `_formato.md`.
Entorno local con datos FICTICIOS (base `e2e`, API 4000 y web 5173 en vite preview). Usuarios `e2e` y `e2e2`. Se creó
`e2e2` (superadmin, misma clave ficticia) con SQL, porque la base no lo tenía y las aprobaciones piden otra persona.
Escritorio 1440 px en claro; celular 390 px táctil en oscuro. Las capturas quedan en el scratchpad
(`/tmp/claude-0/s/061229792300/scratchpad/btn/`) y no se suben.

## Hallazgos

| ID | Sev. | Pantalla | Paso | Esperado | Real | Evidencia | Causa probable |
|---|---|---|---|---|---|---|---|
| BTN-hon4c2-001 | Crítico | /nomina › Quincenas | «Regalía 2026», o ⋯ › «Bonificación 2025» con utilidad y nota › «Calcular» | Calcula la corrida especial y la abre | `POST /api/nomina/calcular-especial` → **500** «Error interno del servidor» siempre. La API da PostgreSQL 42P10 (`infer_arbiter_indexes`) | `bonif-500.png`, api.log 42P10, 1440 y 390 | `apps/api/src/modulos/nomina/especiales-escribir.ts:36-37` usa `ON CONFLICT (tipo, anio) WHERE tipo <> 'quincena'`, pero `sql/pg/109-nomina-liquidacion.sql:7-8` cambió el índice a `WHERE tipo IN ('regalia','bonificacion')`. PostgreSQL no encuentra el índice. Web: `quincenas/Quincenas.tsx:29-30`, `quincenas/ModalBonificacion.tsx:31` y `quincenas/DetalleQuincena.tsx:125` (recalcular la regalía). Corrección: el mismo predicado que el índice |
| BTN-hon4c2-002 | Crítico | /nomina › Empleados | ⋯ › «Eliminar (registro por error)» › Eliminar, en un empleado que tiene recibos en la quincena calculada, salario, marca de ponche, novedad aprobada y préstamo | Debe rechazarlo (o mandar a «Registrar salida»), porque ya tiene movimientos | Lo borra sin revisar nada. La 2.ª quincena de diciembre queda con 2 recibos (RD$ 30,282.34 de neto) de empleados borrados, y la API la sigue dando como aprobable (`permisos.aprobar: true`) | `GET /api/nomina/quincena?id=1` después de borrar | `apps/api/src/modulos/nomina/empleados-escribir.ts:143-151` (`eliminarEmpleado` hace `UPDATE … deleted_at` sin mirar recibos, préstamos, novedades ni marcas). Web: `Empleados.tsx:26-29,75` |
| BTN-hon4c2-003 | Importante | Kit `Panel`: «Resumen» de la franja, recibo de la quincena, panel del préstamo | Abrir el panel | El foco entra al panel (botón Cerrar) | El foco se queda en el botón que lo abrió (`activeElement` fuera del `aside`). Pasa en 1440 en todas las pestañas de /nomina | Barrido `foco=false` | `apps/web/src/kit/Panel.tsx:40-44`: `onOpenAutoFocus` enfoca `.ck-iconbtn` cuando el `aside` todavía es `invisible` (`components/ecognia/puente-kit.css:167`, visible solo con `.is-open`), y `focus()` no hace nada. Es pieza del kit: afecta a todos los módulos |
| BTN-hon4c2-004 | Importante | /nomina › Quincenas › liquidación de salida | ⋯ › «Anular la liquidación» › nota › Anular | Anula, vuelve a la lista y no deja errores | Anula y vuelve, pero deja `GET /api/nomina/quincena?id=2` → 404 y un `console.error` | Escucha de consola y red, 1440 | `apps/web/src/modulos/nomina/quincenas/accionesLiquidacion.ts:24-28`: `hacer()` invalida la consulta del detalle abierto antes de `volver()`, y el detalle vuelve a pedir un período borrado |
| BTN-hon4c2-005 | Mejora | Ficha del empleado › Familia y formación | «Agregar dependiente» › «Guardar» vacío | Aviso en el campo, sin petición | Manda `POST nomina/dependiente` → 400 (con `console.error`). El aviso sale como toast | 1440 | `apps/web/src/modulos/nomina/ficha/Familia.tsx:39-51`: no valida en el cliente |
| BTN-hon4c2-006 | Mejora | /nomina › Ausencias | «Nueva ausencia» con el empleado unido al propio usuario | Que no lo ofrezca, o que avise antes | 403 «No registras ausencias a tu nombre…» (explicado) | 1440 | `apps/web/src/modulos/nomina/novedades/ElegirEmpleado.tsx:13` no quita al propio empleado. La API lo frena en `ausencias-escribir.ts:39` |
| BTN-hon4c2-007 | Mejora | /ponchar | «Marcar entrada» con la sede sin ubicación | Avisar antes de tocar | 409 «Tu sede todavía no tiene ubicación…» (explicado) | 1440 | `apps/web/src/modulos/ponchar/PaginaPonchar.tsx`: el botón se habilita sin mirar la ubicación de la sede |
| BTN-hon4c2-008 | Mejora | /nomina › Quincenas | «Aprobar» en una base sin el catálogo contable | Avisar antes de aprobar | 409 «Falta en Contabilidad › Catálogo base…» (explicado, con salida) | 1440 | `quincenas-leer.ts:91` da `aprobar` sin mirar el catálogo |

## Lo que funciona (probado)
- Pestañas de /nomina (9), subpestañas de Ponche (4) y de Honorarios (5), y la dirección `?pestana=` al recargar.
- Empleado nuevo: vacío → errores en el campo; cédula mala → 400 explicado; doble clic → **un** POST. Se guarda, se ve
  en la lista y sigue ahí al recargar.
- Ficha (6 secciones): guardar datos; registrar salario (vacío → `required`, doble clic → 1 POST); dependiente y formación
  (agregar, y quitar con confirmación: Cancelar no cambia nada); documento (subir, ver, descargar un `%PDF` y quitar).
- Quincena: calcular y recalcular (con confirmación); recibo (Esc y X); Exportar a Excel (CSV con BOM). Aprobar con nota
  pasa por otra persona.
- Salida y liquidación: modal con errores; doble clic → 1 POST. En la liquidación: corregir, Comunicación a Trabajo y
  recibo de descargo (imprime y queda en la bitácora), Excel con BOM, anotar y anular (Cancelar no cambia nada).
- Novedad, ausencia y préstamo: alta con errores y 1 POST; aprobar con `e2e2`. Rechazar, Quitar y Anular piden
  confirmación, y Cancelar no cambia nada.
- Reportes: los 4 de nómina y los 2 de honorarios dan CSV con BOM; Imprimir funciona. Todo queda en `sistema.auditoria`.
- Honorarios: Nueva regla (errores, guardar, sigue al recargar, quitar con confirmación), Historial, Excepción, Acuerdo,
  Constancias, Anotar ARS, «Calcular el mes» → LH en borrador. En el detalle: imprimir; Ajuste y Objeción (errores y
  Cancelar); enviar y anular con confirmación.
- /mis-honorarios: 3 pestañas, ver e imprimir la liquidación. /ponchar: PIN (errores y guardar), pedir corrección (errores).
  /kiosco-ponche: sede, PIN con teclado, foto y marcar entrada (doble clic → 1 POST).
- Configuraciones › Nómina y personal: las 8 secciones. Abren sus modales (foco dentro, Esc): Nuevo valor, Nuevo
  concepto, 21 ediciones de concepto, 3 «Agregar» de Estructura, formatos de banco y declaraciones, turno, ubicación,
  reloj y código. Departamento: alta, sigue al recargar, y eliminar con confirmación. Guardar en Honorarios y en Ponche:
  reglas da 1 POST.
- 390 px táctil en oscuro: Empleados, Quincenas, Novedades, Honorarios › Liquidaciones, /mis-honorarios y Estructura
  tienen los mismos controles y responden (las pestañas pasan a «Más secciones», y Regalía pasa al menú ⋯).

## No cubierto (falta en la base ficticia)
- Aprobar, pagar, archivo del banco, enviar volantes, reabrir e imprimir el volante de una quincena aprobada: la base no
  tiene el catálogo contable (BTN-hon4c2-008) y no se cargó, para no cambiar la configuración compartida.
- Aprobar y pagar una liquidación de honorarios: el mes no ha terminado, así que queda en borrador. /volante (enlace público
  de un solo uso): necesita enviar los volantes.
- Declaraciones: no hay quincenas aprobadas, así que no hay nada que exportar ni presentar. Importar empleados se abrió y se
  cerró, pero no se subió ningún archivo.
- Lo que cambia la configuración de ley (Confirmar microempresa, Cargar la oficial, Guardar formatos) no se tocó.

## Datos que quedaron en la base e2e (todos ficticios, «PRUEBA BTN»)
- Quincena «2.ª de diciembre de 2026» (id 1), calculada, con 2 recibos de los empleados PRUEBA BTN, que ya están
  eliminados. No hay botón para borrarla: es el efecto de BTN-hon4c2-002.
- Una novedad aprobada (no tiene acción para quitarla), una marca de ponche, el PIN del kiosco y el período de liquidación
  anulado.
- Honorarios: la regla general quitada y LH-00004 anulada (quedan en el historial).
- El usuario `e2e2` (id 2).
- El préstamo y la ausencia se anularon, y el departamento se eliminó.

## JSON (auditor-orquestador)
```json
{"agente":"probador-botones","fecha":"2026-12-18","alcance":"Nómina completa (hon-4c2): /nomina, /mis-honorarios, /ponchar, /kiosco-ponche, Configuraciones › Nómina y personal","hallazgos":[
{"id":"BTN-hon4c2-001","severidad":"Crítico","modulo":"nomina","ruta":"/nomina?pestana=quincenas","archivo":"apps/api/src/modulos/nomina/especiales-escribir.ts","linea":37,"que":"Regalía y Bonificación dan 500 (PostgreSQL 42P10) siempre","porque":"ON CONFLICT con WHERE tipo <> 'quincena' no coincide con el índice periodos_especial_uq de la migración 109","estandar":"botones.md §2","correccion":"ON CONFLICT (tipo, anio) WHERE tipo IN ('regalia', 'bonificacion') DO NOTHING","esfuerzo":"S","captura":"bonif-500.png"},
{"id":"BTN-hon4c2-002","severidad":"Crítico","modulo":"nomina","ruta":"/nomina","archivo":"apps/api/src/modulos/nomina/empleados-escribir.ts","linea":143,"que":"Eliminar (registro por error) borra un empleado con recibos, préstamos, novedades y marcas","porque":"Deja una quincena calculada y aprobable con recibos de empleados borrados","estandar":"botones.md §4-5","correccion":"409 si tiene recibos, préstamos, novedades o marcas; sugerir Registrar salida","esfuerzo":"S","captura":""},
{"id":"BTN-hon4c2-003","severidad":"Importante","modulo":"kit","ruta":"/nomina","archivo":"apps/web/src/kit/Panel.tsx","linea":40,"que":"El Panel lateral no mete el foco al abrir","porque":"Enfoca el botón Cerrar cuando el aside aún es invisible","estandar":"botones.md §3","correccion":"Enfocar al terminar la transición (cuando visible) o quitar invisible del estado inicial","esfuerzo":"S","captura":""},
{"id":"BTN-hon4c2-004","severidad":"Importante","modulo":"nomina","ruta":"/nomina?pestana=quincenas","archivo":"apps/web/src/modulos/nomina/quincenas/accionesLiquidacion.ts","linea":28,"que":"Anular la liquidación deja un GET 404 y un console.error","porque":"Se invalida el detalle abierto antes de volver","estandar":"botones.md §2","correccion":"volver() antes de invalidar o sacar el detalle de la invalidación","esfuerzo":"S","captura":""},
{"id":"BTN-hon4c2-005","severidad":"Mejora","modulo":"nomina","ruta":"/nomina","archivo":"apps/web/src/modulos/nomina/ficha/Familia.tsx","linea":50,"que":"Dependiente vacío manda POST y recibe 400","porque":"No valida en el cliente","estandar":"botones.md §4","correccion":"Validar el nombre antes de enviar, con el aviso en el campo","esfuerzo":"S","captura":""},
{"id":"BTN-hon4c2-006","severidad":"Mejora","modulo":"nomina","ruta":"/nomina?pestana=ausencias","archivo":"apps/web/src/modulos/nomina/novedades/ElegirEmpleado.tsx","linea":13,"que":"Ofrece al propio empleado y la API da 403","porque":"Botón que lleva a un 403 conocido","estandar":"botones.md §1","correccion":"Excluir al empleado del usuario o avisar al elegirlo","esfuerzo":"S","captura":""},
{"id":"BTN-hon4c2-007","severidad":"Mejora","modulo":"ponchar","ruta":"/ponchar","archivo":"apps/web/src/modulos/ponchar/PaginaPonchar.tsx","linea":0,"que":"Marcar entrada habilitado sin ubicación de sede (409)","porque":"Se entera después de tocar","estandar":"botones.md §1","correccion":"Deshabilitar con el motivo visible","esfuerzo":"S","captura":"ponchar.png"},
{"id":"BTN-hon4c2-008","severidad":"Mejora","modulo":"nomina","ruta":"/nomina?pestana=quincenas","archivo":"apps/api/src/modulos/nomina/quincenas-leer.ts","linea":91,"que":"Aprobar visible sin catálogo contable (409)","porque":"Se entera al final","estandar":"botones.md §1","correccion":"Incluir el catálogo en el motivo de no aprobar","esfuerzo":"S","captura":""}
]}
```
