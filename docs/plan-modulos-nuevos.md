# Plan de módulos nuevos y rehechos (pedidos de Carlos)

Estos módulos **no se migran tal cual**: o no existen en el CRM PHP, o el del CRM quedó obsoleto (la facturación de RD
ahora es electrónica, e-CF, con la DGII). Se construyen desde cero con las mismas reglas de siempre: kit unificado (solo
cambia el acento), archivos ≤ 300 líneas, una subcarpeta por sección, permisos `puede_*` y tablas nuevas solo con
`sql/NNN-*.sql` idempotente (sin tocar las del CRM).

Carlos manda capturas de un sistema de facturación electrónica de referencia. **Se usan solo como referencia de qué hace
cada pantalla** (campos, flujos, reportes); el diseño es siempre el del kit de Ecovita, nunca una copia de su aspecto.

## 0 · Identidad propia del CRM
El sistema lleva su propia marca (nombre por decidir: «Ecovita» ya lo usan otras empresas; logo con ícono de **una
letra**, colores de acento del kit). Cada empresa que lo
usa puede poner su logo y sus datos en Configuraciones → Logo y empresa (§6); si no lo hace, se ve la marca del CRM. Las
propuestas de nombre y logo están en `docs/identidad/` hasta que Carlos elija una.

## 1 · Menú: secciones nuevas

| Sección | Módulos |
|---|---|
| **Ventas** | Cotizaciones · Órdenes · Pro-formas · Facturas (e-CF) · Notas de crédito/débito · Recurrentes · Apartados · Caja |
| **Compras** | Solicitudes · Órdenes · Facturas de proveedor · Notas de crédito/débito |
| **Tesorería** | Cuentas bancarias · Pagos y cobros · Transferencias · Conciliación bancaria · Tasas de cambio · Cuentas por cobrar · Cuentas por pagar · Estado de cuenta · **Caja chica** |
| **Contabilidad** | Plan de cuentas · Asientos de diario · Periodos fiscales |
| **Fiscal** | Perfil tributario · Secuencias NCF · Anular NCF · Tipos de impuestos · Facturas recibidas (e-CF) · Calendario fiscal · Reportes DGII · Facturación electrónica · Certificación e-CF |
| **Nómina** | Empleados · Vacaciones · Asistencia diaria · Marcas del reloj · Relojes biométricos · PINes del reloj · Cálculo de nómina · Gestión de envíos · Registro de pagos |
| **Maestros** | Contactos (clientes y proveedores) · Productos · Categorías (los que ya existen en el CRM —Ítems, Empresas— se migran y se integran aquí) |
| **Inventario médico** (sección propia, fuera de Finanzas y de Maestros: §11) | Artículos e insumos · Almacenes y consultorios · Lotes y vencimientos · Entradas y salidas · Consumo por estudio · Mínimos y reposición · Conteos |
| **Reportes** (reestructurado) | Reportes comerciales · Conciliación de inventario · Mayor general · Balance de comprobación · Balance general · Estado de resultados · más los reportes del CRM actual |
| **Configuración** (como título) | cada pestaña de Configuraciones pasa a ser un ítem del menú que abre directo esa pestaña (ver §6) |

El catálogo del menú (`marco/catalogo.ts`) se extiende con estas secciones como entradas propias de Ecovita (marcadas
como tales, para que `tools/extraer-menu.mjs` no las pise).

## 2 · Fiscal (República Dominicana)

### Perfil tributario (base de todo lo fiscal)
- Tipo de contribuyente: persona jurídica · persona física · RST por ingresos · RST por compras.
- Mes de cierre fiscal, ¿tiene empleados? (IR-3 / TSS, IR-13), ¿es agente de retención? (IR-17), ¿paga anticipos ISR?
- Según estas respuestas se activan las obligaciones del **calendario fiscal** y sus alertas.

### Facturación electrónica (configuración del emisor)
- Certificado digital `.p12` + contraseña: se guardan **cifrados** en el servidor (nunca en el repo ni en el chat).
- Datos del emisor: RNC, razón social, nombre comercial, actividad económica, dirección, provincia y municipio (códigos
  DGII). Opción de llenar los datos a partir de una captura de la consulta de RNC de la DGII.
- Entorno: pruebas (TesteCF) / certificación (CerteCF) / producción (eCF), con aviso visible mientras sea de pruebas.

### Certificación e-CF (asistente de 12 pasos)
Requisitos previos → certificado digital → postulación DGII → pruebas de datos e-CF → pruebas de aprobación comercial →
pruebas de simulación → representación impresa (PDF) → validación de la representación impresa → URLs y pruebas de
recepción → URLs de producción → declaración jurada → certificación completada. Cada paso guarda su avance.

### Secuencias NCF / e-NCF
- Rangos autorizados por tipo (E31 crédito fiscal, E32 consumo, E33 débito, E34 crédito, E41 compras, E43 gastos menores,
  E44 regímenes especiales, E45 gubernamental, E46 exportaciones, E47 pagos al exterior) y los de papel serie B mientras
  se usen; vencimiento, disponibles y alerta al acercarse al final.
- **Anular NCF:** rango de e-CF no usados vía ANECF; NCF en papel (serie B) para el formato 608.

### Emisión y recepción
- Firma XML del e-CF con el certificado, envío a la DGII (autenticación por semilla), consulta de estado (TrackId),
  representación impresa con código QR y código de seguridad. Factura de consumo < 250 000 DOP por el resumen (RFCE).
- **Facturas recibidas (e-CF):** e-NCF, emisor, RNC, fecha, total, estado; aprobación/rechazo comercial (ACECF) y acuse
  de recibo (ARECF). Endpoints de recepción públicos que exige la DGII.
- Todo el envío y la firma van en el API (servicio `fiscal/ecf/`), con cola y reintentos; nada se firma en el navegador.

### Tipos de impuestos
ITBIS (18 %, 16 %, exento), ISC, propina legal 10 %, retenciones de ITBIS e ISR con sus porcentajes. Lo usan ventas,
compras y los reportes.

### Calendario fiscal y reportes DGII
- Vista «Próximos» y «Mes»: vencidas sin presentar, vencen esta semana, listas para presentar. Obligaciones según el
  perfil: 606, 607, 608, 609, IT-1, IR-17, IR-3, anticipo ISR, IR-2/IR-1, TSS. Acciones «Preparar» y «Marcar presentada».
- **Reportes DGII:** generación de 606 (compras), 607 (ventas), 608 (anulados), 609 (pagos al exterior) en el formato
  TXT de la DGII, y borradores de IT-1 e IR-17 a partir de los movimientos.

## 3 · Facturación desde cero (Ventas)
El módulo `facturacion` del CRM **no se migra**: se reemplaza por Ventas.
- Documentos: cotización → orden → pro-forma → factura (e-CF) → nota de crédito/débito, cada uno convertible en el
  siguiente. Formulario común: cliente, fecha, válida hasta (7/15/30 días), moneda (DOP y otras con tasa del día),
  líneas (producto/servicio, cantidad, unidad, precio, descuento %, ITBIS), resumen, guardar con Ctrl/⌘ S.
- **Recurrentes:** plantilla (cliente, tipo de comprobante, término de pago, moneda, frecuencia
  semanal/quincenal/mensual/trimestral/anual, primera factura, día del mes, fecha fin o límite de emisiones) que genera
  borradores en un cron.
- **Apartados** (reservas con abonos) y **Caja** (punto de venta, apertura/cierre, arqueo).
- Integración con el CRM clínico: facturar citas, estudios PACS, servicios de Empresas y seguros (ARS) desde el paciente.
- **Sus ajustes van en Configuraciones** (sección «Facturación»): numeración, términos de pago, textos del pie, plantilla
  del PDF, impuestos por defecto, moneda base, envío por correo/WhatsApp.

## 4 · Compras, Tesorería, Contabilidad y Caja chica
- **Compras:** solicitud → orden → factura de proveedor → nota; retenciones; alimenta el 606.
- **Tesorería:** cuentas bancarias, pagos y cobros (aplicados a facturas), transferencias entre cuentas (filtros cuenta,
  estado, desde/hasta, número), conciliación bancaria (importar extracto), tasas de cambio, CxC, CxP y estado de cuenta
  por contacto (desde/hasta).
- **Caja chica:** fondos por responsable, gastos con comprobante (foto), reposición y cuadre. Absorbe el Gasto Express
  del CRM.
- **Contabilidad:** plan de cuentas (catálogo dominicano), asientos de diario (manuales y automáticos desde ventas,
  compras, tesorería y nómina), periodos fiscales con cierre. Se migra la contabilidad actual del CRM y se amplía.

## 5 · Nómina
> **Plan detallado por fases:** [`plan-nomina.md`](plan-nomina.md) (bloques Nómina, Ponche en línea con la máquina de ponche y Honorarios médicos por producción; propuesta del 27-nov-2026).

Empleados (salario, AFP/SFS, ISR), vacaciones, asistencia diaria, relojes biométricos (marcas importadas, PIN por
empleado), cálculo de nómina (TSS, ISR según escala vigente, regalía, horas extra), gestión de envíos (volantes por
correo) y registro de pagos (archivo para el banco). Alimenta IR-3, IR-13 y TSS del calendario fiscal.

## 6 · Configuraciones en el menú
Al migrar `configuracion`, la sección «Configuración» del sidebar pasa a ser un **título**, y cada pestaña
(Logo y empresa, General, Correo, WhatsApp, Permisos, Facturación, Fiscal, API e integraciones…) es un ítem que abre `/configuracion/<pestaña>`
con esa pestaña activa. Dentro de la pantalla siguen las `PestanasGoo` para moverse entre ellas.

### Agenda › Pantalla TV: voz (Carlos, 20-nov-2026)
La voz que llama a los pacientes se elige en Configuraciones: **ElevenLabs** (voz natural; la clave queda solo en el
servidor y el audio se genera allá) o un **motor de voz de código abierto de GitHub** auto-alojado (p. ej. Piper), sin
costo por uso. Mientras no se migre Configuraciones, la TV usa la voz del navegador. La pantalla ya muestra la marca
Ecognia con su punto de luz.

### Logo y datos de empresa (pestaña de Configuraciones)
- **Identidad del CRM por defecto:** si la empresa no subió su logo, todo el sistema (sidebar, login, pie, PDF de
  facturas y notas, correos) muestra el logo del CRM. Al subir el suyo (PNG, JPG o SVG, máx. 2 MB, versión clara y
  oscura opcional) lo reemplaza en todas partes; «Volver al logo del CRM» lo restablece. Hasta migrar Configuraciones,
  el logo sigue saliendo de `configuracion_clinica` del CRM.
- **Información de la empresa:** razón social y RNC (de solo lectura, vienen del emisor fiscal), nombre comercial,
  dirección, teléfono, correo y sitio web (se usa en el pie de los PDF y en los estados de cuenta).
- **Documentos:** número que se ve en grande en listados y pantallas (NCF/e-NCF o el número interno; el otro va al lado
  en chico); nombre del campo «Referencia» (conduce, orden de compra, contrato…); mostrar la foto del producto en
  cotizaciones, órdenes y facturas.
- **Cobro:** recordar automáticamente al cliente las facturas vencidas a los 7, 30 y 90 días (respuestas al correo de la
  empresa); desactivado, solo se avisa al usuario y él decide desde la factura.
- **Proyectos por equipo:** opción para que cada usuario vea solo los proyectos donde participa (los administradores ven
  todos; la contabilidad no se esconde).
- **Correo saliente propio (SMTP):** activar «enviar desde mi correo», servidor, cifrado (TLS/STARTTLS 587, SSL 465),
  puerto, usuario, contraseña (se guarda cifrada y no se vuelve a mostrar), dirección y nombre del remitente, «Probar
  conexión». Si el servidor falla, el correo sale por el del sistema y se avisa. Reutiliza las claves `smtp_*` del CRM.
- **Correo para importar facturas:** una dirección propia de la empresa a la que se reenvían las facturas de proveedores
  (XML e-CF o PDF) y entran como borradores en Compras / Facturas recibidas.

## 7 · API e integraciones
Credenciales de API por cliente: alcances (`invoices.sales:read/write`, `contacts`, `products`, `inventory:read`…),
entorno Live/Test, IPs permitidas, vencimiento y registro de uso. La clave se muestra una sola vez y se guarda con hash.

## 8 · Reportes reestructurados
> **Plan detallado por fases:** [`plan-reportes.md`](plan-reportes.md) (rep-1 … rep-7, propuesta del 27-nov-2026, con la comparación con Kontab).

Una sola pantalla con grupos: **Comerciales** (ventas, compras, por cliente, por proveedor, productos y servicios, con
KPIs, CSV e imprimir), **Inventario** (conciliación), **Contables** (mayor general, balance de comprobación, balance
general, estado de resultados), **Fiscales** (enlace a Reportes DGII) y los **clínicos** del CRM actual.

## 11 · Reestructuración financiera e Inventario médico aparte (Carlos, 20-nov-2026)
Con Facturación (Ventas e-CF), Compras y Tesorería —siguiendo las funciones que mostró Kontab, nunca su diseño— la parte
financiera deja de leerse de las citas sueltas y se reconstruye sobre los documentos nuevos:

- **Panel financiero → «Finanzas»** (tablero): facturado (e-CF), cobrado, cuentas por cobrar y por pagar, flujo de caja
  por cuenta y caja, margen por estudio y por médico, gastos por categoría y comparación con el período anterior. Lee de
  facturas, cobros, compras y movimientos de Tesorería. La Agenda queda enlazada: cobrar una cita crea su factura (o
  recibo) y el cobro; el cierre de caja suma esos cobros.
- **Contabilidad:** plan de cuentas dominicano; asientos **automáticos** desde Ventas, Compras, Tesorería, Caja chica,
  Nómina e Inventario médico (consumo y ajustes a costo promedio) y manuales; periodos con cierre. Los asientos del CRM
  (`contab_*`) se migran como históricos de solo lectura.
- **Reportes:** los de §8 (comerciales, contables, fiscales, inventario) leen de esos documentos; los financieros del
  CRM (ingresos por método de pago, por médico, por estudio) se rehacen sobre facturas y cobros para que cuadren con
  Contabilidad y con la DGII.
- **Inventario médico — módulo aparte** (no va dentro de Finanzas ni de Maestros): insumos y materiales médicos con
  almacenes o consultorios, lotes y fechas de vencimiento (alertas), entradas, salidas y transferencias, **consumo por
  estudio** (cada estudio de la Agenda tiene su lista de insumos y se descuentan al completar la cita), mínimos con
  sugerencia de reposición que crea la **orden de compra** en Compras, conteos físicos y ajustes con su motivo. Su
  valor (costo promedio) alimenta la Contabilidad. Los *Productos* de Maestros quedan para lo que se vende y factura;
  un artículo puede estar en los dos, enlazado.
- **Orden:** Inventario médico entra después de Compras (necesita la orden de compra) y antes de Contabilidad; el
  tablero de Finanzas y los Reportes se rehacen al final del bloque, cuando ya hay datos de todos.

## 12 · Sistema ARS (pedido de Carlos, 22-nov-2026)
El menú del CRM ya lo tiene como «próximamente». Se crea conectado con **Finanzas**: catálogo de ARS (aseguradoras), planes y
contratos; **tarifario por ARS** sobre los ítems (cobertura y diferencia que paga el paciente); autorizaciones y número de
afiliado en la cita; facturación a la ARS (lote mensual, e-CF), glosas y su seguimiento; cuentas por cobrar por ARS y
conciliación de pagos. La factura del paciente cobra solo la diferencia. Va después de Ventas e-CF y Tesorería (§10).

## 9 · Compatibilidad PHP → «Diagnóstico del sistema» (al final)
Se deja para el final y se rehace para examinar Ecovita: versión de Node, conexión y versión de MySQL, tablas y columnas
que espera la API (`sql/`), variables del `.env` presentes (sin mostrar valores), SMTP, certificado e-CF y su vencimiento,
espacio y permisos de carpetas, crons y estado de la cola de e-CF.

## 10 · Orden propuesto
1. Termina el núcleo clínico migrado (perfil, usuarios, pacientes, médicos, agenda…) según `docs/modulos/README.md`.
2. Configuraciones (con el menú nuevo y «Logo y empresa») → Perfil tributario y Facturación electrónica (emisor, certificado).
3. Maestros (contactos, productos, categorías, inventario) → Tipos de impuestos → Secuencias NCF.
4. Ventas con e-CF en entorno de pruebas → Certificación e-CF → Facturas recibidas → Anular NCF.
5. Compras → **Inventario médico** (§11) → Tesorería (con Caja chica) → Contabilidad → Calendario fiscal y Reportes DGII.
6. Nómina → Finanzas (tablero) y Reportes reestructurados (§11) → API e integraciones → Diagnóstico del sistema.

Cada uno tendrá su ficha `docs/modulos/<clave>.md` con la lista de lo que hace, y su fila en el README.

**Al construir cada módulo de este plan se adaptan los ya migrados** (regla 1e de `docs/flujo-migracion.md`): Usuarios
(permisos nuevos en el editor y las plantillas), Pacientes (saldo, facturas y cobros en la lista y en la ficha; los
enlaces «Factura» y «Certificado» dejan de abrir el CRM) y Agenda (cobro de la cita con la facturación nueva).
7. **Asistente IA autónomo (Eco)** — al final, con todos los módulos migrados: `docs/plan-asistente-ia.md`.
