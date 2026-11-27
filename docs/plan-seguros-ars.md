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

## 4. Preguntas para Carlos
1. ¿Una factura a la ARS **por paciente** o **una por lote** (mensual o por corte)? (Hasta fin-9c no se emite; solo cambia
   cómo se guarda el reclamo.)
2. Cuando la ARS paga menos (glosa), ¿la diferencia **se le cobra al paciente** o **la asume la clínica**? (Configurable
   por ARS en fin-9d.)
3. ¿Qué ARS se cargan de entrada? (Lista base de las ARS de RD, para editarla.)
