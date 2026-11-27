# ag-5 · Roles, permisos y bitácora de la Agenda (27-nov-2026)

Ronda ag-5 de `docs/plan-auditoria-agenda.md`. Revisión del código de `/api/agenda/:accion` acción por acción (script de
lectura) y de la pantalla, con un usuario de recepción ficticio para las partes nuevas (ag-1, ag-3, fin-9a).

## Escrituras (POST): 23 acciones
Todas piden su permiso (`exigir` / `puede`, los `puede_*` del PHP o los de Ecognia que heredan de uno del PHP) y quedan en la
bitácora, salvo `serie_previa`, que solo lee (vista previa de citas repetidas). Sin hallazgos.

## Lecturas (GET): 21 acciones
- Todas pasan primero por «Ver citas» en la ruta.
- Las que muestran dinero (resumen del día, KPI, reporte anual) lo dan a cualquiera con «Ver citas»: es la decisión de
  Carlos que ya estaba en el PHP (`api-agenda.php`, «el costo lo ve cualquiera con acceso a Agenda»). Igual.
- La producción por médico pide además «Ver facturas» (ag-2d) y la pantalla oculta los montos sin él.
- El detalle de la cita (ag-3) solo trae la factura, PACS, la evaluación y las alergias con su permiso. Probado:
  recepción sin «Ver facturas» ni PACS los recibe vacíos.
- Exportar citas (PDF/CSV) y el recibo quedan en la bitácora; imprimir el cierre también (`cierre_impreso`).

## Pantalla
- Los botones de cada acción se muestran solo con su permiso (`op.perm`): editar, cobrar, anular o corregir el cobro,
  papelera, sobrecupo, recordatorios, lista de espera (agregar y agendar), serie (mover y cancelar).
- «Avisos y recordatorios» y «Pantalla TV» se abren para todos; sin «Configurar el sistema» quedan de solo lectura y la TV
  dice que no está compartida (no hay errores 403 a la vista).

## Propuestas menores (para Carlos; no cambian datos)
| # | Hallazgo | Propuesta |
|---|---|---|
| R1 | «Pantalla TV» aparece a quien no puede ni compartirla ni llamar turnos | Ocultarla sin «Cambiar estado» ni «Configurar el sistema» |
| R2 | El ticket de turno no queda en la bitácora (el recibo sí) | Registrar la impresión del ticket |
| R3 | «Corregir el cobro» se decide por el rol (admin/superadmin) y no por un permiso | Dejarlo así (paridad con el PHP) o crear un permiso de Ecognia |
