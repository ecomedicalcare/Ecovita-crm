# Vendedor, sucursal e impresos B01/B02 y e-CF (fac-1 … fac-3, 27-nov-2026)

> Pedido de Carlos (27-nov, con la guía de Facturación Electrónica de la DGII y una factura B02 de ejemplo):
> - cada factura con su **vendedor y tipo de vendedor**;
> - la **sucursal** donde se emite, enlazable más adelante con Nómina;
> - en Configuraciones, una **modalidad B01/B02** con la firma del vendedor y el sello «recibo pagado»;
> - elegir vendedor y sucursal también **en el modal de la Agenda**;
> - **validar el QR** contra lo que pide la DGII;
> - **dos versiones del PDF**: e-CF y NCF B01/B02.

## Decisiones de Carlos
| # | Pregunta | Respuesta |
|---|---|---|
| 1 | Tipo de vendedor | **Catálogo editable** (Cajero, Recepción, Médico, Promotor, Vendedor externo; se agregan o renombran) |
| 2 | NCF por sucursal | **Una sola secuencia para toda la empresa**: la sucursal no cambia el NCF |
| 3 | Sello «Recibo pagado» | **Sello digital** (con la fecha del cobro y quién lo recibió) |
| 4 | Vendedor por defecto | **El usuario que emite, editable** |

## fac-1 · Sucursales y vendedores ✅
- **Migración 076** (`sql/pg/076-sucursales-vendedores.sql`):
  - `finanzas.sucursales`: nombre, código, dirección, teléfono, correo, almacén, centro de costo, principal y activo.
    Siempre hay una principal.
  - `finanzas.tipos_vendedor`: el catálogo.
  - `finanzas.vendedores`: un usuario del CRM o una persona sin acceso, con tipo y sucursal. Tiene `empleado_id` para
    enlazarlo con Nómina.
  - `ventas.documentos` guarda `vendedor_id`, `sucursal_id` y sus nombres del momento, para el impreso y los reportes.
- **Configuraciones › Finanzas › Sucursales y vendedores:**
  - listas del kit con «Acciones»: activar o desactivar, editar, y eliminar solo lo que nunca se usó;
  - dos ajustes: si se puede elegir otro vendedor y si el vendedor sale en el impreso.
- **Al facturar** (Ventas › Nueva factura, POS y el modal de cobro de la Agenda), una sola pieza
  (`ventas/doc/Vendedor.tsx`) con vendedor y sucursal:
  - por defecto, quien emite y su sucursal (o la principal);
  - quien factura sin ser vendedor se registra solo como «Cajero»;
  - en el POS la elección se mantiene entre ventas.
- La cotización convertida y la nota de crédito heredan el vendedor y la sucursal de su documento.

## fac-2 · Dos versiones del impreso ✅
- **e-CF (E31, E32…)**: la representación impresa como el modelo de la guía de la DGII.
  - El **QR va abajo a la izquierda** y, justo debajo, el **Código de Seguridad** (6 caracteres) y la
    **Fecha de Firma Digital** (`dd-MM-yyyy HH:mm:ss`).
  - En la cabecera: la sucursal bajo el emisor, el tipo de e-CF, el e-NCF y la Fecha Vencimiento (salvo E32, E33 y E34).
  - En el cliente: «Razón Social Cliente» y «RNC Cliente».
- **NCF de papel (B01, B02…)**, modalidad elegible en Configuraciones › Facturación: «Con firmas y sello» (por defecto)
  o «Moderno».
  - La clásica trae el vendedor en el comprobante.
  - Trae las líneas **Firma del vendedor**, **Entregado por** y **Recibido por**.
  - Trae el **sello digital «RECIBO PAGADO»** cuando la factura está pagada: fecha del último cobro, quién lo recibió y
    el centro.
- La vista previa de Configuraciones › Facturación tiene las tres: B01/B02, e-CF y Cotización.
- El ticket térmico muestra el vendedor y la sucursal.

## fac-3 · QR y verificación
- **QR del e-CF**: `https://ecf.dgii.gov.do/{testecf|certecf|ecf}/ConsultaTimbre`, con estos parámetros:
  - RncEmisor;
  - RncComprador (si hay);
  - ENCF;
  - FechaEmision (`dd-MM-yyyy`);
  - MontoTotal;
  - FechaFirma;
  - CodigoSeguridad.

  El E32 de menos de RD$250,000 usa `fc.dgii.gov.do/…/ConsultaTimbreFC`, con RncEmisor, ENCF, MontoTotal y
  CodigoSeguridad.
- **Arreglo:** el espacio de FechaFirma iba como «+» (URLSearchParams). Ahora va como `%20`, que es como lo muestra la DGII.
- El NCF de papel lleva el QR a la validación pública de Ecognia (`/validar/factura`).
- **Pendiente de producción:** comprobar el QR con un e-CF real del ambiente de certificación (`certecf`) cuando esté el
  certificado (`docs/pendientes-produccion.md`).

## Para mostrarle a Carlos (ya migrado)
En Configuraciones, a 375 px, cuando una tarjeta tiene un botón a la derecha («Nueva secuencia», «Nuevo vendedor»…), su
descripción queda en una columna de una palabra. Pasa también en Comprobantes. La propuesta es que en pantallas angostas el
botón baje debajo del texto (arreglo en la pieza `Tarjeta`, para todas las secciones). Se aplica solo si Carlos lo aprueba.
