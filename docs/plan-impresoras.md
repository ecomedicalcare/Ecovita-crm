# Plan: impresoras térmicas (tickets y recibos)

> Pedido de Carlos (25-nov-2026). Referencia de función: «Conectores (impresión)» de Kontab. Diseño: el kit de Ecognia.

## 1. Lo que ya existe (validado)
| Impreso | Dónde | Estado |
|---|---|---|
| Recibo de pago de una cita | Agenda | ✓ térmico 58/80 mm (`agenda/imprimir.ts`), por el navegador |
| Ticket de turno (llegada) | Agenda › Sala de espera | ✓ térmico 58/80 mm, automático o con botón; ajustes en Pantalla de turnos |
| Cierre de caja de la Agenda | Agenda › Cierre | ✓ ticket 58/80, media carta o carta (`agenda/cierre/recibo.ts`) |
| Factura / cotización | Ventas | Solo **PDF en papel** (carta, media, A5): **falta el ticket térmico (voucher)** |
| Recibo de cobro de una factura | Ventas | **Falta** (hoy solo el PDF de la factura) |
| Cierre de turno de Caja | Ventas › Caja | Se guarda y se ve en pantalla: **falta imprimirlo en térmica** |
| Caja chica (fondo, gastos, reposición) | Tesorería › Cuentas | Existe y está conectada a Gastos, Compras y Contabilidad: **faltan el vale del gasto y el arqueo impresos** |
| Receta, órdenes y referimientos | Documentos médicos | Hoja carta/media con su PDF: **falta la versión ticket** (es útil en farmacia y recepción) |

## 2. Cómo se conecta la impresora
1. **Por el navegador (ya funciona en todos):**
   - La impresora se instala en la PC con su controlador y Ecognia arma el ticket al ancho exacto (58 u 80 mm).
   - Contra: el navegador muestra su cuadro de impresión.
   - Para que no lo muestre: Chrome o Edge con `--kiosk-printing` en el acceso directo del equipo de caja.
2. **USB directo (WebUSB / WebSerial, Chrome y Edge):**
   - Se elige la impresora una vez desde Ecognia y desde entonces imprime **sin preguntar**, en ESC/POS: corte de papel,
     negrita, QR nativo y apertura del cajón de dinero.
   - Sin instalar nada.
3. **Conector (como Kontab):**
   - Un programa pequeño en la PC recibe los trabajos desde Ecognia y los manda a cualquier impresora (USB, red o
     Bluetooth).
   - Sirve para impresoras de red y para Safari / Mac.
   - Va junto con la app de escritorio (`docs/plan-escritorio-offline.md`).

## 3. Configuración (Configuraciones › Servicios y operación › Impresoras)
- **Impresora de cada equipo:** se guarda en ese equipo, porque cada PC tiene la suya. Se elige ancho, método (navegador,
  USB o conector), copias, logo, corte automático y abrir el cajón.
- **Qué sale por térmica y qué por hoja, por documento:** factura (voucher), recibo de cobro, cierre de caja, cierre de
  Agenda, ticket de turno, vale de caja chica, arqueo, receta, orden y referimiento.
- **«Imprimir prueba»** con vista previa del ticket.

## 4. Rondas
| Ronda | Qué |
|---|---|
| imp-1 ✓ | Ticket 58/80 de factura y cotización (con su vista previa en Configuraciones › Facturación), recibo de cobro y cierre de turno de Caja |
| imp-2 | Sección Impresoras por equipo; vale de gasto y arqueo de caja chica; receta, orden y referimiento en ticket; USB directo (WebUSB, ESC/POS) con corte y cajón |
| imp-3 | Conector para red y Mac, con la app de escritorio |
