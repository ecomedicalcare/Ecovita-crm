# Plan: POS de Ecognia (punto de venta táctil, también sin internet)

> Pedido de Carlos (26-nov-2026). Las capturas del POS de Claro (Gestión de Negocio) son **referencia de funciones**, no de
> diseño. El estilo es el de Ecognia (kit, impecable) y la vista previa en vivo sigue la idea de «Encargo · Moxen» que
> mandó Carlos (líneas que entran con resorte, cifras que ruedan, sello al terminar).

## 1. Qué es
- Una pantalla **aparte** (`/pos`, enlace propio para dejar abierto en la computadora 2 en 1 de recepción), **solo modo
  claro**, pensada para el dedo: botones grandes, sin depender del mouse, de 1024 px a pantalla completa y en tablet.
- Usa lo que ya existe: **Ítems** (servicios con su precio e ITBIS), **Contactos/Pacientes**, **Ventas** (la factura se guarda
  como una factura normal), **Caja** (el turno del cajero), **e-CF** (fin-5c1) y las **impresoras térmicas** (ronda imp).

## 2. La pantalla
- **Izquierda, catálogo:**
  - Buscador grande y familias/categorías de Ítems como pestañas deslizables.
  - Tarjetas de servicio con foto, nombre y precio.
  - Tocar una tarjeta la agrega; mantenerla pulsada permite cambiar la cantidad o el precio (con permiso).
- **Derecha, el recibo en vivo** (estilo «Encargo»):
  - Cada servicio **entra con un resorte** y las líneas de abajo se acomodan; la hoja crece o se encoge.
  - Cada importe y el **total ruedan cifra a cifra**.
  - Quitar una línea la desliza afuera; deslizar una línea a la izquierda la borra, con «Deshacer».
- **Arriba del recibo:**
  - Cliente: consumidor final, paciente o empresa con RNC; el padrón llena el nombre.
  - Tipo de venta: contado o crédito.
  - Comprobante: consumo o crédito fiscal (B o E según el e-CF).
  - Nota.
- **Abajo, «Cobrar»:**
  - Métodos (efectivo con teclado de billetes y el cambio, tarjeta, transferencia, mixto).
  - Al emitir **cae el sello** «EMITIDA / NCF …» como en «Encargo» y sale el ticket en la impresora térmica.
  - Después, «Nueva venta».
- **Menú ⋯:** descuento (con permiso), pre-factura o proforma, cotización, apartar venta, limpiar, cambiar cajero, abrir o
  cerrar caja.

## 3. Sin internet (equipo sin conexión)
- **Cómo funciona:** el POS es una **PWA**. Queda guardado en el equipo (service worker) y su catálogo, precios, clientes
  frecuentes y ajustes viven en una base local cifrada (IndexedDB). Si se cae internet, sigue cobrando igual.
- **Numeración:**
  - El equipo se **registra** una vez desde el CRM («Agregar equipo», código de un solo uso).
  - Recibe **por adelantado un bloque reservado** de números internos y de e-NCF / NCF.
  - Así nunca choca con la nube ni con otro equipo, y se avisa cuando el bloque se está acabando.
- **Lo emitido sin conexión:**
  - Queda en una **cola local**. Al volver internet se sube solo, en orden y sin duplicar (cada venta lleva un UUID).
  - En el servidor se convierte en la factura de siempre: asiento, caja, inventario y envío del e-CF a la DGII.
  - La DGII da un plazo para recibir lo emitido sin conexión (Kontab indica 72 horas; se confirma con la norma vigente al
    construir).
- **La firma del e-CF**, según los «Modelos ilustrativos de Representación Impresa» de la DGII:
  - La llave del certificado **no se guarda en el equipo**, porque un equipo robado no debe poder firmar.
  - Los modelos de la DGII para lo emitido sin conexión son tres:
    - **3.2 · Envío diferido cuando no se puede generar el e-CF:** el documento sale sin e-NCF ni código de seguridad,
      con la leyenda «Documento no válido para fines fiscales» y el enlace donde se consultará el e-CF a partir de las
      24 horas.
    - **4.1 · Contingencia (falta de conectividad):** el e-CF ya firmado, con su código y QR, y la leyenda «e-CF emitido en
      modalidad de Contingencia, podrá ser consultado… a partir de las 72 horas». Exige firmar en el equipo, así que va con
      la app de escritorio (`docs/plan-escritorio-offline.md`).
    - **4.2 · Incapacidad técnica:** factura con NCF de **serie B** (secuencias de comprobantes no electrónicos).
  - **Recomendado para el POS web, el (a) = modelo 3.2:** al volver internet el servidor firma, envía y manda el
    comprobante final al cliente por correo o WhatsApp.
  - **(b) = modelo 4.2 (serie B).** El 4.1 queda para la app de escritorio.
- **En el CRM:**
  - Un **aviso** arriba, «Subiendo N facturas emitidas sin conexión desde [equipo]», que se actualiza solo.
  - Una sección **Finanzas › Equipos sin conexión** con tres partes:
    - Los equipos registrados: estado, última conexión y bloque disponible.
    - Las facturas que se están subiendo **en tiempo real**: en cola → subiendo → registrada → enviada a la DGII o con error.
    - «Por revisar»: duplicados o un precio que cambió mientras estaba sin conexión.
  - Se pueden dar PIN por usuario, para entrar al POS sin conexión.

## 4. Rondas
| Ronda | Qué | Resultado |
|---|---|---|
| imp-1 | Impresoras térmicas (ver `docs/plan-impresoras.md`): ticket de factura y recibo | El POS ya puede imprimir |
| pos-1 | Pantalla del POS en línea: catálogo, recibo en vivo con resortes y cifras que ruedan, cliente, cobro, sello, ticket | Se vende desde la 2 en 1 · **hecha (26-nov)** |
| pos-2 | Menú ⋯ (descuento, proforma, cotización, apartar), teclado de billetes, caja del turno, atajos | POS completo en línea · **hecha (26-nov)** |
| pos-3 | PWA instalable + base local + registro de equipos + bloques de numeración | Abre y cobra sin internet · **hecha (26-nov)** |
| pos-4 | Cola de subida, aviso en el CRM, «Equipos sin conexión» en tiempo real, «Por revisar», e-CF diferido | Todo llega solo al CRM y a la DGII · **subida automática hecha (26-nov)**; faltan el aviso y la sección «Equipos sin conexión» del CRM |
| pos-5 | Prueba de corte: emitir sin red, volver, revisar asientos, caja, e-CF y aviso | Listo para usar |

## 5. Decisiones de Carlos (26-nov-2026)
1. **Camino sin conexión:** por defecto **(a)**, el modelo 3.2: documento no válido para fines fiscales y el e-CF se emite al
   volver la conexión. Si la clínica configura **(b)**, el modelo 4.2 con serie B, se usa (b). Es una opción de
   Configuraciones › Facturación (`pos_offline_modo`).
2. **Bloque por equipo:** 200 de cada tipo. Era la propuesta y no hubo objeción; se puede cambiar en la configuración.
3. **Descuentos y precios:** los permisos de Ventas actuales («Facturar»).
