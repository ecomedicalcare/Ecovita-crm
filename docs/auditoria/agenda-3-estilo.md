# ag-3 · Estilo y parámetros de los modales y del panel lateral (27-nov-2026)

Ronda ag-3 de `docs/plan-auditoria-agenda.md` §5. Se revisó con capturas a 1280 px (claro) y 375 px (oscuro): el panel de la
cita (`Detalle.tsx`), Cobrar (`cobro/ModalCobro.tsx`), Lista de espera, Nueva cita (ya revisado en ag-1) y Cierre de caja.
Ninguna pieza ensancha la página ni se corta en 375 px; todas usan `Modal`/`Panel` del kit y en el celular salen como hoja.

## Panel lateral de la cita: lo que muestra hoy y lo que falta
| Bloque (plan §5) | Hoy | Falta |
|---|---|---|
| Encabezado | Nombre, estado, origen; teléfono, WhatsApp, correo, «Avisar»; cédula, edad, sexo y nacionalidad; enlace a la ficha | **Alertas clínicas** (alergias, embarazo) para quien tiene permiso de historia clínica |
| Cita | Fecha, hora y duración; médico; estudios con su médico; llegada y espera; serie | **Sala o equipo** de cada estudio (ag-1c); **línea de tiempo del estado** (agendada → confirmada → llegó → en atención → completada); **quién agendó** |
| Dinero | Costo, descuento, ARS y lo que paga el paciente; cobrada o sin cobrar, método y cuenta; recibo; quién cobró y asiento | **La factura con su NCF y enlace a Ventas**; **notas de crédito y devoluciones** de esa factura |
| Clínico | Receta adjunta (imagen) | **PACS** (estudio y su estado), **evaluación médica**, **insumos** consumidos o faltantes |
| Avisos | Notificaciones enviadas o fallidas; último recordatorio | — |
| Acciones | La principal según el estado y el menú «Cambiar estado», con permisos | — |
| Historial | Cambios con quién y cuándo | **Textos internos a la vista** («cobrar → completada», «crear → pendiente»): deben decir «Cobró y completó», «Agendó» |

## Modales: hallazgos
| # | Pieza | Hallazgo | Propuesta |
|---|---|---|---|
| E1 | Cobrar | El título no dice de quién ni cuándo («Cobrar cita» · nombre) | «Cobrar la cita de Ana F. · lun 7 dic, 11:00 a. m.»; subtítulo con lo que paga y la ARS si cubre |
| E2 | Panel | Historial con las claves internas (cobrar, crear, cambiar_estado) | Frases en español: Agendó, Confirmó, Llegó, Pasó a atención, Completó, Cobró, Movió, Canceló… |
| E3 | Panel | «Cambiar estado» queda solo en una cita completada y cobrada (sin acción principal) | Mostrar «Recibo» y «Ver factura» como acciones principales cuando está cobrada |
| E4 | Panel | No se ve la factura ni su NCF (hay que ir a Ventas a buscarla) | Línea «Factura FAC-… · NCF B02… · Ver» y sus notas de crédito |
| E5 | Panel | No se ve el estado clínico (PACS, evaluación, insumos) | Bloque «Clínico» con chips de estado y enlace (solo con su permiso) |
| E6 | Lista de espera, Cobrar, Cierre | Correctos con el kit (pie con la acción principal a la derecha, vacío con explicación) | Sin cambios |

## Propuesta por partes (para que Carlos apruebe)
1. **ag-3a · Panel de la cita:** E2, E3, E4 (factura, NCF y notas de crédito), sala o equipo, quién agendó y la línea de
   tiempo del estado.
2. **ag-3b · Panel clínico:** E5 (PACS, evaluación, insumos) y alertas clínicas con permiso de historia clínica.
3. **ag-3c · Títulos de los modales:** E1 y el mismo patrón en Corregir y Anular cobro.

Capturas de hoy: panel, Cobrar y Lista de espera en escritorio y celular (enviadas a Carlos).

## Decisión de Carlos (27-nov) y lo hecho
Carlos aprobó las tres partes. Hecho (sin migración):
- **Panel · dinero y cita:** factura con su NCF y enlace a Ventas, y sus notas de crédito (también cuando la nota total le
  quitó la cita a la factura); sala o equipo; quién agendó; línea de tiempo del estado (Agendada → Confirmada → Llegó →
  En atención → Completada); el historial en frases («Agendó», «Cobró y completó», «Nota de crédito: volvió a pendiente»).
- **Panel · clínico:** PACS con su estado y enlace, evaluación médica, insumos descontados o faltantes y alergias (estas
  solo con permiso de historia clínica). Cada parte sale solo con su permiso (`agenda/detalleExtra.ts`): recepción sin
  «Ver facturas» ni PACS no los ve.
- **Títulos de los modales:** «Cobrar la cita de Ana F.» con la fecha y la hora, y lo que paga el paciente si la ARS cubre;
  igual en Corregir y Anular el cobro.
