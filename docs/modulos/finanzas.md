# Finanzas (`finanzas`)

Bloque nuevo (no se migra tal cual): se construye por rondas según `docs/plan-finanzas.md`. Cada ronda deja su
módulo y la sección de Configuraciones › Finanzas que ese módulo usa.

## Origen en el CRM PHP
- **Secciones en MAPA-CRM.md:** `facturacion`, `finanzas`, `contabilidad`, `gasto_express`, `reportes`.
- **Tablas ya en PostgreSQL:** `finanzas.items`, `finanzas.ncf_tipos`, `finanzas.ncf_secuencias`, `finanzas.facturas`
  (+ ítems y pagos), `finanzas.caja_sesiones`, `finanzas.contactos`, `contabilidad.*`.

## Avance por ronda
### fin-0 · Plan — hecho
- [x] `docs/plan-finanzas.md`: lo que hay hoy, menú del bloque, qué sección de Configuraciones nace en cada ronda,
      rondas fin-1 → fin-12, permisos y decisiones para Carlos.

### fin-1 · Perfil tributario e Impuestos — hecha
- [x] Configuraciones › Finanzas sale de «en espera» con dos secciones nuevas (y Contabilidad pendiente para fin-8).
- [x] **Perfil tributario** (`fis_*` en `sistema.configuracion`): tipo de contribuyente (jurídica, física, RST por
      ingresos o compras), mes de cierre, actividad económica, empleados, agente de retención, anticipos ISR, pagos al
      exterior y régimen de ITBIS (normal, exento, mixto). RNC y razón social se leen de Mi empresa.
- [x] **Obligaciones que se derivan**, en vivo: 606, 607, 608, 609, IT-1, IR-17, IR-3, TSS, anticipo, IR-13, IR-2,
      IR-1 y RST, con su vencimiento y el porqué (las usará el calendario fiscal de fin-10).
- [x] **Impuestos** (`finanzas.impuestos`, migración 040): ITBIS 18 / 16 / exento, propina legal, ISC y retenciones de
      ITBIS (30 %, 100 %) e ISR (2 %, 10 %, 27 %) sembrados; crear y editar (código único, tasa 0–100 %), activar /
      desactivar, predeterminado de ventas y de compras (uno de cada uno; «Exento» en ventas porque los servicios de
      salud no pagan ITBIS), eliminar con borrado lógico; cada cambio en la bitácora con antes y después.
- [x] Permiso: el de Configuraciones › Contabilidad (`puede_cfg_contabilidad`) hasta que haya permisos fiscales propios.

### fin-2 · Comprobantes NCF / e-NCF — hecha
- [x] Configuraciones › Finanzas › **Comprobantes** (= tab «NCF» de Facturación del CRM, ampliado; migración 041).
- [x] **Secuencias autorizadas**: nueva (tipo, desde, hasta, vencimiento —obligatorio en e-NCF—, alerta, n.º de
      autorización, nota) con vista en vivo del primer y último comprobante; editar (si ya se usó, solo ampliar el final,
      la fecha y la alerta); pausar / activar (`toggle_ncf_secuencia`); eliminar solo si nunca se usó. Lista con uso y
      barra, disponibles, **próximo número**, vencimiento y estado (activa, pausada, por agotarse, por vencer, agotada, vencida).
- [x] **Tipos de comprobante**: el catálogo oficial completo (B01–B17 de papel y E31–E47 electrónicos) con para qué sirve
      cada uno; se activan los que usa la clínica.
- [x] **Comprobante según el cliente** (consumidor final, contribuyente con RNC, Estado), **avisos** (días antes del
      vencimiento, alerta de agotamiento por defecto) y **numeración interna** (prefijos de factura interna, cotización y recibo).
- [x] **Anular NCF**: uno o un rango con el motivo del formato 608 y la fecha; lista de anulados. Los números anulados
      no se vuelven a usar (la toma los salta).
- [x] **Campanita**: secuencias por agotarse, agotadas, por vencer o vencidas.
- [x] **Toma del número** (`fiscal/ncf.ts › tomarNcf`, la usará Ventas en fin-4): dentro de la transacción de la factura,
      con bloqueo de la secuencia; probada con 5 facturas a la vez (números distintos y en orden).

### fin-3 · Maestros: Contactos y Productos — hecha
- [x] Página **Contactos** (`/contactos`, menú Finanzas, migración 042): un solo maestro de clientes y proveedores
      (`finanzas.contactos`, el de Inventario ampliado). Pulso (activos, clientes, proveedores, inactivos), buscador por
      nombre, RNC, cédula, teléfono o correo, pestañas con su número, lista del kit y paginación; URL `?vista ?q ?p ?id ?nuevo`.
- [x] **Ficha**: cliente / proveedor / ambos, persona física o jurídica, RNC o cédula **validados por su dígito
      verificador** en vivo (el RNC inválido no se acepta; la cédula que no cuadra se guarda si se confirma, porque algunas
      antiguas son así), contacto, comprobante que se le emite, moneda, días y límite de crédito, notas.
- [x] Sin duplicados: ni el mismo nombre (sin importar mayúsculas ni tildes) ni el mismo RNC / cédula.
- [x] **Traer empresas** de Salud ocupacional como clientes (enlazadas; si ya existían con el mismo RNC o nombre, solo se
      enlazan). El paciente se enlaza solo al facturarle (fin-4).
- [x] Activar / desactivar y eliminar (borrado lógico; no si tiene artículos u órdenes de compra). Todo a la bitácora.
- [x] Permisos del CRM, sin inventar: ver con «Ver facturas», «Ver existencias» o «Ver contabilidad»; editar con
      «Facturar», «Crear y editar artículos» o «Registrar movimientos».
- [x] **Productos** = Ítems (ya migrado): precio e ITBIS con su predeterminado; Ventas los usará en fin-4.

### fin-4a · Ventas: factura, cobros y anulación — hecha
Hecho **desde cero** (Carlos, 24-nov-2026: la Facturación del CRM es obsoleta y no se migra; tampoco sus facturas).
- [x] Esquema `ventas` (migración 043): `documentos` (cotización / factura / nota de crédito), `lineas`, `cobros` y
      `numeracion` (FAC-, COT-, REC- por año, con los prefijos de Configuraciones).
- [x] Página **Ventas y facturación** (`/ventas`, menú Finanzas): pulso del mes (facturado, cobrado, por cobrar,
      vencido), buscador por cliente, número, NCF o RNC, pestañas Facturas / Por cobrar / Cotizaciones / Borradores /
      Anuladas con su número, lista del kit y paginación; URL `?vista ?q ?p`.
- [x] **Totales solo con permiso (Carlos, 25-dic-2026):** el pulso de Ventas, las cifras de dinero de la vista de aplicaciones y los
      montos de los módulos del Dashboard salen solo a quien tiene «Ver el panel financiero», «Ver contabilidad» o «Ver
      reportes» (`veTotales` de `shared/permisos.ts`). Con solo «Ver facturas» se trabaja con cada factura; la API no manda los totales.
- [x] **Editor** (`/ventas/nueva`, `?tipo=cotizacion`): cliente (contacto, paciente o consumidor final con RNC opcional),
      fecha, vencimiento, comprobante (automático según el cliente o elegido), moneda, líneas del catálogo de Ítems o a
      mano (cantidad, precio, descuento %, impuesto) y resumen en vivo con el ITBIS por tasa. Un solo cálculo en
      `packages/shared/src/ventas.ts` para la pantalla y la API (redondeo por línea). Aviso de cambios sin guardar.
- [x] **Emitir**: en una transacción toma el número FAC- y el NCF de la secuencia activa (con bloqueo, saltando los
      anulados), fija el vencimiento por los días de crédito del cliente y enlaza al paciente como cliente en Contactos.
- [x] **Cobrar** parcial o total (nunca más del saldo) con método y referencia → recibo REC-; el estado sale de lo
      cobrado (por cobrar → pago parcial → pagada; «vencida» si pasó la fecha). **Anular un cobro** con motivo.
- [x] **Anular**: el borrador se descarta; la factura solo sin cobros vigentes y con el motivo del 608 → su NCF pasa a
      los anulados (no se reutiliza). Cotización: editar, convertir en factura (queda «aceptada») y anular.
- [x] Permisos del CRM: ver «Ver facturas», crear/emitir/cobrar «Facturar», anular «Anular facturas». Todo a la bitácora.

### fin-4b · PDF, validación por QR y envío — hecha
- [x] **PDF** de la factura y la cotización con el mismo sistema de la receta / orden médica (cabecera en degradado,
      barra de color, medidas por el papel), adaptado a comprobante fiscal: emisor y NCF arriba, «Facturado a» y
      «Comprobante» en dos tarjetas, tabla de líneas con ITBIS, desglose por tasa, total destacado, pagado / saldo, sello
      «Pagada», marca de agua y «ANULADA». Papel carta, media o A5 (`fact_pdf_formato`).
- [x] **Listo para el e-CF (fin-5)**: título según el tipo (E31, E32…), e-NCF, código de seguridad y fecha de firma en el
      pie; con e-CF el QR apunta a la consulta del timbre en la DGII. Con NCF de papel, el QR lleva a `/validar/factura`.
- [x] **Validación pública** (`/validar/factura?token=`, migración 044): auténtica o anulada, número, NCF, fecha, total,
      emisor y el cliente abreviado; ver y descargar el comprobante si no está anulado (`&descargar=1` desde el enlace).
- [x] **Enviar** por correo (con el PDF adjunto y el enlace) o WhatsApp (API del Hub o wa.me con el mensaje listo);
      historial en `ventas.envios` y en la bitácora (también cada apertura del PDF).

### fin-5a · Solo e-CF y padrón de RNC — hecha
Carlos (25-nov-2026): la clínica factura solo con **e-CF**. Venció la prórroga de la DGII para pequeños, micro y no
clasificados (15-nov-2026, Ley 32-23): la serie B (B01, B02…) ya no se emite; queda para consultar lo histórico.
- [x] Migración 045: E31 / E32 / E33 / E34 / E44 / E45 activos; la serie B y sus secuencias, apagadas; el comprobante
      según el cliente pasa a E32 (consumo), E31 (con RNC) y E45 (Estado); los contactos con B01/B02 pasan a E31/E32.
- [x] Emitir rechaza un tipo de papel con el aviso del electrónico que corresponde; al facturar solo se ofrecen los E;
      en Configuraciones la serie B se ve como «Papel · ya no se emite» y no se puede volver a activar.
- [x] **Padrón de RNC de la DGII** (`finanzas.padron_rnc`): se importa el DGII_RNC.zip completo (botón «Actualizar desde la
      DGII», subir el archivo a mano o la tarea semanal `POST /api/cron/padron`); búsqueda por RNC, cédula o nombre.
- [x] Contactos: al escribir el RNC muestra la razón social oficial, el estado (avisa si está suspendido o dado de baja)
      y «Usar estos datos». Ventas: el buscador de clientes trae también empresas del padrón; con RNC del padrón la
      factura sale como E31.

### fin-5b · Serie B de vuelta + asistente de Facturación electrónica — hecha
Carlos (25-nov-2026): la serie B vuelve a correr; el e-CF lo configura y lo comprueba la clínica misma con un asistente.
- [x] Migración 046: B01 / B02 / B04 / B14 / B15 y sus secuencias vigentes vuelven a emitirse; el comprobante según el
      cliente vuelve a B02 / B01 / B15. Modo de facturación `ecf_modo` = papel (por defecto) o electrónico: activo, cada
      tipo sale como su e-CF (B01 → E31, B02 → E32, B14 → E44, B15 → E45, B16 → E46); emitir rechaza el tipo que no toca.
- [x] **Configuraciones › Finanzas › Facturación electrónica** (`?s=ecf`), seis pasos: 1 requisitos de la DGII
      (autorización de emisor y certificado), 2 conector (directo a la DGII o proveedor JSON) y ambiente (Pruebas,
      Certificación, Producción; direcciones de la DGII editables), 3 certificado .p12 / .pfx (se abre en el servidor con
      su clave y se guarda cifrado AES-256-GCM, nunca se descarga) o datos del proveedor y su clave de API (cifrada),
      4 secuencias e-NCF, 5 **Verificar**, 6 **Activar** / volver al papel.
- [x] **Verificar** corre en el servidor y muestra cada paso con ✓ / aviso / ✗, el motivo y el tiempo: requisitos, RNC
      del emisor, resguardo de claves, certificado (vigencia), firma XML de prueba (RSA-SHA256, C14N) comprobada, secuencias
      E31/E32, servicios de la DGII y la **autenticación real** (semilla → firmarla con el certificado → token). Con
      proveedor: datos completos, conexión con la clave y secuencias. Queda en `finanzas.ecf_verificaciones` y la bitácora.
- [x] Activar solo con la última verificación correcta y **vigente** (huella de la configuración: si se cambia el
      certificado, la clave, el conector, el ambiente o las direcciones, hay que verificar de nuevo). El modo no se puede
      cambiar desde «Guardar» de la sección: solo con el botón del paso 6.
- [x] fin-5c1 (abajo). [~] fin-5c2: ~~notas de crédito electrónicas (E34), anulación de rangos (ANECF)~~ (flu-2 H2 + H3), contingencia y
      envío por proveedor tecnológico.

### fin-4c1 · Caja y secciones Facturación y Caja — hecha
- [x] **Ventas › Caja** (`/ventas/caja`, migración 047, reemplaza la caja de Facturación del CRM): un turno por usuario
      (CAJ-2026-00001), abrir con el fondo (sugerido en Configuraciones), cobros del turno enlazados solos y en vivo por
      método, cerrar con el arqueo billete por billete (o el total) contra lo esperado = fondo + efectivo cobrado; la
      diferencia, los totales y el conteo quedan guardados; si pasa de lo tolerado pide explicar en las notas.
- [x] Historial de turnos cerrados (todos para quien puede anular facturas; si no, los suyos) y **reabrir** con motivo.
- [x] Caja obligatoria (opcional): sin turno abierto no se cobra.
- [x] Configuraciones › Finanzas › **Facturación** (papel del PDF, marca de agua, sello, pie, términos, validez de las
      cotizaciones —la cotización nueva vence sola—, asunto y mensajes de correo / WhatsApp) y **Caja**.

### fin-4c2 · Cobrar cita con factura y facturas en Pacientes — hecha
- [x] **Agenda › Cobrar cita**: interruptor «Emitir la factura con su NCF» (marcado por defecto, `agenda_factura_auto` en
      Configuraciones › Facturación): tras el cobro de la Agenda se emite la factura con los estudios de la cita (el
      descuento se reparte en las líneas; sin ITBIS: el precio de la Agenda es el que paga el paciente), se cobra con el
      mismo método y entra al turno de caja; toast con «Ver factura». Una cita, una factura vigente. Si falta el permiso
      «Facturar» o el turno de caja obligatorio, se avisa antes de cobrar; si la factura falla después, el cobro queda y se dice por qué.
- [x] **Pacientes**: la pestaña Facturación, el saldo de la ficha, la vista rápida, el chip «Con saldo», la estadística
      y el contador del marco leen de Ventas (antes, la tabla del CRM); «Nueva factura» abre `/ventas/nueva?paciente=ID`
      con el paciente ya elegido; ningún botón abre el CRM.
- [ ] fin-5c (pendiente por decisión de Carlos, 25-nov-2026): conexión con el proveedor o directa a la DGII para enviar cada e-CF.
 Agenda › Cobrar cita, saldo en Pacientes y secciones Facturación y Caja de Configuraciones.

### fin-7a · Tesorería › Cuentas, movimientos y transferencias — hecha
Lo de Bancos y Caja Chica de la Contabilidad del CRM (entidades `banco` y `caja_chica`, `movimiento_get_lista`,
`movimiento_guardar`, `movimiento_contabilizar`) pasa a **Finanzas › Tesorería** (`/tesoreria`), sobre las mismas tablas
(`contabilidad.bancos`, `caja_chica` y sus movimientos), que ya usa el cobro de citas de la Agenda.
- [x] Resumen: saldo en bancos y en cajas chicas, lo que entró y salió en el mes (sin contar las transferencias internas)
      y aviso de cuentas sin cuenta contable.
- [x] Cuentas en tarjetas con saldo, número, fondo (barra del fondo en las cajas), movimientos y el último; crear y editar
      (banco: número, tipo, moneda; caja: monto del fondo; las dos: cuenta contable), inactivar / reactivar, papelera
      (solo sin movimientos, como el CRM) y restaurar.
- [x] Movimientos de cada cuenta con el **saldo corrido**, su asiento o «Contabilizar» (los del sistema —cobro de cita,
      pago de gasto— no se contabilizan a mano). Registrar: caja (ingreso, reposición, gasto con concepto) y banco
      (depósito, nota de crédito, transferencia recibida, retiro, cargo con referencia); contrapartida opcional = asiento
      (Debe/Haber como el CRM, diario «movimientos de caja y banco»). La caja chica nunca queda en negativo; los
      períodos cerrados no se tocan.
- [x] **Transferir** entre cuentas (nuevo): salida y entrada en una transacción y, si las dos tienen cuenta contable, un
      asiento (Debe la que recibe · Haber la que entrega).
- [x] Permisos del CRM: ver «Ver contabilidad», crear cuentas «Registrar movimientos», lo demás «Editar movimientos». Todo a la bitácora.

### fin-7b1 · Gastos y cuentas por pagar — hecha
Tesorería pasa a tres pestañas (`?tab=`): **Cuentas · Gastos · Por pagar**.
- [x] **Gastos** = entidad «Gasto» y `includes/contab-gastos.php` del CRM, con la misma regla: pulso (por pagar, vencido,
      pagado del mes, gastos del mes), vistas (por pagar, pagados, todos, anulados, papelera) con su número, buscador.
- [x] Registrar / editar: fecha y vencimiento, proveedor, RNC (9 u 11), NCF (B + 10 o E + 12), NCF repetido (se avisa;
      «Guardar aunque se repita»), concepto, centro de costo, monto + ITBIS = total, cuenta contable (o la del concepto, o
      la general de Ajustes), estado y de dónde salió el dinero.
- [x] **Pagado** → descuenta la caja o el banco (la caja no queda en negativo), deja el movimiento y crea el asiento
      (Debe gasto [+ ITBIS en compras] · Haber caja/banco, diario de gastos). Anular, papelera, volver a pendiente o
      cambiarle algo contable → se revierte (cancelado; en período cerrado, asiento de reversa con fecha de hoy) y, si
      sigue pagado, se vuelve a postear. Los pagados heredados del CRM sin caja ni asiento se editan sin descontar otra vez.
- [x] **Por pagar** (reporte_cxp del CRM): por antigüedad (por vencer, 0–30, 31–60, 61–90, +90) y por proveedor.
- [x] La reversión de asientos de la Agenda se hizo común (`revertirAsiento`) y la usan los dos.

### fin-7b2 · Gasto Express — hecha
`/gasto-express` (= `gasto-express.php`, `gasto-express-actions.php` e `includes/gastos-express.php` del CRM, menú Finanzas ›
Contabilidad › Gasto Express). Permisos del CRM: entrar `puede_usar_gasto_express`, leer y guardar
`puede_registrar_gasto_express`, reglas `puede_editar_reglas_gasto`.
- [x] Resumen: gastado este mes contra la misma altura del mes pasado, número de gastos, IA activa y lecturas que quedan hoy,
      últimos 8 gastos (vía, estado, contabilizado, foto) y este mes por concepto.
- [x] **Foto o PDF del comprobante** (cámara o galería): el teléfono la reduce a JPG de 2000 px (sin EXIF/GPS) y la API le
      vuelve a quitar todo bloque EXIF/XMP; se guarda en la carpeta PRIVADA (`gastos/tmp/<usuario>/<token>` mientras se
      confirma, `gastos/AAAA/MM/` al guardar; lo temporal de más de un día se borra solo). Se ve con sesión y permiso.
- [x] Lectura con la IA de Configuraciones › IA y APIs (Claude o Gemini) con esquema JSON forzado; interruptores
      `gx_ia_activa` (fotos) y `gx_ia_texto` (dictado/escrito) y tope diario por persona `gx_ia_tope_dia` (150), contado en
      la bitácora (`gasto_express_ia`). **Sin IA, con el tope o si falla:** la foto se lee en el teléfono con Tesseract (el
      mismo motor del lector de cédulas, sin CDN) y el texto pasa por el lector propio (montos «1,500» / «1.500,50» /
      «dos mil quinientos pesos», ayer/anteayer, NCF, RNC, ITBIS, efectivo/tarjeta/transferencia/cheque, «por pagar»).
- [x] **Dictar** (reconocimiento de voz del navegador, es-DO) y **Escribir** una línea; si el navegador no dicta, abre Escribir.
- [x] Clasificación en tres capas con su «por qué»: historial del mismo RNC/proveedor → reglas (la palabra más larga gana)
      y diccionario de rubros de RD contra los nombres de tus conceptos → sugerencia de la IA. Al cambiar el proveedor se
      vuelve a clasificar. Caja o banco sugerido (nombrado en el texto, por el método, o la primera caja que alcance).
- [x] Hoja «Confirma el gasto»: total grande con la miniatura, conceptos en chips (los más usados primero), Pagado / Por
      pagar, de qué caja o banco (avisa si el saldo no alcanza), método, cuenta contable si el concepto no tiene y no hay
      general, proveedor, fecha, y RNC, NCF, ITBIS, centro y nota en «Datos fiscales»; aviso de NCF repetido.
- [x] Guardar con las validaciones del CRM (fecha no futura, total > 0, ITBIS < total, RNC, NCF, NCF repetido, concepto
      activo, período cerrado), número `GX-00001`, tipo de pago por el método; pagado descuenta y hace su asiento
      (`sincronizarGasto`, el mismo de Tesorería). Bitácora con la capa que sugirió el concepto.
- [x] Reglas: lista, agregar (o cambiar el concepto de una palabra) y borrar (con `deleted_at`).
- [x] Tesorería › Gastos muestra «Ver comprobante» en los gastos con foto.
- [x] Corregido del CRM: la foto temporal ya no depende de la sesión PHP (queda atada al usuario); el error de IA nunca
      bloquea (siempre hay lectura local).
- [ ] La configuración de los interruptores `gx_*` y del tope sale en Configuraciones › Contabilidad (fin-8); mientras,
      valen sus valores por defecto. Las fotos subidas en el CRM (`uploads/gastos/`) se ven aquí cuando se copien en el corte.

### fin-7c1 · Compras y Formato 606 — hecha
`/compras` (menú Finanzas › Compras; permisos de la Contabilidad del CRM: ver, registrar, editar). El CRM no tenía facturas
de proveedor; su «exportar 606» sacaba las facturas de VENTA (eso es el 607): **corregido**.
- [x] **Facturas de proveedor** (`compras.facturas`, migración 048): proveedor del maestro de Contactos o escrito, RNC,
      NCF / e-CF y NCF modificado, tipo de bienes y servicios del 606 (01–11), fecha y vencimiento (días de crédito del
      proveedor o de Ajustes), servicios y bienes, ITBIS (botón 18 %) al costo o adelantable, retención de ITBIS (30/100 %) e
      ISR (2/10/27 %, con su tipo 01–08), ISC, otros impuestos, propina; total, retenido y **a pagar** calculados igual en la
      pantalla y en la API (`calcularCompra`). NCF repetido por proveedor avisado, período cerrado respetado. Número `CP-00001`.
- [x] **Asiento** al registrar: Debe gasto (cuenta, la del concepto o la general; + ITBIS adelantable aparte) · Haber
      Proveedores por pagar + ITBIS e ISR retenidos. Editar revierte y vuelve a asentar; sin las cuentas de Ajustes se guarda
      sin asiento y lo avisa.
- [x] **Pagos** parciales o totales desde caja (sin quedar en negativo) o banco, con forma de pago del 606, movimiento y
      asiento (Proveedores contra caja/banco); estado por pagar / pago parcial / pagada solo. Anular un pago devuelve el
      dinero y revierte su asiento; anular la factura pide motivo y que no tenga pagos vigentes.
- [x] **Formato 606** del mes: compras + gastos con NCF (los gastos ganan `tipo_bienes`), cada casilla (ITBIS facturado,
      retenido, al costo, por adelantar; ISR; forma de pago) y sus pendientes (sin RNC, NCF mal escrito o repetido,
      comprobante de consumo B02/E32 que no va, retención sin tipo o sin fecha de pago). **TXT** `606|RNC|AAAAMM|n` con las
      23 casillas por registro, solo las filas completas; descargarlo va a la bitácora.
- [x] Tesorería › Por pagar suma los saldos de las facturas de compra.
- [x] **Configuraciones › Finanzas › Compras**: cuentas de Proveedores, ITBIS e ISR retenidos, diario, ITBIS al costo por
      defecto (clínica exenta), tipo de bienes, días de crédito y prefijo.

### fin-7c2 · Por cobrar y estado de cuenta — hecha
- [x] **Tesorería › Por cobrar**: saldos de las facturas de venta emitidas por antigüedad (por vencer, 0–30, 31–60, 61–90,
      +90) y por cliente; Por pagar y Por cobrar comparten la misma pieza y cada fila abre el estado de cuenta del contacto
      (los gastos se enlazan al proveedor por RNC o nombre).
- [x] **Estado de cuenta** (`/contactos/:id/estado`, botón en Contactos): entre dos fechas (este año, 90 días, todo o a
      mano), saldo inicial, cargos, abonos, saldo al corte, vencido y antigüedad; por cobrar (facturas y cobros) y por pagar
      (compras, pagos y gastos) con saldo corrido; cada movimiento abre su documento. Imprimir (hoja limpia) y CSV (bitácora).
      Permisos: «Ver facturas» o «Ver contabilidad»; lo de proveedores solo con «Ver contabilidad».
- [ ] Notas de crédito de venta en el estado de cuenta, cuando Ventas las emita.
### fin-7d1 · Conciliación — hecha
Tesorería › **Conciliación** (pestaña nueva, migración 049):
- [x] **Con el banco**: importar el extracto (CSV de la banca o texto pegado; separador y columnas fecha, descripción,
      referencia, monto o débito/crédito detectados solos, o elegidos a mano; montos «1,500.00», «(150.00)», «1.500,00-»),
      con fecha de corte y saldo final del banco. Empareja solo por monto igual y fecha a ±5 días (prefiere la misma
      referencia). Pantalla de trabajo: cuadre (banco ± depósitos y retiros en tránsito contra libro ± lo que el banco
      registró y el libro no), líneas con emparejar / registrar en el libro (comisiones, intereses; con asiento si se elige
      la contrapartida) / ignorar / soltar, y lo del libro que no está en el extracto. **Cerrar** solo con diferencia cero
      y sin pendientes → movimientos conciliados; reabrir la última; historial por banco. Todo en la bitácora.
- [x] **Con la contabilidad** (conciliacion_get del CRM): saldo de cada caja y banco al corte contra su cuenta del mayor,
      con los motivos (movimientos a mano sin asiento, cuenta compartida, asientos sin movimiento, lo que queda sin
      explicar = saldo inicial) y la fecha de la última conciliación bancaria cerrada.
### fin-7d2 · Tasas de cambio — hecha
- [x] Tesorería › **Tasas de cambio** (migración 050, `finanzas.tasas_cambio`): la vigente del dólar y del euro (venta,
      compra, de cuándo es, cuánto cambió y aviso si no es de hoy), registrar la del día (fecha, moneda, compra, venta,
      fuente: Banco Central, banco de la clínica o manual; si ya existe se reemplaza), historial y quitar. Bitácora.
- [x] **Ventas**: una factura o cotización en USD/EUR guarda la tasa de venta vigente en su fecha (antes quedaba en 1) y
      el editor muestra la tasa y el total en pesos; sin tasa registrada no deja guardar y dice dónde registrarla.
- [ ] Traer la tasa sola del Banco Central (necesita su servicio y salida a internet del servidor; ver pendientes).
- Herramienta: `tools/sql-pg.mjs` escribe una línea por migración en `sql.generado.ts` (el archivo ya pasaba de 300).

### fin-8a · Contabilidad (libro, plan de cuentas, mayor y catálogos) — hecha
- [x] Módulo **Contabilidad** (`/contabilidad`, `puede_ver_contabilidad`; crear/editar con `puede_crear_` / `puede_editar_`),
      pestañas Resumen · Asientos · Plan de cuentas · Mayor · Catálogos (URL `?tab`).
- [x] **Resumen**: ingresos, gastos y resultado del mes contra el mes pasado, asientos del mes, saldos de hoy (cajas,
      bancos, por cobrar, por pagar) y la **salud contable** (lo que falta configurar, cada punto con «Arreglar»).
- [x] **Asientos** (libro diario): filtros por fechas, diario, estado, origen (manual / automático) y búsqueda; detalle con
      sus líneas, de dónde viene (cita, gasto, compra, venta…) y enlace al documento. Asiento manual: borrador o
      confirmado, Debe = Haber en vivo y «Cuadrar»; cancelar uno confirmado lo anula (periodo abierto) o hace su reversa
      (periodo cerrado). Los automáticos solo se deshacen desde su documento.
- [x] **Plan de cuentas**: árbol por código, totales por tipo, **ecuación contable** (Activo = Pasivo + Patrimonio +
      Resultado), subcuentas, activar/desactivar, eliminar si nunca se usó. **Catálogo base para clínicas dominicanas**
      (145 cuentas, 7 diarios y las 17 cuentas de los asientos automáticos ya elegidas), se ajusta con el contador.
- [x] **Mayor** de una cuenta o de un grupo (suma sus subcuentas): saldo inicial, saldo corrido y final; CSV a la bitácora.
- [x] **Catálogos**: diarios, centros de costo, conceptos (con su cuenta por defecto) y tipos de pago.
- [x] Configuraciones › Finanzas › **Contabilidad**: diarios y cuentas de gastos, movimientos, cobros de citas, cierre y
      resultado del ejercicio; exigir periodo abierto; IA de Gasto Express.
- [x] **Menú de Finanzas ordenado por el flujo**: Panel → Facturación → Compras (Compras, Gasto Express) → Tesorería →
      Contabilidad → Reportes → Maestros (Contactos, Ítems, Inventario) → ARS. «Por cobrar» y «Por pagar» viven en
      Tesorería (se encuentran en la búsqueda).
- Kit: el **Autocompletar** volvía a buscar en cada render y reabría la lista ya elegida (tapaba la fila de abajo);
  corregido para todo el CRM.
- Siguen: fin-8b (periodos y reportes: balanza, resultados, balance, flujo, ITBIS, centros) y fin-8c (asientos de Ventas).

### fin-8a+ · Pulso financiero, vista previa de la factura y ajustes (pedido de Carlos, 25-nov-2026) — hecha
- [x] **Pulso de dinero** (pieza del kit `PulsoDinero`, franja del CRM `ctb2-pulse`): Contabilidad (disponible hoy,
      cobrado este mes con «hoy», gastos del mes con su variación, por pagar con vencidos y borradores), Tesorería
      (disponible, entradas y salidas del mes con el neto, por pagar con lo que le deben a la clínica) y Ventas
      (facturado, cobrado, por cobrar con las cotizaciones abiertas, vencido). Cada cifra lleva a su detalle. Lo cobrado
      suma las citas cobradas y los recibos de Ventas que no vienen de una cita (sin contar dos veces).
- [x] Configuraciones › Facturación: **papel como el CRM** (hojas a escala Carta · Media carta · A5) y **«Así se ve»**:
      la hoja real de la factura o la cotización con datos de ejemplo y lo que se está editando, antes de guardar.
- [x] Editor de Ventas / cotización: el total ya no se superpone; las líneas se acomodan al ancho real del documento.
- [x] Kit: con 2 o 3 pestañas la barra se ajusta a su contenido (antes ocupaba todo el ancho).

### fin-8b1 · Períodos contables — hecha
- [x] Contabilidad › **Períodos** (contab-periodos.php del CRM): el período de hoy (abierto, cerrado o sin período, y si
      «Exigir período» está activo); cada año fiscal con su avance, cuántos meses cerró y su asiento de cierre; sus meses
      con asientos, borradores y monto movido.
- [x] Crear y editar años fiscales (máx. 18 meses, sin cruzarse) y períodos (dentro del año, sin cruzarse, número único;
      con asientos solo se cambia el nombre). Borrar solo si nunca se usó. **Generar** 12 meses o 4 trimestres con vista
      previa (lo que existe o choca se salta). **Abrir el año siguiente** con sus meses.
- [x] **Revisar y cerrar** un mes: borradores, asientos que no cuadran, gastos pagados y **facturas de compra** sin
      asiento (nuevo), cobros de citas y movimientos manuales sin asiento, meses anteriores abiertos; cada aviso lleva a
      donde se arregla. Con advertencias solo cierra «de todos modos» y quedan en el historial.
- [x] **Reabrir** con motivo (mínimo 5 letras); si hay meses posteriores cerrados pide confirmar la excepción.
- [x] **Cierre anual**: ingresos, costos, gastos y la utilidad o pérdida; genera el asiento que deja las cuentas de
      resultado en cero contra «Resultado del ejercicio» (diario de cierre, fecha del último día); revertirlo con motivo;
      **cerrar el año** (y sus meses abiertos). **Historial** de cada año y mes. Todo en la bitácora.
- Permisos como el CRM: editar «Editar movimientos»; cerrar y cierre anual «Cerrar períodos»; reabrir y revertir
  «Reabrir períodos».
- Sigue fin-8b2: reportes (balanza, estado de resultados, balance general, flujo de efectivo, ITBIS, centros de costo).

### fin-8b2 · Reportes contables — hecha
- [x] Contabilidad › **Reportes** (reporte_* del CRM), con rango y atajos (este mes, mes pasado, este año, año pasado),
      **Imprimir** (hoja con nombre y RNC de la clínica, solo el reporte) y **CSV** (bitácora). URL: ?r ?desde ?hasta ?comparar.
- [x] **Resultados**: ingresos, costos, gastos, utilidad bruta y neta con margen; cuenta por cuenta contra el mes
      anterior (rango de un mes completo) o las mismas fechas del año pasado, con su variación; mes a mes con barras.
- [x] **Balance general** a una fecha (saldo de apertura + asientos), comparable con otra fecha; comprueba
      Activo = Pasivo + Patrimonio + Resultado y avisa si no cuadra.
- [x] **Balanza de comprobación**: debe, haber y saldo por cuenta, con totales y si cuadra.
- [x] **Flujo de efectivo** real de cajas y bancos: saldo al empezar (calculado desde el de hoy), entradas, salidas,
      saldo mes a mes y por origen (cobros, gastos, pagos a proveedores, transferencias, otros).
- [x] **ITBIS** (el CRM solo veía el de los gastos): facturado en ventas, adelantado en compras y gastos con NCF válido,
      retenido a proveedores y el estimado a pagar del IT-1; avisa del ITBIS en gastos sin NCF válido.
- [x] **Centros de costo**: ingresos, costos, gastos, resultado y margen por área.
- Resultados y Centros no cuentan el asiento de cierre anual. Cada cuenta abre su mayor.
- Sigue fin-8c: asientos automáticos de Ventas (factura, cobro y anulación) y alertas contables.

### Ventas en vivo y Personalizar (pedido de Carlos, 25-nov-2026) — hecha
- [x] **Vista previa en vivo** debajo del total (factura y cotización): la hoja real con el papel y los ajustes de la
      clínica se llena mientras se escribe, con la marca «BORRADOR»; ya guardada o emitida cae el sello que toca:
      EMITIDA (con su NCF), PAGADA, ABONADA, COTIZACIÓN VÁLIDA (hasta…), ACEPTADA o ANULADA. «Ver en grande».
- [x] Una cotización emitida se ve «Vigente» (antes decía «Por cobrar»); convertida, «Convertida».
- [x] Personalizar: usa el color de la paleta elegida (antes morado fijo); lo seleccionado va en blanco (oscuro) o en el
      color del texto (claro) con el borde de la paleta; la barra de pestañas ya no se aplasta con contenido largo.
- [x] **Corriente de fondo**: en claro, neutra gris azulada (antes con el color de la paleta); color propio en degradado
      para claro y oscuro con «Predeterminado»; 4 estilos: corriente suave, líneas de datos, aurora y partículas
      (se pausan con «Movimiento» apagado, la pestaña oculta o «reducir movimiento»).
- [x] Perfil tributario: el régimen «Mixto» ya no se corta en 375 px.

## Corregido / mejorado
- El CRM empezaba cada secuencia en 1 aunque el rango dijera «desde 101», rellenaba los NCF de papel a 10 dígitos (son
  8: B0100000001) y no validaba que la serie fuera la del tipo ni que dos rangos de la misma serie se cruzaran: corregido.
- Encabezado fijo de las listas: también dentro de `.ck-lista` (fin-3) se fija a la página y ya no tapa la primera fila.
- Arreglo transversal hallado en esta ronda: con «Encabezado fijo» (Personalizar › Página de listado) el título de las
  listas quedaba fijo dentro de su contenedor y tapaba la primera fila; ahora se fija a la página (pantallas anchas).
- Ventas (fin-4a): el total se recalcula en el servidor con el mismo cálculo de la pantalla (el CRM confiaba en el total
  que mandaba el navegador); dos cajeros nunca reciben el mismo NCF; anular una factura cobrada exige anular antes los cobros.
- Caja (fin-4c): el CRM comparaba el efectivo contado solo contra lo cobrado, sin el fondo de apertura; ahora el esperado es fondo + efectivo cobrado. Un turno por usuario también en la base (índice único).
- Estilos: una regla global de Seguridad (`.is-ok` / `.is-mal` con fondo de color) se filtraba a todo el CRM al visitar esa página y pintaba de rojo o verde tarjetas de otros módulos; quedó encerrada en su gráfico.

### fin-8c · Asientos de Ventas y alertas contables — hecha (25-nov-2026)
- [x] **Emitir factura** → asiento (DV-): Debe Clientes por cobrar · Haber ingresos (la «Cuenta de venta» de cada ítem o
      la general) + ITBIS por pagar; con cuenta de descuentos, el ingreso va bruto y el descuento al Debe. Moneda
      extranjera: en pesos con la tasa del documento.
- [x] **Cobrar** → Debe la cuenta del método (efectivo, tarjeta, transferencia/cheque/otros, seguro ARS) · Haber Clientes
      por cobrar. Solo si la factura tiene su asiento (así por cobrar cuadra).
- [x] **Anular cobro o factura** → se revierte su asiento (cancelado en período abierto; reversa de hoy en cerrado).
- [x] Lo facturado desde la Agenda (origen «cita») **no** se asienta aquí: el cobro de la cita ya tiene su asiento.
- [x] Sin cuentas o con el período cerrado, el documento se emite igual, sin asiento, y el aviso dice qué falta;
      **Contabilizar pendientes** (en la alerta) asienta después las facturas y sus cobros.
- [x] Configuraciones › Finanzas › Contabilidad: tarjeta **Facturas de venta y sus cobros** (diario, por cobrar, ingresos,
      ITBIS, descuentos y una cuenta por método de cobro); el catálogo base las elige solas.
- [x] **Alertas contables** en Contabilidad › Resumen (las del CRM: período de hoy, períodos vencidos abiertos, bancos en
      negativo, cajas bajo el 20 % del fondo, gastos pendientes de más de 15 días, stock bajo; nuevas: facturas sin
      asiento, facturas vencidas de más de 30 días por cobrar y borradores viejos). Corrección: el CRM copiaba las alertas
      a una tabla y quedaban viejas; ahora se calculan en vivo y «Descartar» solo guarda la clave (vuelve si reaparece).
- Probado con datos ficticios (luego borrados): factura con descuento e ITBIS (2 162 = 2 162), cobros en efectivo y
  tarjeta, anulación de cobros y factura, factura sin cuenta → alerta → Contabilizar, descartar alerta; 1440 y 390 px.

### fin-5c1 · Emitir el e-CF a la DGII — hecha (25-nov-2026)
- [x] **XML del e-CF** en el orden exacto del XSD oficial v1.0 (E31, E32, E33, E34, E44, E45…): emisor, comprador, líneas con
      indicador de facturación (ITBIS 18 / 16 / 0 % o exento) y bien o servicio, totales, otra moneda y referencia (notas).
      Validado con `xmllint` contra los XSD de la DGII (`tools/ecf-xsd/`).
- [x] **Firma al emitir** (misma transacción): si no se puede firmar, la factura no se emite y el e-NCF no se gasta. Quedan
      fijos la fecha de firma y el **código de seguridad** (6 primeros caracteres de la firma).
- [x] **Envío con cola** (`finanzas.ecf_envios`): token de la DGII en caché (semilla → firma → token, 50 min; si da 401 se
      pide otro y se reintenta), e-CF completo → **TrackId** → consulta hasta «Aceptado», «Aceptado condicional» o
      «Rechazado»; consumo E32 < RD$250,000 → **resumen RFCE** (responde al momento). Sin conexión: «Sin respuesta» y se
      reintenta solo (1, 2, 4… hasta 60 min); la API revisa la cola cada minuto.
- [x] **En la factura:** bloque «Facturación electrónica» con estado, ambiente (pruebas: sin validez fiscal), e-NCF,
      código, firma, TrackId, mensajes de la DGII, «Enviar ahora / Consultar estado» y **XML firmado** (en la bitácora).
- [x] **PDF:** código de seguridad, fecha de firma y **QR del timbre** según el ambiente (`ConsultaTimbre`, o
      `ConsultaTimbreFC` para el resumen de consumo), con el total en pesos.
- [x] «Verificar ahora» pasa a llamarse **Probar conexión con la DGII** (Carlos).
- [x] `tools/simulador-dgii.mjs`: simulador local de la DGII (autenticación, recepción, TrackId, RFCE; valida XSD y firma;
      `RECHAZAR=1` para probar el rechazo), porque el entorno de desarrollo no llega a la DGII.
- Probado con datos ficticios (borrados): certificado de prueba, probar conexión, activar; E32 chica (RFCE aceptado),
  E32 grande y E31 (TrackId → en proceso → aceptado); DGII caída (sin respuesta y reintento); rechazo con su motivo;
  vista en escritorio y celular; PDF con el QR del timbre.
- **Pendiente con la DGII real** (`docs/pendientes-produccion.md`): enviar en TesteCF desde el servidor con el certificado
  de Carlos antes de pasar a certificación.

### fin-6a · Certificación e-CF — hecha (25-nov-2026)
- [x] Módulo **Finanzas › Certificación e-CF** (`/certificacion-ecf`, permiso de configurar contabilidad): los 12 pasos de
      la DGII (requisitos, certificado, postulación, pruebas de datos, aprobación comercial, simulación, representación
      impresa y su validación, URLs de recepción y de producción, declaración jurada, completada) con **progreso en vivo**.
- [x] Automáticos con los datos del sistema: RNC de Mi empresa, certificado vigente, e-CF aceptados / rechazados por tipo en
      el ambiente de Certificación, y Producción + e-CF activo al final. Los de la Oficina Virtual se marcan (pendiente /
      en curso / listo) con número de solicitud, fecha y nota, en la bitácora.
- [x] Cambiar el ambiente (Pruebas, Certificación, Producción) desde los pasos: vuelve al papel hasta probar la conexión y
      activar de nuevo; a Producción solo con la declaración jurada lista. Aviso arriba del ambiente en que se está.
- [x] Corrección: un estilo de Ítems (`.is-listo`) pintaba un borde en cualquier pieza con esa clase en todo el CRM.
- [ ] fin-6b: recepción de e-CF de otros emisores (URLs públicas de recepción, aprobación comercial y autenticación),
      Facturas recibidas (ACECF / ARECF) y la aprobación comercial.
- [x] Corriente de fondo (Carlos): nunca por encima de nada; los estilos nítidos se desvanecen en la franja del header y
      quedan más tenues. Estilo nuevo **Red neuronal Ecognia** (IA): nodos, hilos por cercanía y pulsos que viajan.

### imp-1 · Ticket térmico (voucher) de facturas y cotizaciones — hecha (26-nov-2026)
- [x] **Ticket de 80 o 58 mm** (`ventas/pdf/ticket.ts`), con el estilo de la referencia de Carlos y lo que pide la
      representación impresa del e-CF:
      - emisor y tipo de comprobante (p. ej. «Factura de crédito fiscal electrónica»);
      - e-NCF con «Válido hasta» (vencimiento de la secuencia; no en E32/E34);
      - fecha y hora, cliente con RNC, contado o crédito, quién atendió;
      - detalle (cant., descripción, ITBIS, total) y totales;
      - detalle de impuestos por tasa y pagos aplicados;
      - QR de la DGII, código de seguridad y fecha de firma digital.
      Las cotizaciones dicen «no es comprobante fiscal».
- [x] **Botón «Ticket»** en la factura y la cotización, y un ícono de impresora en cada cobro para el **recibo de pago**
      (no es comprobante fiscal).
- [x] **Cierre de turno de Caja en ticket:** fondo, totales por método, esperado contra contado, cuadra, sobrante o
      faltante, conteo de billetes y firmas. Ícono de impresora en el historial de la Caja.
- [x] **Configuraciones › Finanzas › Facturación:** ancho del rollo (80 / 58 mm) y logo en el ticket. La vista previa
      «Hoja | Ticket» muestra el voucher a su ancho real, como e-CF con QR y código de seguridad.
- [x] Certificado .p12 probado: se abre y firma con el formato moderno (AES-256) y el antiguo de Windows y certificadoras
      (3DES/RC2); una clave incorrecta da su aviso.
- Se imprime por el navegador a la impresora térmica instalada. Imp-2 suma el USB directo sin diálogo, el vale y el arqueo
  de caja chica, y la receta, la orden y el referimiento en ticket.
- [x] Ajustado a los «Modelos ilustrativos de Representación Impresa» de la DGII (Carlos, 26-nov-2026):
      - «Fecha Vencimiento» de la secuencia, también en la hoja (PDF); no sale en E32, E33 ni E34;
      - «Fecha Emisión», «Razón Social Cliente / RNC Cliente»;
      - cada línea con cantidad × precio, ITBIS y valor;
      - «Subtotal Gravado», «Exento», «Total ITBIS» y «Total»;
      - QR, «Código de Seguridad» y «Fecha de Firma Digital».

### pos-1 · Punto de venta en línea — hecha (26-nov-2026)
- `/pos` (fuera del marco, permiso «Facturar»), solo claro; enlace «POS» en Ventas. Plan: `docs/plan-pos.md`.
- API: `pos_catalogo` (ítems activos con familia y foto) y `pos_vender` en `/api/ventas` (`modulos/ventas/pos.ts`): guarda la
  factura, la emite con su NCF y registra los pagos en el turno de caja. Si la caja es obligatoria y no hay turno, se niega
  **antes** de emitir (no quedan facturas emitidas sin cobrar). Mismo cálculo, asiento y e-CF que Ventas.
- Pantalla (`web/modulos/pos/`): catálogo con buscador, familias en `PestanasGoo` y tarjetas (tocar suma; mantener pulsado,
  clic derecho o Mayús+Intro abre cantidad y precio); recibo en vivo con entrada de resorte, FLIP, deslizar para quitar con
  «Deshacer» y cifras que ruedan (`Cifras.tsx`); cliente (búsqueda, padrón, consumidor final), contado/crédito, comprobante y
  nota; cobro con efectivo (exacto o billetes sugeridos y cambio), tarjeta, transferencia u otro; sello «EMITIDA · NCF» y
  ticket térmico automático (imp-1); «Reimprimir», «Ver factura», «Nueva venta». En el celular, barra para alternar catálogo
  y recibo. Probado con datos ficticios en 1280/1024/375/280 px (sin desbordes) y la venta completa en la base.
- Corrección propia: una página fuera del marco debe llamar `telonAbrir` (si no, el telón de marca la tapa al entrar directo).
- Decisiones de Carlos en `plan-pos.md` §5 (sin respuesta: se siguen las propuestas).

### pos-2 · POS completo en línea — hecha (26-nov-2026)
- Menú ⋯ (`pos/menu/useMenuPos.tsx` + `Modales.tsx`): descuento % a toda la venta (cada línea, antes del ITBIS; permiso
  «Facturar», como propuso el plan), guardar como **cotización** (sale su ticket) o **pre-factura** (borrador en Ventas),
  **apartar** y retomar ventas (solo en memoria: no quedan datos del cliente en el equipo; un punto ámbar en ⋯ avisa que hay
  apartadas), limpiar, **abrir caja** (fondo y notas) o **cerrar caja** (el mismo arqueo de Ventas › Caja), cambiar de
  cajero (cierra la sesión y vuelve al POS al entrar) y la lista de atajos.
- Cobro: «Un método» o **pago mixto** (hasta 4 partes, «Completar» pone el resto; cada parte es su recibo en la caja);
  en efectivo, **teclado de billetes y monedas** dominicanos que suman, montos sugeridos, «Exacto» y el cambio.
  Método en cuadrícula de botones (4 opciones: con `Alternar` se cortaba en el celular).
- Atajos: F2 o / buscar, F4 cobrar, F6 descuento, F7 apartar, F8 nueva venta, Mayús+Intro en una tarjeta.
- Probado con datos ficticios: descuento 10 % (2,100 → 1,890), cobro mixto efectivo + tarjeta (2 recibos), apartar y
  retomar, cotización COT-; 1280 y 360 px sin desbordes.
- Sigue **pos-3** (PWA, base local, registro de equipos y bloques de numeración): necesita la decisión de Carlos sobre el
  camino sin conexión (a) modelo 3.2 o (b) serie B.

### pos-3 · POS sin conexión (y la subida de pos-4) — hecha (26-nov-2026)
- **Decisión de Carlos:** por defecto (a), el modelo 3.2 de la DGII: ticket «Documento no válido para fines fiscales» y el
  e-CF al subir. Si la clínica lo configura, (b), el modelo 4.2 con serie B. Está en Configuraciones › Finanzas › Caja ›
  «POS sin conexión» (`pos_offline_modo`, `pos_bloque_tamano` = 200).
- **Servidor** (migración **054**; `ventas/posEquipos.ts`, `posSubir.ts`):
  - `ventas.pos_equipos`: guarda el token del equipo como hash. Activar y revocar pide «Anular facturas».
  - `ventas.pos_bloques`: números internos de factura reservados por año y, en serie B, NCF B02 y B01 tomados con la
    secuencia bloqueada.
  - `documentos.uuid_origen`, único: un doble toque, un reintento o una subida repetida nunca crean dos facturas (plan
    de flujos P4). El borrador de un intento fallido se reutiliza (`borradorDe`).
  - `pos_subir` comprueba que el número (y el NCF) son de un bloque de ese equipo y no se usaron, y que el cajero está
    activo y puede facturar.
  - Después emite con esos números y la hora real (`emitirVenta(…, pre)`). Los cobros quedan a nombre del cajero; sin
    turno abierto no se rechazan, mediante una opción interna `sinConexion` que no viene del cliente.
- **Equipo** (`pos/offline/`):
  - `db.ts`: IndexedDB con cada valor cifrado con AES-GCM. La llave es una CryptoKey que no se puede exportar.
  - `equipo.ts`: activar el equipo, recibir y gastar los bloques. Cada número se marca como usado antes de imprimir.
  - `pin.ts`: PIN del cajero (PBKDF2, 150 000 vueltas). Cinco intentos fallidos lo bloquean 5 minutos.
  - `venta.ts`: la cola cifrada de ventas y el ticket con la leyenda del modelo que corresponda.
  - `subida.ts`: sube solo al volver la red; lo que la API rechaza queda «Por revisar».
  - `EntradaPos.tsx`: sin internet, se entra con PIN.
  - `pwa.ts` y `public/sw-pos.js`: la app instalable, con `ignoreVary` y precarga de las piezas diferidas.
- **Menú ⋯ › Sin conexión:** estado del equipo, activarlo, actualizar números, crear el PIN, «Subir ahora» y «Por revisar».
- **Necesita HTTPS:** con http no hay `crypto.subtle` ni service worker. El POS sigue cobrando en línea (UUID con
  `getRandomValues`) y el modal lo explica. Está anotado en `pendientes-produccion.md`.
- **Probado con Playwright y datos ficticios:**
  - Activar el equipo y crear el PIN.
  - Cortar la red, cobrar y ver el ticket y el sello «SIN CONEXIÓN».
  - Recargar sin red: aparece la pantalla de PIN (el PIN malo se cuenta) y se vende con el catálogo guardado.
  - Al volver la red se sube solo: factura pagada con los números reservados.
  - En serie B: B02 a consumidor final y B01 con RNC.
  - En el modo diferido: el NCF se asigna al subir.
- **Arreglos encontrados al probar:**
  - Una pieza que se carga al usarla (`sweetalert2`) faltaba sin red y `vite:preloadError` recargaba la página: ahora se
    precarga, y sin red ya no se recarga.
  - `Vary: Origin` impedía encontrar lo guardado.
  - Un bucle de subida repetía el aviso.
  - Con http, `crypto.randomUUID` no existía.
- **Falta (pos-4):** el aviso en el CRM y la sección «Equipos sin conexión» de Finanzas con lo que se sube en tiempo real
  y la revocación desde ahí. pos-5: la prueba de corte completa.

### flu-1 · POS ↔ Agenda y el dinero de la cita — hecha (26-nov-2026)
- **POS → Agenda** (`ventas/posCita.ts`, decisiones D1–D4 de Carlos). Con servicios en el recibo, la venta crea la cita
  completada y pagada:
  - con la hora exacta, el médico elegido (obligatorio si hay médicos) y los servicios como estudios;
  - un consumidor final también tiene su cita, y la nota dice que se puede convertir en paciente;
  - si el paciente (o el contacto enlazado a un paciente) tiene una cita pendiente hoy, el POS ofrece **cobrar esa**;
  - el asiento es uno solo, el de Ventas (`origen='pos'`), y el inventario se consume por la cita;
  - **anular** la factura deja la cita pendiente y sin cobrar, y devuelve el inventario.
  - Vale también para lo vendido sin conexión, al subirlo.
- **Migración 055:** una cita tiene como máximo una factura vigente (índice único; si hay duplicados en la copia, no falla:
  avisa).
- **Arreglos de la auditoría** (`docs/auditoria/flujo-1-dinero.md`):
  - el cobro facturado cuenta solo en el cierre de Ventas (D2);
  - anular va en un solo sentido: la Agenda pide anular en Ventas, y anular en Ventas también anula en la Agenda;
  - volver a cobrar una cita cobra el saldo de su factura;
  - corregir el método en la Agenda corrige el cobro de Ventas;
  - el descuento de la cita se reparte en montos exactos;
  - `cita_id` no se acepta desde fuera;
  - lo vendido sin conexión lleva la fecha en Santo Domingo y la hora real del cobro;
  - en el POS: UUID obligatorio, pagos = total y el UUID de un documento borrado se libera.
- **Cuadre:** `tools/cuadre.sql` (24 consultas, todas deben dar 0 filas).

### pos-4 · Lo que el CRM ve de los equipos sin conexión — hecha (26-nov-2026)
- **Migración 056:**
  - `pos_equipos.pendientes`: cada equipo informa cuántas ventas tiene sin subir (`pos_pulso`).
  - `ventas.pos_rechazos`: lo que la API rechaza al subir se guarda aquí y se marca resuelto cuando esa venta se sube bien.
- **Campanita:** «Subiendo N facturas emitidas sin conexión desde [equipo]» y «N ventas sin conexión por revisar». Llevan a
  Ventas › Equipos sin conexión. Los ve quien tiene «Ver facturas».
- **Ventas › Equipos sin conexión** (`/ventas/equipos`, botón «Equipos» en Ventas; se actualiza cada 10 s), con
  `PestanasGoo` y tres pestañas:
  - **Subidas:** factura, equipo, cajero, hora de la venta y de la subida, total y si quedó en la Agenda.
  - **Por revisar:** motivo e intentos. La venta sigue en el equipo y se reintenta sola.
  - **Equipos** (solo con «Anular facturas»): estado, última conexión, facturas disponibles y «Revocar».
- **Probado con datos ficticios:**
  - el pulso de 3 ventas en cola aparece en la campanita;
  - un número ajeno sale 409 y queda «Por revisar», en la página y en la campanita;
  - la página se ve bien en 1280, 375 y 280 px.
- Sigue **pos-5:** la prueba de corte completa.

### flu-1 (cierre de pendientes) · Agenda, caja y asientos — hecha (26-nov-2026)
- **H7 (aprobado por Carlos):** el cierre de la Agenda cuenta solo lo cobrado, por la fecha del cobro. Las citas
  completadas sin cobrar salen aparte como «Por cobrar» en la pantalla y en el ticket; no suman.
- **H8 · Migración 057:** anular un cobro de un turno ya cerrado no cambia ese turno. Pide tener el turno abierto y queda
  en él como devolución (resta de lo esperado; en «Cobros del turno» sale con «−» y «Devolución»).
- **H9a:** lo vendido sin conexión entra al turno del cajero que estaba abierto a la hora de la venta. Si ese turno ya se
  cerró, queda en él y la subida avisa que se revise su diferencia.
- **H11 · Migración 058:**
  - «Contabilizar» bloquea cada factura y cobro (`FOR UPDATE`), y un índice único impide dos asientos vigentes de la misma
    factura o cobro;
  - nueva alerta «cobros sin asiento», que «Contabilizar» también asienta.
- **H12:** alerta «citas cobradas en la Agenda sin asiento»; «Contabilizar» les hace el asiento o dice qué cuenta falta.
- **H4 · Migración 059:** si la factura de una cita falla después del cobro, la cita guarda por qué y la Agenda muestra
  «Por revisar» con «Completar facturas». Emite lo que falte y cobra solo el saldo: nunca cobra dos veces.
- **Cobro de una venta del POS:**
  - al anular solo el cobro, la cita queda por cobrar;
  - al volver a cobrarla en Ventas, la cita vuelve a cobrada.
- **Cuadre:** todo en 0, salvo C13 en la base de prueba (no tiene cuentas contables).

### pos-5 · Prueba de corte del POS sin conexión — hecha (26-nov-2026)
- **Recorrido probado** (Playwright y datos ficticios):
  1. activar el equipo y crear el PIN;
  2. cortar la red y **recargar** el POS: abre desde el service worker y pide el PIN;
  3. vender sin red (servicios con médico): ticket «SIN CONEXIÓN» con número reservado y la venta en la cola;
  4. volver la red: «Volvió la conexión · N por subir. Entrar para subir»;
  5. entrar con el usuario: vuelve al POS y sube todo solo.
- **Revisado en la base:**
  - cada venta quedó como factura pagada con su NCF, con la hora real de la venta (no la de la subida);
  - el cobro entró al turno que estaba abierto a esa hora (H9a);
  - la cita se creó completada, con la hora exacta, el médico y el servicio, y no cuenta en el cierre de la Agenda (D2);
  - Ventas › Equipos sin conexión las muestra en «Subidas»;
  - cuadre en 0 (salvo C13 en la base de prueba).
- **Arreglos que salieron de la prueba:**
  - Sin PIN, recargar sin red mandaba al inicio de sesión y no se podía vender: ahora, con el equipo activado, el POS
    avisa al cajero que no tiene PIN.
  - El cajero con PIN no se enteraba de que volvió la red y nada se subía: ahora ve «Volvió la conexión» con
    «Entrar para subir».
  - Después de iniciar sesión siempre se iba al inicio y no a la página de origen: ahora vuelve a ella. Vale para el POS
    y para cualquier enlace directo.
  - Caché del service worker en `ecognia-pos-v2`.
- **No se pudo probar aquí:**
  - el e-CF real (la base de prueba no tiene certificado ni ambiente de la DGII);
  - los asientos (la base no tiene cuentas contables; sale la alerta).

  Hay que repetir la prueba en producción con HTTPS.

### flu-2 · Anulaciones y reversos — arreglos (26-nov-2026)
- **H1 (crítico):** «Emitir factura» del editor de Ventas respondía 404. Lo había roto un comentario de flu-1 (PR #179).
- **H4:** la Agenda no cobra una cita que tiene factura en Ventas (responde «cóbrala allá»). Así el dinero no entra dos veces.
- **H5:** reabrir un turno y volver a cerrarlo no resta dos veces lo devuelto en otro turno.
- **H6:** anular y cobrar bloquean el turno, así que no chocan con el cierre de caja.
- **H7:** anular la factura de una venta del POS deja la cita pendiente en la misma transacción.
- **H9:** una cita con factura vigente no se cancela ni va a la papelera.
- **H10:** la anulación manual de NCF rechaza los números que están en una factura vigente.
- **H13:** no se anula una cotización ya convertida en factura.
- **H15b:** mandar a la papelera una cita completada devuelve sus insumos; restaurarla los vuelve a usar.
- **H16 · Migración 060:** al reabrir un turno, su cierre anterior queda guardado en `cierres`.
- **Cuadre:** C25–C42 nuevas; C10 y C17 ajustadas.
- **Decididos por Carlos (27-nov) y hechos:** H8, H12, H14 y H15a (PR #182) y H2 + H3 (abajo).

### flu-2 · H2 + H3 · Nota de crédito (B04 / E34) y ANECF — hecha (27-nov-2026, migración 061)
Decisiones de Carlos: la nota puede ser **parcial o total**, y en cada línea con insumos hay una casilla **«Devolver al
inventario»** (marcada en productos, desmarcada en servicios).
- **Nota de crédito** (Ventas › factura › «Nota de crédito»; permiso «Anular facturas»):
  - se acredita por **unidades o por monto** en cada línea; la suma de las notas nunca pasa de lo facturado;
  - rebaja primero el saldo de la factura (columna `acreditado`) y lo que sobra se **devuelve** al cliente, como cobro
    negativo en el turno abierto (en efectivo, pide turno);
  - NCF **B04**, o **E34** si la factura es e-CF o la facturación electrónica está activa; código de modificación 1 (anula
    todo) o 3 (corrige montos); en el E34, `InformacionReferencia` e `IndicadorNotaCredito` (1 a más de 30 días);
  - con e-CF, solo después de que la DGII aceptó la factura;
  - **un asiento** contrario a la factura (ingresos + ITBIS al Debe; Clientes por cobrar y caja/banco al Haber);
    «Contabilizar pendientes» también asienta las notas;
  - «Devolver al inventario»: vuelven los insumos de ese estudio de la cita, al mismo lote y costo y nunca más de lo que
    salió (si después se reabre la cita, vuelve solo lo que queda);
  - la nota no se anula, y una factura con notas ya no se anula; la devolución no se anula aparte.
  - **nota total de una factura de cita** (Carlos, 27-nov): la cita vuelve a pendiente, su PACS se cancela y vuelven los
    insumos; si el paciente vuelve, se cobra y factura de nuevo.
- **Dónde se ve:** vista «Notas de crédito» en Ventas; en la factura, sus notas, «Acreditado» y las devoluciones; en la
  nota, la factura y el NCF que modifica; PDF y ticket «Nota de crédito»; estado de cuenta del contacto; sello
  «ACREDITADA».
- **ANECF:** anular una factura e-CF que no salió la saca de la cola (estado «anulado») y su e-NCF va a la DGII en un
  ANECF (cola con reintentos); si ya salió, no se anula (nota de crédito). La anulación manual de rangos E también se
  envía y rechaza los e-NCF que ya están en la DGII. El envío del e-CF bloquea su fila (no se cruza con «Anular»).
- Saldos con `total − acreditado − pagado` en Ventas, Tesorería, Contabilidad, Pacientes y estado de cuenta.
- **Cuadre:** C43–C48 nuevas; C03 y C27 ajustadas. Simulador de la DGII con el ANECF.
- **Investigación DGII (Carlos aprobó, migración 062):** ITBIS de notas a más de 30 días a una cuenta de gasto;
  «Corregir y reenviar» un e-CF rechazado (e-NCF nuevo); envío en dos pasos («enviando» y consulta de TrackId por e-NCF
  antes de reenviar o anular); aviso en la campanita a las 48 h sin respuesta.
- **Pendiente:** el 607/608 (fin-10) debe incluir las notas de crédito con su NCF modificado y los ANECF; contingencia
  (serie B) de fin-5c2.

### ag-4 · La factura de un estudio crea su cita (camino A) — servidor hecho (27-nov-2026)
- **Migración 063:**
  - `items.requiere_cita` («Se agenda»; al empezar, encendido en los servicios);
  - `lineas.medico_id`;
  - `documentos.paciente_atendido_id`;
  - `citas.venta_id`, con índice único (una cita por factura).
- **Al emitir** (Ventas, POS y lo subido sin conexión), dentro de la misma transacción:
  - si hay paciente y una línea de estudio, se crea la cita completada a la hora de la factura y sin cobrar;
  - lleva un estudio por línea, con su médico y su neto;
  - en el POS, la cita elegida se valida.
- **Después del commit:** insumos, PACS y evaluación (`realizarCita`), y una entrada en la bitácora (`cita_desde_venta`).
- **Cobro:** la cita queda cobrada cuando la factura queda pagada (un cobro parcial o una venta a crédito no la marcan).
  La Agenda no la cobra.
- **Anular o nota de crédito total:**
  - la cita creada por la venta queda cancelada y la que ya existía vuelve a pendiente;
  - PACS y la evaluación que no se hicieron se cancelan;
  - los insumos vuelven.
- **Otros cambios:**
  - «Cobrar y completar» de la Agenda también crea PACS y la evaluación;
  - el editor puede mandar un UUID para no duplicar borradores.
- **Pendiente:** la pantalla (ver `docs/auditoria/flujo-4-sin-cita.md` §Estado).

### fin-13a · Factura primero: la base (7-dic-2026)
Diseño en `docs/auditoria/flujo-6-clinico.md` §9 y base legal en `docs/legal/fin-13-retencion-por-pago.md`. **Nada visible
cambia todavía:** la barrera entra en 13d y todo se enciende junto con `fin13_desde` (vacío = apagado, todo «legado»).
- **Migración 081:**
  - `clinico.ordenes`: una orden por línea de factura y unidad, por estudio cubierto por la ARS o por urgencia sin
    factura (con motivo y quién autorizó);
  - `servicio_clinico` en subcategorías e ítems: imagen si tiene modalidad PACS, evaluación si «genera evaluación»;
  - `cita_estudio_id` en las líneas, cortesía con motivo, crédito aprobado en Contactos;
  - `orden_id` único en PACS, Evaluaciones, Certificados y Consultas.
- **Cobro clínico:**
  - `decidirCobro()` en `packages/shared/src/cobro-clinico.ts`, con 16 pruebas;
  - `estadoCobro()` en `ventas/estadoCobro.ts`, que solo lee;
  - la regla legal: el cobro nunca bloquea la firma ni el envío al médico tratante; solo retiene la entrega al
    paciente, y nunca lo urgente o crítico.
- **Cuadre:** C80–C93 en `tools/cuadre.sql`.
- **Se pasa a otras rondas, porque son pantallas y se le muestran antes a Carlos:**
  - el selector «Servicio clínico» en Ítems pasa a 13b;
  - el permiso `puede_atender_sin_factura` en el editor de Usuarios pasa a 13e.

### fin-13b · Las órdenes nacen de la factura (7-dic-2026)
Con las decisiones D2–D5 de Carlos. **Sigue apagada** mientras `fin13_desde` esté vacío o en el futuro: hasta entonces la
Agenda crea PACS y evaluaciones como antes.
- **`clinico/ordenes.ts` y `clinico/registro.ts`:**
  - `ordenesDeFactura` corre dentro de la transacción de `emitirVenta`. Si falla, la factura no se emite (I1, I9);
  - abre una orden por línea con servicio clínico y por unidad (D5), cada una con su estudio PACS o su evaluación
    («solicitados»). Es idempotente;
  - si la cita ya tenía un estudio o una evaluación sin orden (de antes de fin-13), lo adopta y no lo duplica;
  - la línea sin `cita_estudio_id` se enlaza al estudio de su cita que tenga el mismo ítem;
  - `ordenesDeArs` (D4): cuando la ARS cubre todo, la orden nace al completar la cita con su reclamo vigente;
  - `ordenesDeCita`: al completar la cita o vincular su paciente, crea las órdenes que falten;
  - `exigirFacturaPrimero` (D2): completar o cobrar sin «Emitir factura» una cita con servicio clínico da 409 «Factura
    primero», salvo que ya tenga su factura emitida o que la ARS cubra todo.
- **Cambia en:**
  - `ventas/emitir.ts`, `agenda/realizar.ts` (`clinicoDeCita`), `agenda/escribir.ts` y `agenda/cobros.ts`;
  - `pacientes/guardar.ts` y `pacientes/extra.ts`.
- **Migración 082 (H6):** «una evaluación por cita» rige solo para las que no tienen orden.
- **Probado** en una base con datos ficticios: factura con eco, 2 evaluaciones y un producto, ARS al 100 %, cita sin
  factura, adopción, interruptor apagado y C80–C93 en 0.
- **Falta, y se le muestra antes a Carlos:**
  - quitar los botones «Completar sin cobrar» y «Cobrar sin factura» en la Agenda (hoy la API ya responde 409);
  - el selector «Servicio clínico» en Ítems.

### fin-13c · Anulaciones (7-dic-2026)
Corrige H4, H5 y H11 de `docs/auditoria/flujo-6-clinico.md` §6, con `clinico/anular.ts`:
- **`anularOrdenes`**, dentro de la transacción de quien llama:
  - lo llaman la anulación de cualquier factura (también las de la Agenda), la nota de crédito que cubre una línea
    completa (la parcial por monto no anula) y el reclamo de la ARS que se anula;
  - sin informe firmado: la orden queda «anulada», su estudio PACS «cancelado» y su evaluación «anulado»; el borrador se
    conserva;
  - con informe firmado: el informe queda, la orden pasa a «informado», `estadoCobro` da «anulado» y el médico firmante
    recibe una tarea de prioridad alta «Facturación anulada».
- **«Reabrir»** un estudio PACS o una evaluación cuya orden se anuló da 409 (`exigirNoAnulado`).
- `revertirEstudiosCita` (H8) solo toca lo que no tiene orden.
- Los mensajes de anular y de la nota de crédito dicen qué se canceló y qué ya estaba firmado.
- **Probado** con datos ficticios: nota parcial y nota del resto, factura anulada con una evaluación firmada, ARS y
  «Reabrir».

### fin-13d · Barrera de firmar y entregar, parte 1: PACS y Evaluaciones (7-dic-2026)
Aplica D1 y D10 (`docs/auditoria/flujo-6-clinico.md` §5, H10 y H16) con `clinico/barrera.ts`. Todo sigue apagado hasta
que se ponga `fin13_desde`.
- **Firmar** (informe PACS y «Completar y firmar» de la evaluación): siempre, aunque haya saldo; lo atendido sin factura
  no se firma salvo urgente o crítico; lo anulado nunca. El médico tratante recibe lo firmado.
- **Entregar** (envío al paciente de PACS; correo y WhatsApp de la evaluación; envío a la empresa): solo pagado,
  cubierto por la ARS, a crédito aprobado, cortesía o sin orden (lo de antes de fin-13). Lo urgente o crítico pasa y queda
  en la bitácora (`cobro_clinico`). Con fin-13 encendido pide el permiso nuevo **«Entregar informes y documentos»**
  (`puede_entregar_documentos`, grupo Clínica): hay que dárselo a quien entrega antes de activar.
- **PDF retenido:** `pdf_ctx` de PACS y de la evaluación sale como vista previa, sin firma, sello ni QR, con el aviso
  `retenido` (la marca en pantalla va en 13g).
- **QR público** (H16): el PDF y las imágenes del QR de PACS dan 403 mientras la entrega esté retenida, salvo que ya se
  haya entregado antes.
- **«Entregado» a mano** (H10): con fin-13 encendido, solo un envío marca el estudio como entregado.
- **Probado** con datos ficticios: factura con saldo, pagada, urgente y fin-13 apagado.
- **Falta (13d-2):** Certificados, Notas y el reporte de salud, que esperan D6 y D7. La validación pública de la
  evaluación (solo dice si es auténtica) no se retiene.

### fin-13d · parte 2: Certificados, Notas y reporte de salud (8-dic-2026)
D6 y D7 de Carlos con la misma barrera (`clinico/barrera.ts`). Migración **083**. Todo apagado mientras `fin13_desde` esté
vacío: entonces el certificado se emite al crear, como siempre.
- **Certificado en borrador (D6, `certificados/emision.ts`):** con fin-13 nace en `borrador`, ligado a la orden de
  certificado del paciente (la pedida o la más vieja sin certificado), **sin número, código corto, QR ni fecha de emisión**.
  Se edita, se traduce o se anula como uno activo. **«Emitir»** pasa la barrera de firmar (lo atendido sin factura no se
  emite, salvo urgente) y, en la misma transacción, le da número, código, QR, emisión y vencimiento. Así la numeración no
  deja huecos. Migración 083: `emitido_por`, CHECK de estados (`borrador`, `activo`, `vencido`, `anulado`) y de borrador
  sin número, índices de borradores y de órdenes de certificado libres.
- **Entregar el certificado:** el borrador no se envía ni se apostilla; lo emitido se envía (correo, WhatsApp, apostilla)
  solo si su orden lo permite y con «Entregar informes y documentos». El PDF del borrador y el retenido salen como vista
  previa (sin firma, sellos ni QR, con el aviso `retenido`); el QR público da 403 `entrega_retenida` hasta que se pague,
  salvo que ya se haya entregado.
- **Pantalla de Certificados (aprobada por Carlos, 8-dic):** pestaña **«Borradores»** con su contador, estado «Borrador» (lista, detalle, PDF), botón **«Emitir»** y «Vista previa» en el
  borrador, sin «Enviar» ni «Verificación» hasta emitirlo; el modal dice «Borrador guardado» y no envía nada.
- **Notas de evolución (D7):** firmar no se bloquea (registrar la atención es obligación legal). El PDF hereda la orden
  de su evaluación o consulta: retenida, sale sin firma ni sello y con el aviso.
- **Reporte de salud:** el emitido «Para la empresa» hereda la entrega de cada evaluación que reúne. Con alguna
  retenida, «Enviar a la empresa» responde 409 con sus códigos y el PDF sale sin firma, sello ni QR. La validación
  pública del reporte (solo totales) no se retiene.
- **Historia clínica (D7):** la consulta se cierra siempre; recetas e indicaciones nunca se retienen (sin cambios).
- **Probado** con datos ficticios (21 casos): borrador, emitir con saldo, sin factura, pagada, orden repetida, sin
  orden, QR público, notas, reporte de salud y la liberación al pagar.

### fin-13e · Urgencias sin factura (8-dic-2026)
D1 y D2 de Carlos (`clinico/sinFactura.ts`). Sin migración (usa la 081). Todo apagado mientras `fin13_desde` esté vacío.
- **Permiso nuevo «Atender sin factura (urgencias)»** (`puede_atender_sin_factura`, Agenda y citas, pide «Cambiar
  estado»). Se le da a quien autoriza urgencias antes de activar fin-13.
- **Agenda:** al completar una cita con servicio clínico sin su factura, la API responde «Factura primero». Con el
  permiso, la pantalla ofrece **«Atender sin factura»** con motivo obligatorio (10 letras o más) y **«Es urgente»**. Cada
  servicio queda con su orden `sin_factura`, «Por facturar», con su estudio PACS o su evaluación, y queda en la bitácora
  (`atender_sin_factura`). Lo urgente se puede firmar ya; lo demás se firma al facturar (D1).
- **Al facturar** (emitir la factura de la cita o de Caja), la línea **adopta** la orden en la misma transacción: no se
  duplica el estudio ni la evaluación (`adoptarOrden`).
- **Ventas › Caja › «Por facturar»:** «Pendientes» (del más viejo al más nuevo) y «Del día» (listado diario para el
  superadmin: lo atendido sin factura ese día, pendiente o ya facturado), con motivo, quién autorizó, urgencia, registro
  clínico y «Facturar en la cita». API `GET /api/ventas/por_facturar?vista=pendientes|hoy`.
- **Probado** con datos ficticios (13 casos): «Factura primero», motivo corto, urgente y no urgente, listado, bitácora,
  adopción al facturar sin duplicar el estudio y el listado del día.

### fin-13f · Crédito aprobado y límite (8-dic-2026)
H8 (`maestros/credito.ts`). Sin migración (usa las columnas de la 081).
- **Permiso nuevo «Aprobar crédito a clientes»** (`puede_aprobar_credito`, Facturación). Hay que dárselo a quien aprueba
  y **cargar las empresas, ARS y convenios con crédito antes de encender fin-13**.
- **Ficha del contacto (clientes):** fila «Crédito aprobado» con su estado, quién y cuándo lo aprobó, la deuda viva y el
  límite, y los botones «Aprobar crédito», «Cambiar límite» y «Quitar». Aprobar usa el «Límite de crédito» del formulario
  (0 = sin límite) y pide un motivo; todo queda en la bitácora con lo de antes y lo de después
  (`aprobar_credito`, `quitar_credito`). Con el crédito aprobado, el límite solo lo cambia quien tiene el permiso.
- **Efecto en la barrera:** `estadoCobro` ya da `credito` (se entrega aunque deba) a un cliente con crédito aprobado
  mientras su deuda viva no pase el límite.
- **Al emitir (H8):** con fin-13 encendido, la factura que haría pasar el límite de un cliente con crédito aprobado no se
  emite (409 `limite_credito`, con la deuda, la factura y el límite). Lo que llega sin conexión del POS no se frena.
- **Probado** con datos ficticios (11 casos): motivo corto, aprobar con límite, quién y cuándo, bitácora, lista, factura
  que pasa el límite, factura dentro, suma que pasa, quitar, sin crédito y aprobar sin límite.


### fin-13g · Cobro a la vista en las listas y la ficha (8-dic-2026)
`clinico/cobroListas.ts` y `web/modulos/ventas/ChipCobro.tsx`. Sin migración. Con fin-13 apagado no se ve nada nuevo.
- **Listas de PACS (por estudio y por paciente), Evaluaciones y Certificados:** junto al estado, la etiqueta **«Cobro»** de
  su orden: Pagado, A crédito, Cubierto ARS, Cortesía, **Debe RD$ …**, **Por facturar** o Anulado. Con factura lleva a
  ella; el título dice si la entrega al paciente está retenida. Va dentro de la celda de estado (sin columna ni CSS nuevo).
- **Ficha del paciente › Facturación › «Servicios facturados sin informe»:** lo que tiene orden (facturado, cubierto o
  por facturar) y todavía no tiene su informe firmado o documento emitido, con su registro, su estado, su cobro y «Abrir».
- Certificados (D6) y Historia y Notas (D7) ya se hicieron en 13d-2.
- **Falta para cerrar fin-13:** pasar `auditor-flujos` y `auditor-finanzas`, y C80–C93 de `tools/cuadre.sql` en 0 con
  datos ficticios de cada escenario.

### fin-13 · Cierre (8-dic-2026)
Pasaron `auditor-flujos` y `auditor-finanzas` (solo lectura) y C80–C96 con datos ficticios. Migración **086**. Arreglado:
- **Puertas manuales (H2, crítico):** con fin-13, el estudio PACS, la evaluación nueva y el certificado sin orden ya no se
  crean a mano (409 «Factura primero»): nacen de su factura o de «Atender sin factura» (`exigirPuertaConOrden`).
- **Re-facturar lo anulado:** la factura nueva vuelve a ligar la orden anterior del mismo estudio de la cita, con su
  informe (`religar`); la cita se bloquea al facturar (no choca con «Atender sin factura»). Índice `ordenes_ce_uq` (086).
- **«Por facturar»** de una cita que deja de estar completada se anula. Cada orden sin factura queda en la bitácora
  (`orden_sin_factura`, I8).
- **Notas de crédito:** la que cierra la factura anula todas sus órdenes (el centavo del redondeo ya no deja una línea
  «casi» acreditada); la nota por cantidad anula una orden por unidad acreditada (D5). Misma tolerancia de un centavo en
  `estadoCobro`. La orden de la ARS sin reclamo vigente da «anulado» (no «sin factura»).
- **Entrega (D10, H16):** el PDF final (PACS, evaluación, certificado, notas) sale como vista previa a quien no tiene
  «Entregar informes y documentos»; enviar el reporte de salud lo pide; el QR público de la evaluación se retiene.
- **Notas (D7):** firmar no se frena por el cobro, pero sí si la orden de su evaluación o consulta se anuló.
- **Crédito:** el límite se controla con el contacto ya resuelto y bloqueado (dos facturas a la vez no lo pasan), en
  pesos (tasa de cambio), sin frenar el POS de contado ni el lote a la ARS; aprobar va en transacción. La adopción de
  «Por facturar» prefiere la orden de la misma cita.
- **Cuadre:** C87, C88, C90 y C93 alineadas con el código; C94–C96 nuevas. Con datos ficticios todo da 0, salvo C87
  (informativa) y C96 por un certificado de la prueba creado antes de poner una fecha de corte retroactiva.
- **Carlos (8-dic):** al reporte de salud para la empresa solo va lo pagado o a crédito aprobado, también lo urgente
  (la cortesía y lo de antes de fin-13 pasan). Mejora anotada: avisar en pantalla si algo de después de confirmar la cita falla.

### fin-14a · Integridad contable en la base (8-dic-2026)
Migración **087** (`contabilidad.asiento_guarda`, `detalle_guarda`, `asiento_cuadra`, `periodo_cerrado`). Activo para
todo (no depende de fin-13); lo copiado del CRM viejo (`legacy_id`) queda fuera para no romper /migracion.
- **Cuadre:** un asiento confirmado cuadra (debe = haber = total, ±0,005) o la transacción no se confirma (trigger
  diferido: las líneas entran después de la cabecera).
- **Inmutable:** lo confirmado no se borra ni se le cambian montos, fecha, número, diario, período, líneas ni
  `deleted_at`. Se puede cancelar si su período está abierto (como hoy) y agregarle notas, referencia o clasificación.
- **Períodos cerrados:** no se confirma ni se cancela un asiento en un período contable o año fiscal cerrado (la reversa
  va con fecha de hoy, como ya hacía `revertirAsiento`).
- **Montos** de asientos en `numeric(18,2)`. Cuadre C97 (debe dar 0).
- **Probado:** 11 casos en SQL con datos ficticios y las pruebas de punta a punta (`npm run e2e`) con la contabilidad
  configurada: la cita con factura, el POS y el cierre de caja crean sus asientos y todos cuadran.
- **Siguen:** 14b (idempotencia), 14c (IDOR con `public_id`), 14d (pruebas del libro mayor y concurrencia) y el cierre.

### fin-14b · Idempotencia: nada se registra dos veces (9-dic-2026)
Migración **094** (`seguridad.idempotencia`), `apps/api/src/lib/idempotencia.ts` y `apps/web/src/lib/api.ts`. Activo para
todo (no depende de fin-13). Sin cambios en pantalla.
- **La web** manda una clave única (`Idempotency-Key`) en cada envío que escribe. El reintento con el token renovado usa
  la misma clave, y un segundo envío idéntico mientras el primero sigue en camino (doble clic) espera al primero.
- **La API**, en todo POST de Ventas y Caja, Compras, Tesorería, Contabilidad, Gasto Express, ARS, Agenda y finanzas de
  Empresas: la primera vez hace la acción y guarda su respuesta; con la misma clave devuelve esa respuesta y no crea otra
  factura, cobro, nota, compra, pago, gasto, movimiento ni asiento. Mientras la primera sigue en curso, la segunda
  recibe 409 («ya se está registrando»); la misma clave con otros datos o para otra acción, 422. Si la acción falla, la
  clave se libera para reintentar. Cada usuario tiene sus claves; se borran a los 7 días. Sin clave (scripts viejos),
  como antes. El POS sin conexión sigue con su `uuid_origen` y la cita nueva con su `uuid_cliente`.
- **Probado:** 6 pruebas unitarias (`apps/api/test/idempotencia.test.ts`) y 9 casos con datos ficticios contra la API
  (emitir dos veces, dos cobros a la vez con la misma clave, reintento, otros datos, fallo, sin clave).
- **Siguen:** 14c (IDOR con `public_id`), 14d (pruebas del libro mayor y concurrencia) y el cierre.

### fin-14c · IDOR: id público y alcance en cada ruta financiera (9-dic-2026)
Migración **095** (`public_id uuid` con índice único en `ventas.documentos`, `ventas.cobros`, `contabilidad.asientos`,
`compras.facturas`, `finanzas.ars_reclamos` y `finanzas.ars_lotes`) y `apps/api/src/lib/idPublico.ts`. Guía
`docs/guias/ids-predecibles-idor.md`, etapas 1 a 3. Sin cambios en pantalla: solo la URL (`/ventas/<uuid>`).
- **Alcance:** en Ecognia (una clínica, sin sedes) el alcance de un documento financiero es el **permiso de su recurso**
  (factura, cobro, reclamo y lote ARS: «Ver facturas»; asiento y compra: «Ver contabilidad») y que **no esté borrado**.
  `idPublico.ts` lo pone en la misma consulta que busca el id; un recurso sin política no se resuelve (denegar por defecto).
- **Rutas:** Ventas (documento, PDF, XML del e-CF; guardar, emitir, convertir, cobrar, anular, anular cobro, nota de
  crédito, enviar, e-CF), Compras (ver, guardar, anular, pagar), Contabilidad (asiento y sus acciones) y Seguros (detalle,
  envío y pago del lote, y los reclamos de sus glosas) resuelven el id con `idInterno` / `resolverIds`. No existe y no
  le toca dan **el mismo 404**; el intento queda en la bitácora (`acceso_denegado`). Un id con texto no se consulta.
  Anular un pago de compra ya no alcanza una compra borrada.
- **Web:** la lista y el detalle traen `publicId`; Ventas abre `/ventas/<uuid>` (un enlace viejo con el número se cambia
  solo por el UUID), y el PDF, el ticket, el XML, el detalle del asiento (`?ver=`), el de la compra y los lotes ARS piden
  por el UUID.
- **Transición (etapa 3 de la guía):** el número todavía se acepta, autenticado y con el mismo filtro, para los enlaces de
  otros módulos (Agenda, Empresas, Pacientes, POS) y los envíos de la web. **Etapa 5 pendiente:** dejar de aceptar el
  número y de devolver el `id` interno.
- **Probado:** 11 pruebas unitarias (`apps/api/test/id-publico.test.ts`, con el inventario de rutas) y el flujo e2e 10
  (`e2e/flujos/10-idor.spec.ts`).
- **Siguen:** 14d (pruebas del libro mayor y concurrencia) y el cierre.

## Parte B · Ventas, POS y Caja M0 a M7 (25-dic-2026)

Hilo «Pasar Ventas, POS y Caja por las 8 fases», rama `claude/project-thread-gdtdf2`. Cubierto por la aprobación
permanente de Carlos (25-dic): los cambios de aspecto se aplican y se informan. Alcance: `modulos/ventas` (lista, Caja,
documento nuevo y emitido, equipos sin conexión, validar y aceptar cotización) y `modulos/pos` (POS y modo sin conexión).

- **M0 · Línea base.** Capturas de antes en `/mnt/project-files/ventas-m0/` (1440 y 390 px, claro y oscuro). Sin
  desbordes; axe: `aria-required-children` (lista y factura), `definition-list` (nueva y factura) y contraste en el POS.
  Perfil modesto: lista 2,9 s al título; Caja 2,8 / 4,8 s; factura 3,3 / 5,1 s; POS 1,5 s. CSS viejo 10 554 líneas.
  `tools/auditoria/sembrar-demo.mjs` siembra turno de caja, 7 ventas, una cotización y 7 servicios del catálogo (ficticios).
- **M1 · Estructura y piezas.** Borradas `ventas.css`, `ecf.css`, `caja/caja.css`, `pos/pos.css` y
  `pos/offline/offline.css` (CSS viejo 10 554 → 10 233). Cero clases viejas en los dos módulos: lo propio va en
  `estilos/tokens-ventas.css` (columnas `vt-*`, `vt-pegado`, `vt-hoja-grande`, `vt-crece`) y `estilos/tokens-pos.css`
  (rejillas `pos-*`, entrada con resorte, cifras que ruedan, deslizar para quitar), más `ventas/clases.ts` y `pos/piezas.tsx`
  (`Paso`, `Saldo`). Piezas: `Pagina`, `CabeceraPagina`, `Lista`/`Tabla`/`Fila` (lista, Caja y detalle de la factura),
  `Tarjeta`, `TarjetasCifra`, `Insignia`, `CajaIcono`, `Vacio`, `Aviso`, `Campo`, `CampoNumero`, `CampoArea`, `Seleccion`,
  `Fecha`, `Alternar`, `PestanasGoo`, `Modal`, `CajaBusqueda`, `Kbd`. Ventas y POS salen del CSS inicial
  (`@source not`); sus páginas cargan `estilos/modulos-propios.css`. eslint `no-unknown-classes` vigila los dos.
- **M2 · Gráficas.** El módulo no tiene; el pulso de dinero de la lista es del kit.
- **M3 · Formularios.** Campos con etiqueta visible (también el PIN sin conexión, que avisa si los dos no coinciden).
- **M4 · Rendimiento.** El editor y la vista del documento se cargan por separado; los modales de la factura, el cierre
  de caja y el modo sin conexión, al abrirlos. Factura 3,3 → 2,6 s al título. La lista y Caja cargan además
  `modulos-propios.css` (≈ 70 KB), igual que los otros módulos de la Parte B.
- **M5 · Textos.** Revisados con los términos del CRM (Cobrar, Anular, Factura, Cotización).
- **M6 · Responsive y accesibilidad.** Sin desborde ni saltos de 280 a 1440 px en claro y oscuro (el detalle de la factura
  pasa a tarjetas; el esqueleto del POS tiene la forma del catálogo, saltos 0,16 → 0,01); axe limpio en todo.
- **M7 · Cierre.** `guardian-espaciado`: 15 hallazgos aplicados (una sola acción llena en las apartadas, relleno igual,
  radios interiores menores, márgenes de 16 px). `probador-botones` (clic en todo; sin errores de consola ni 4xx/5xx,
  doble clic manda un solo envío): arreglados el recibo que se podía cambiar después de emitir (BTN-001), salir del editor
  sin preguntar con cambios sin guardar (BTN-002), el botón «Descartar borrador» que faltaba (BTN-003), las opciones del
  menú ⋯ que no avisaban con el recibo vacío (BTN-004), los billetes sugeridos con total redondo, el foco en «Recibido»
  y el texto de cada pestaña vacía. Quedan como mejora: los indicadores «Facturado» y «Vencido» (pieza `Kpis` de Apps) y
  la pestaña de Equipos en la URL. `npm run auditar-kit`: ventas y pos sin ✗. Capturas de después en
  `/mnt/project-files/ventas-cierre/`.
- **Pendiente conocido:** la vista previa (iframe `srcdoc` con `sandbox`) deja en la consola «Failed to read localStorage»;
  no rompe nada y viene de antes.

## Parte B · Contabilidad, Tesorería, Compras y Gasto Express M0 a M7 (25-dic-2026)

Hilo «Pasar Contabilidad y Compras por las 8 fases», rama `claude/project-thread-uk9yv4`. Sin cambios en la lógica
contable ni en los permisos.

- **M0 · Línea base.** Capturas de antes en `/mnt/project-files/finanzas-m0/` (1440 y 390 px, claro y oscuro).
  `tools/auditoria/sembrar-demo.mjs` siembra 2 bancos, gastos y compras con NCF inventados (ficticios).
- **M1 · Estructura y piezas.** Borradas `tesoreria.css`, `conciliacion.css`, `compras.css`, `gastoexpress.css`,
  `contabilidad.css`, `periodos.css` y `reportes.css` (CSS viejo 9 984 → 9 611). Lo propio va en
  `estilos/tokens-finanzas.css` (rejillas `ts-*`, `gx-*`, `ctb-*`, animaciones de Gasto Express y la hoja imprimible
  `ctb-hoja`), `tesoreria/clases.ts` (compartidas por los cuatro) y `contabilidad/clases.ts`. Piezas: `Pagina`,
  `CabeceraPagina`, `PestanasGoo`, `Lista`/`Tabla`/`Fila`/`Celda`, `Tarjeta`, `TarjetasCifra`, `Insignia`, `CajaIcono`,
  `Vacio`, `Aviso`, `Campo`, `CampoNumero`, `CampoArea`, `Seleccion`, `Fecha`, `Alternar`, `Chip`, `ZonaArchivo`,
  `MiniMedidor`, `ListaBarras`, `Modal`. Los cuatro salen del CSS inicial (`@source not`) y cargan `modulos-propios.css`.
- **M2 · Gráficas.** El mes a mes del Estado de resultados pasa a `BarrasSeries` con 2D · 3D y burbuja (ingresos,
  costos y gastos, y la utilidad como línea).
- **M3 · Formularios.** Campos del kit con etiqueta visible, obligatorios marcados y error en el campo (RNC, NCF, origen
  del pago); las fechas a su ancho.
- **M4 · Rendimiento.** Las pestañas de Contabilidad (menos Resumen), el detalle y el editor de asientos y los modales de
  Períodos se cargan al abrirlos. Gasto Express sin saltos al cargar (0,32 → 0).
- **M5 · Textos.** «CSV» pasa a «Exportar CSV»; sin menciones del sistema anterior en los comentarios tocados.
- **M6 · Responsive y oscuro.** Sin desborde, errores de consola ni saltos en 1440 y 390 px, claro y oscuro.
- **M7 · Cierre.** `guardian-espaciado`: relleno igual en los 4 lados, radios interiores menores, una sola acción
  principal en el plan vacío y 8 px entre rótulo y dato. `probador-botones`: arreglado el cambio de reporte que tumbaba la
  pantalla (BTN-001) y piden confirmación «Contabilizar» y «Desactivar cuenta»; doble clic manda un solo envío; CSV y TXT
  del 606 bajan bien. De paso: GET `mayor` y `catalogo` de `/api/contabilidad` estaban dentro de un comentario (404 en el
  Mayor, los Catálogos y los diarios del asiento manual), con prueba en `apps/api/test/contabilidad-get-acciones.test.ts`.
  `npm run auditar-kit`: los cuatro al 100 %. Capturas de después en `/mnt/project-files/finanzas-cierre/`.
- **Queda para el kit:** `Chip` y el nombre de `CeldaPrincipal` miden menos de 44 px en táctil, y `PestanasGoo` arranca
  5 px a la derecha del título. Mejora: las tarjetas «Disponible hoy» y «Entradas del mes» de Tesorería llevan a la misma
  pestaña.

## Parte B · Interfaz M0–M7 (26-dic-2026)
Módulo 13 de `docs/plan-ui-por-modulo.md` (los chicos), junto con Usuarios, Perfil, Contactos, Seguros, Reportes, Ayuda,
Certificación y la copia de pacientes.
- **M1:** sin hoja CSS propia ni clases `ck-*`; piezas del kit (Pagina, CabeceraPagina, Tabla, TarjetaCifra, Campo,
  Seleccion, Fecha, Insignia, Aviso, Chip, Vacio, Paginacion). Tokens en `estilos/tokens-finanzas.css`.
- **M2:** barras y mapas de calor con `GraficaBarras`/`MapaCalor` (2D·3D); rankings con `ListaBarras`.
- **M4:** usuarios sin salto (CLS 0,164 → 0,011); Mi perfil carga Seguridad y Actividad aparte; Certificación precarga.
- **M7:** guardian-espaciado aplicado (una acción principal, relleno igual, radios internos menores); pruebas
  `packages/shared/test/contactos-seguros.test.ts`, `seguros-redondeo.test.ts`, `apps/web/test/m13-reportes-perfil.test.ts`
  y `e2e/flujos/61-modulo13-pantallas.spec.ts`.
