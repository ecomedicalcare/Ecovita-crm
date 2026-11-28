# Plan: Seguros (ARS) — fin-9

> Carlos (27-nov-2026) eligió hacerlo **ahora**, después de ag-1a, porque el modal «Nueva cita» necesita la ARS (§3.4 de
> `docs/plan-auditoria-agenda.md`). Complementa `docs/plan-finanzas.md` (fin-9) y `docs/plan-modulos-nuevos.md` §12.
> Arregla también **A3** de `docs/auditoria/agenda-1-nueva-cita.md`: hoy cobrar con el método «Seguro» mete en la caja
> dinero que en realidad debe la ARS.

## 1. Cómo se factura (investigación DGII, 27-nov)
- Cuando la ARS le paga a la clínica, ese pago tiene que llevar un **NCF emitido por la clínica a la ARS**:
  - **crédito fiscal** (B01 / E31) a nombre de la ARS y con su RNC;
  - **gubernamental** (B15 / E45) si la ARS es del Estado, como SeNaSa, que además pide el RPE de la clínica.

  Fuentes: [DGII, CA5328](https://ayuda.dgii.gov.do/conversations/facturacin/ca5328-deben-las-facturas-utilizadas-en-las-reclamaciones-de-reembolso-contar-con-nmero-de-comprobante-fiscal-ncf/6913a34a63b13c77ec1e4293) y
  [Norma General 08-06](https://dgii.gov.do/legislacion/normasGenerales/Documents/NG%20sobre%20Comprobantes%20Fiscales/norma08-06.pdf).
- El paciente paga su **diferencia** con su propia factura (consumo B02 / E32, o crédito fiscal si da RNC).
- Por eso **cada servicio cubierto lleva dos comprobantes**: el del paciente (su parte, al momento) y el de la ARS (la
  cobertura, en la reclamación o lote a la ARS).
- **Confirmar con el contador:** si cada ARS pide una factura por paciente o una por lote mensual. El sistema debe permitir
  las dos.

## 2. Rondas
| Ronda | Qué | Dónde se ve |
|---|---|---|
| **fin-9a** | Catálogo de ARS. Seguro del paciente. En la cita: ARS, afiliado, autorización y cobertura. La factura del paciente cobra solo la diferencia y la cobertura queda **por reclamar**. Arreglo A3. | Finanzas › Seguros (ARS); ficha del paciente; modal Nueva cita; cobrar la cita; Ventas |
| fin-9b | Tarifario por ARS y plan: cuánto cubre cada ARS de cada ítem (monto o %) y si pide autorización | Seguros › Tarifario; la cobertura se llena sola en la cita |
| fin-9c | Reclamaciones a la ARS: lote o factura por paciente con su NCF (B01/E31 o B15/E45), envío y estado | Seguros › Reclamaciones |
| fin-9d | Cobros de la ARS, glosas (rechazos parciales) y su seguimiento; cuentas por cobrar por ARS y antigüedad | Seguros › Cobros y glosas; Tesorería |

## 3. fin-9a en detalle
**Datos** (migración nueva):
- `finanzas.ars`: nombre, RNC, si es pública (B15) o privada (B01), contacto (el de Contactos, para el estado de cuenta),
  teléfono de autorizaciones, activa.
- `clinico.paciente_seguros`: paciente, ARS, plan, número de afiliado, vence y si es el principal. Se copia el texto libre
  de seguro de la historia clínica cuando coincide con una ARS.
- En `agenda.citas`: ARS, afiliado, autorización y cobertura. En `agenda.cita_estudios`: la cobertura de cada estudio.
- `finanzas.ars_reclamos`: lo que debe la ARS por cada factura de paciente (ARS, cita, factura, monto, autorización y
  estado: por reclamar, reclamado, pagado, glosado). Es la base de fin-9c y fin-9d.

**Pantallas:**
- **Finanzas › Seguros (ARS):** lista y ficha de cada ARS (crear, editar, desactivar), con el kit (`.ck-lista`, `Modal`).
- **Ficha del paciente:** sus seguros.
- **Modal Nueva cita:** bloque «Seguro»:
  - elegir la ARS del paciente (o otra);
  - afiliado y autorización;
  - cobertura por estudio (a mano hasta fin-9b);
  - el pie muestra «Paga el paciente» y «Cubre la ARS».
- **Cobrar la cita / POS / Ventas:**
  - la factura del paciente lleva solo la diferencia, y la cobertura sale en ella como «Cubierto por <ARS>»;
  - se crea el reclamo «por reclamar», y el asiento queda «ARS por cobrar» contra ingresos.

**Arreglo A3:** el método «Seguro (ARS)» deja de ser un cobro de caja. No cuenta en el turno ni en el cierre: se convierte
en reclamo a la ARS (cuenta por cobrar).

**Permisos:** ver y administrar ARS con «Ver facturas» y «Facturar» (los del PHP). La autorización en la cita, con
«Crear citas» / «Editar citas».

## 4. Decisiones de Carlos (27-nov)
1. **A la ARS se le factura por lote** (por corte, p. ej. mensual) con el detalle de cada paciente: fin-9c.
2. **Glosas: configurable por ARS**, se cobra al paciente o la asume la clínica (gasto por glosas): fin-9d.
3. **Se carga la lista base de las ARS de RD** (nombre y si es pública o privada) para editarla.

## 5. fin-9a · hecha (27-nov, migración 069)
- **Datos:** `finanzas.ars` (con las 17 ARS de RD cargadas), `clinico.paciente_seguros`, ARS/afiliado/autorización/cobertura
  en `agenda.citas` y la cobertura de cada estudio en `agenda.cita_estudios`, y `finanzas.ars_reclamos` (un reclamo vigente
  por cita).
- **Finanzas › Seguros (ARS)** (`/ars`): pulso (activas, por cobrar, sin RNC), buscador, pestañas Activas / Privadas /
  Públicas / Inactivas, lista del kit y ficha (tipo pública o privada, glosas, RNC validado, contacto de autorizaciones).
- **Modal Nueva cita:** bloque «Seguro» (ARS, afiliado, autorización, «Cubre la ARS» por estudio); el pie muestra «Paga el
  paciente». El seguro del paciente se recuerda al agendar y se propone en su próxima cita.
- **Servidor:** la cobertura no pasa del precio con descuento; con cobertura hace falta la ARS (activa). `costo_final` es lo
  que paga el paciente.
- **Al completar la cita:** se crea el reclamo «por reclamar» con su asiento (Debe «ARS por cobrar» =
  `vta_cuenta_cobro_seguro_id` · Haber ingresos, ref `ars:<id>`). Si falta una cuenta o el período está cerrado, el reclamo
  queda sin asiento y la Agenda lo avisa.
- **Al reabrir, borrar, cambiar la ARS o la cobertura, o con nota de crédito total:** el reclamo «por reclamar» se anula y su
  asiento se revierte. Uno ya reclamado no se toca (se ajusta en fin-9d).
- **Factura del paciente:** cada línea lleva su diferencia con «(cubre <ARS>: RD$ …)» y la nota «Cubierto por <ARS>».
- **A3:** el método «Seguro» ya no se puede usar para cobrar en caja (Agenda, Ventas, POS). El POS no toma una cita con
  cobertura (se cobra desde la Agenda, que cobra solo la parte del paciente).
- **Probado por la API** con datos ficticios: cita con ARS y descuento → completar → reclamo y asiento (DV-00017, 1500 Debe
  ARS / Haber ingresos); reabrir anula el reclamo; cobro de la diferencia con factura de RD$ 500/800; «seguro» rechazado en
  Ventas; nota de crédito total → cita pendiente y reclamo anulado.
- Cuadre: C74 (cita completada con cobertura sin reclamo, o al revés), C75 (montos), C76 (cobros «seguro» nuevos: 0) y C77
  (reclamos sin asiento).
- **Falta en fin-9a (siguiente paso):** los seguros en la ficha del paciente (hoy se guardan desde la cita).

## 6. fin-9b · hecha (27-nov, migración 073)
- **Tarifario por ARS** (`finanzas.ars_tarifas`): en Seguros (ARS), botón «Tarifario» de cada ARS; por estudio: porcentaje del
  precio o monto fijo, y «Pide autorización». Vacío = no lo cubre. Lo ve «Ver facturas» y lo cambia «Facturar».
- **En la cita:** al elegir la ARS y los estudios, la cobertura se llena sola donde está vacía (sin pasar del precio con
  descuento); si un estudio pide autorización sale el aviso y el servidor no agenda con cobertura sin el número.
- Probado por la API: tarifa 80 % con autorización → la cita sin número se rechaza; con número entra (cubre 1,600 de 2,000);
  recepción no puede cambiar el tarifario.
- **Queda:** tarifa distinta por **plan** de la ARS (hoy una por ARS y estudio).

## 7. fin-9c · hecha (27-nov, migración 074)
- **Reclamaciones** (botón en Seguros (ARS)): lista de lotes y «Nuevo lote»: ARS, rango de fechas, relación por paciente de
  lo que entra y «Emitir el lote». Hace **una factura a la ARS** por Ventas (NCF B01/E31, o B15/E45 si es pública; e-CF a la
  DGII como cualquier factura), a su contacto (se crea con su RNC si no tiene; sin RNC no se factura).
- Líneas agrupadas por estudio y monto (cantidad × monto); el detalle por paciente (fecha, estudio, autorización, afiliado) es
  la «Relación» del lote.
- **Contabilidad (Carlos, 27-nov):** la factura del lote (`origen = 'ars'`) no repite el ingreso: Debe Clientes por cobrar ·
  Haber ARS por cobrar.
- Los reclamos pasan a «reclamado». **Anular la factura en Ventas** los devuelve a «por reclamar» y el lote queda anulado.
  Si la emisión falla, nada queda a medias (reclamos, lote y borrador se deshacen).
- Probado por la API: lote de 2 reclamos (RD$ 3,100) → FAC con NCF B01, asiento CxC/ARS por cobrar; anular → reclamos de
  vuelta. Cuadre C78.
- **Sigue fin-9d:** el cobro de la factura del lote (Ventas › cobrar, ya funciona) marca los reclamos «pagado»; glosas.

## 8. fin-9d · hecha (27-nov, migración 075)
- **«Registrar pago»** en cada lote emitido (Reclamaciones): por paciente, lo que la ARS no pagó (la **glosa**) y su motivo;
  cómo pagó (transferencia, cheque u otro) y la referencia.
- **Glosas → nota de crédito a la ARS** (Carlos, 27-nov): UNA nota (B04/E34) sobre la factura del lote por todo lo glosado,
  línea por línea (estudio y monto); baja Clientes por cobrar y el ingreso.
- **Lo que paga la ARS** se cobra a la factura del lote (Ventas › cobrar: su asiento y el turno).
- Reclamos «pagado» (o «glosado» si la glosa es total) con su glosa y motivo; el lote queda «pagado» con lo cobrado y lo
  glosado. Si la ARS está configurada para que **la glosa la pague el paciente**, a cada paciente se le emite su factura por
  lo glosado (queda por cobrar en Ventas).
- Probado por la API: lote de 3,100 con glosa de 300 → NC por 300 y cobro de 2,800 (factura pagada); glosa total con
  «la paga el paciente» → NC por 1,600 y factura al paciente por 1,600. Cuadre C79.
- **Queda (fin-9 completo):** antigüedad de las cuentas por cobrar por ARS y el envío del lote por correo (hechos en fin-9e, §9).

## 9. fin-9e · hecha (28-nov, migración 077) — cierre de Seguros
- **Antigüedad por ARS** (botón «Antigüedad» en Seguros): lo que debe cada ARS en tramos de 0–30, 31–60, 61–90 y más de 90
  días. Suma los reclamos aún sin reclamar (por la fecha del servicio) y los lotes emitidos o enviados sin pagar (por la fecha
  del lote, menos lo pagado y glosado). Más de 90 días sale en rojo.
- **Envío del lote por correo** (Carlos, 28-nov: «Factura + relación»): «Enviar» en cada lote emitido pide el correo (trae
  el de la ARS) y manda la factura en PDF y la relación por paciente en el cuerpo y como CSV adjunto. Queda en
  `ventas.envios` y en la bitácora (`enviar_lote_ars`); el lote pasa a «enviado» y el botón cambia a «Reenviar». Mismo
  límite de 30 correos por hora que las facturas.
- **Tarifa por plan:** el tarifario tiene «Plan»: «General» vale para todos; un plan (Básico, Platino…) puede tener su
  propia tarifa, que manda para sus afiliados; lo que no tiene tarifa propia usa la general (se ve debajo). La cita tiene el
  campo «Plan» (viene del seguro del paciente y se guarda en él): con él llena la cobertura y pide la autorización.
- Probado por la API: antigüedad de ARS GMA (RD$ 3,200 en 0–30); lote enviado a un buzón de prueba con la relación CSV y su
  fila en la bitácora; general 80 % / Platino 100 % / plan sin tarifa propia → 80 %.
