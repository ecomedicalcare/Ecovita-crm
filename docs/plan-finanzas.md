# Plan de Finanzas (pedido de Carlos, 24-nov-2026)

> «Con respecto a finanzas puedes hacerlo, pero tendrás que empezar con el plan de finanzas y crear los módulos
> relacionados para que las configuraciones sean las correctas.»

Este plan baja a rondas concretas lo que `docs/plan-modulos-nuevos.md` (§2–§5, §8, §10–§12) dice del bloque financiero.
**Regla del área:** Configuraciones › Finanzas no se inventa; cada sección nace con el módulo que la usa, con los
ajustes que ese módulo de verdad lee. Por eso aquí cada ronda dice qué módulo construye **y** qué ajustes deja en
Configuraciones. Mismas reglas de siempre: kit (solo cambia el acento), ≤ 300 líneas por archivo, PostgreSQL con
migración nueva, permisos `puede_*`, bitácora en exportaciones y cambios, sin JS en línea, paridad con el CRM donde
exista y corrigiendo sus errores.

## 0 · Por dónde empezar (para la cuenta que sigue Finanzas; 7-dic-2026)

Carlos sigue Finanzas desde otra cuenta de Claude Code. Para empezar:
1. Haz el arranque de `docs/traspaso.md` §4: repos, skills, agentes y la entrada en «En curso».
2. Lee este plan y la ficha `docs/modulos/finanzas.md`, que tiene lo hecho ronda por ronda.
3. Lee `docs/plan-seguros-ars.md` y `docs/plan-auditoria-flujos.md`. Las invariantes de dinero van primero: una venta es
   una factura, un cobro es una entrada y un hecho contable es un asiento.
4. Trabaja cada ronda en su rama `modulo/finanzas-<ronda>`, con un PR a `main` con fusión automática. Antes de cada
   commit corre `npm run verificar`. Las migraciones van en `sql/pg/` y la última es la **080** (fin-13 toma la 081).
5. `docs/finanzas-traspaso-claude-code.md` es referencia de principios, no el plan (ver su nota inicial).

**Estado al 7-dic-2026**

| Ronda | Estado |
|---|---|
| fin-1 Perfil tributario · fin-2 NCF / e-NCF · fin-3 Contactos y Productos | ✅ |
| fin-4 Ventas: 4a factura y cobros, 4b PDF / QR / envío, 4c1 Caja, 4c2 Cobrar cita | ✅ |
| fin-5 e-CF: 5a, 5b y 5c1 «Emitir a la DGII» | ✅ El envío real desde el servidor está en `docs/pendientes-produccion.md` |
| fin-6a Certificación e-CF | ✅ La certificación real con la DGII está pendiente |
| fin-7 Tesorería y Compras: 7a, 7b1, 7b2, 7c1, 7c2, 7d1 y 7d2 | ✅ Falta la tasa automática del Banco Central |
| fin-8 Contabilidad: 8a, 8b1, 8b2 y 8c | ✅ |
| fin-9 Seguros (ARS): 9a a 9e | ✅ Ver `docs/plan-seguros-ars.md` |
| POS (pos-1 a pos-5), flu-1, flu-2 y ag-4 (la factura de un estudio crea su cita) | ✅ Falta la pantalla de ag-4 |
| **fin-10** Calendario fiscal y 606 a 609 en TXT, borradores de IT-1 e IR-17 | ⏳ El 607/608 incluye las notas de crédito y los ANECF |
| **fin-11** Tablero Finanzas y Reportes | ⏳ |
<<<<<<< HEAD
| **fin-13** Factura primero: servicios clínicos ligados a la factura | ⏳ 13a, 13b y 13c fusionadas; 13d-1 (barrera en PACS y Evaluaciones) fusionada (7-dic, migraciones **081** y **082**, apagadas); 13d-2 (Certificados en borrador con «Emitir», Notas y reporte de salud; migración **083**) fusionada con el PR #314 (8-dic); 13e (urgencias sin factura) fusionada con el PR #316; 13f (crédito aprobado y límite) y 13g (cobro a la vista) fusionadas (8-dic); cierre con los auditores y C80–C96 hecho (8-dic, migración **086**); para encender: permisos, créditos aprobados y `asesor-legal` (`docs/auditoria/flujo-6-clinico.md` §9.3) |
=======
| **fin-13** Factura primero: servicios clínicos ligados a la factura | ⏳ 13a, 13b y 13c fusionadas; 13d-1 (barrera en PACS y Evaluaciones) fusionada (7-dic, migraciones **081** y **082**, apagadas); 13d-2 (Certificados en borrador con «Emitir», Notas y reporte de salud; migración **083**) fusionada con el PR #314 (8-dic); siguen 13e … 13g (`docs/auditoria/flujo-6-clinico.md` §9.3) |
>>>>>>> origin/main
| **fin-14** Integridad contable | ⏳ 14a (cuadre, inmutable, períodos cerrados y `numeric(18,2)` en la base; migración **087**) en PR; siguen 14b idempotencia, 14c IDOR, 14d pruebas |
| **fin-15** Cotización / Proforma y anticipo de reserva | ⏳ Aprobada (7-dic); después de fin-13 |
| fin-12 Nómina | Solo cuando Carlos lo pida (`docs/plan-nomina.md`) |

**Orden (Carlos, 7-dic-2026):**
1. fin-13, con su auditoría flu-6 y la consulta a `asesor-legal` antes de programar.
2. fin-14 · Integridad contable: los reportes de la DGII salen de estos datos.
   fin-15 · Cotización / Proforma y anticipo de reserva (puede ir antes o después de fin-14; no tocan lo mismo).
3. fin-10 (depende de las preguntas 2 y 3 del traspaso financiero).
4. fin-11 (Carlos decide si es pestaña del Dashboard o pantalla propia `/finanzas`; ver `planes.md`).
5. Las pantallas que faltan de flu-4 (médico por línea, «Paciente atendido», «Requiere cita» en Ítems) y su H14.
6. Auditoría de diseño de las pantallas de Finanzas (nunca se auditaron; informe del 6-dic, decisión 12).

Antes de cerrar cada ronda corre `auditor-finanzas` y `auditor-flujos`.

## 1 · Lo que hay hoy

| En el CRM PHP | Qué hace | Qué pasa con él |
|---|---|---|
| **Facturación** (`facturacion`) | Facturas con NCF de papel, ítems, pagos, caja (abrir/cerrar), secuencias NCF, 606 | **No se migra** (Carlos, 24-nov-2026: obsoleto, mal configurado y mal diseñado). Ventas se diseña desde cero; ni su pantalla ni su flujo se copian. Carlos (24-nov): **se empieza de cero**, sin traer sus facturas. |
| **Panel financiero** (`finanzas`) | Tablero leído de citas, gastos y bancos | Se rehace como tablero **Finanzas** sobre facturas, cobros y compras (al final). |
| **Contabilidad** (`contabilidad`) | Plan de cuentas, asientos, periodos, bancos, caja chica, gastos, reportes contables, ITBIS, CxP | Se **migra y amplía**; sus asientos quedan como históricos. |
| **Gasto Express** (`gasto_express`) | Registrar un gasto con foto y que la IA lo clasifique (reglas aprendidas) | Pasa a **Caja chica / Gastos** de Tesorería. |
| **Reportes** (`reportes`) | Ingresos por método, por médico, por estudio; gastos | Se rehacen sobre facturas y cobros (al final). |
| Configuraciones › **Contabilidad** | Diarios y cuentas de los asientos automáticos, gastos pagados, Gasto Express con IA | Sección de Configuraciones › Finanzas desde la ronda fin-8. |

Ya en PostgreSQL (copiadas del CRM): `finanzas.items` (+ categorías y unidades), `finanzas.ncf_tipos`,
`finanzas.ncf_secuencias`, `finanzas.facturas` (+ ítems y pagos), `finanzas.caja_sesiones`,
`finanzas.facturacion_pendiente`, `finanzas.contactos` (proveedores, inventario-3) y todo `contabilidad.*`.
Ya migrados y que se enlazan: **Ítems** (lo que se vende), **Inventario médico** (órdenes de compra y recepción),
**Agenda** (citas con estudios), **Empresas** (clientes corporativos), **Pacientes**.

## 2 · Menú del bloque

| Sección | Módulos | Ronda |
|---|---|---|
| **Fiscal** | Perfil tributario · Impuestos · Comprobantes (NCF / e-NCF) · Anular NCF · Facturación electrónica · Certificación e-CF · Facturas recibidas · Calendario fiscal · Reportes DGII | fin-1, fin-2, fin-5, fin-6, fin-10 |
| **Ventas** | Cotizaciones · Facturas · Notas de crédito / débito · Recurrentes · Apartados · **Caja** | fin-4, fin-5 |
| **Seguros (ARS)** | ARS y planes · Tarifario · Autorizaciones · Lotes a la ARS · Glosas | fin-9 |
| **Tesorería** | Cuentas bancarias · Cobros y pagos · Transferencias · Conciliación · Tasas de cambio · CxC · CxP · Estado de cuenta · **Caja chica y gastos** | fin-7 |
| **Compras** | Solicitudes · Órdenes (ya existen en Inventario) · Facturas de proveedor · Notas · Retenciones | fin-7 |
| **Contabilidad** | Plan de cuentas · Asientos · Periodos · Reportes contables | fin-8 |
| **Maestros** | Contactos (clientes y proveedores) · Productos (Ítems) | fin-3 |
| **Finanzas** (tablero) y **Reportes** | Tablero financiero · Reportes comerciales, contables, fiscales y clínicos | fin-11 |
| **Nómina** | Empleados · Asistencia · Cálculo · Pagos | fin-12 (al final, aparte) |

## 3 · Configuraciones › Finanzas: qué sección nace en cada ronda

| Sección de Configuraciones | Ajustes (claves en `sistema.configuracion` o tablas propias) | Ronda |
|---|---|---|
| **Perfil tributario** | Tipo de contribuyente (jurídica, física, RST ingresos / compras), RNC y razón social (vienen de Mi empresa), mes de cierre fiscal, ¿empleados? (IR-3/TSS, IR-13), ¿agente de retención? (IR-17), ¿anticipos ISR?, régimen de ITBIS | fin-1 |
| **Impuestos** | ITBIS 18 %, 16 %, exento; ISC; propina legal 10 %; retenciones (ITBIS 30 % / 100 %, ISR 2 % / 10 % / 27 %); impuesto por defecto de ventas y de compras | fin-1 |
| **Comprobantes** | Secuencias por tipo (B01, B02, B14, B15, B16 y E31–E47): rango, vencimiento, alerta de agotamiento; tipo por defecto según cliente (consumidor final / crédito fiscal / gubernamental); numeración interna de cotizaciones, recibos y notas | fin-2 |
| **Facturación** | Moneda base y monedas aceptadas; validez de cotizaciones (7/15/30 días); términos de pago; métodos de pago; texto del pie y plantilla del PDF; mostrar foto del producto; envío por correo / WhatsApp (usa el Communication Hub); recordatorios de cobro (7, 30, 90 días) | fin-4 |
| **Caja** | Apertura obligatoria para cobrar, fondo inicial sugerido, métodos que cuadran, diferencia tolerada en el arqueo, quién puede reabrir | fin-4 |
| **Facturación electrónica** | Datos del emisor (actividad, provincia y municipio con códigos DGII), certificado `.p12` (cifrado en el servidor, con vencimiento y aviso), entorno (pruebas / certificación / producción), URLs de recepción, resumen de consumo (RFCE < 250 000) | fin-5 |
| **Seguros (ARS)** | Día de corte del lote mensual, plazo de cobro por ARS, autorización obligatoria por tipo de estudio, cobro de la diferencia al paciente | fin-9 |
| **Tesorería** | Cuenta de cobro por método (efectivo → caja, tarjeta → banco), tasas de cambio (manual o automática), caja chica: monto del fondo, tope por gasto, comprobante obligatorio, Gasto Express con IA | fin-7 |
| **Contabilidad** | Plan de cuentas base (catálogo dominicano), diarios y cuentas de cada asiento automático (ventas, cobros, compras, pagos, caja chica, inventario, nómina), centros de costo, cierre de periodos (quién cierra / reabre) | fin-8 |

Así, la tarjeta «Finanzas» de Configuraciones (hoy «en espera») se va llenando sección por sección.

## 4 · Rondas

### fin-1 · Perfil tributario e Impuestos — hecha (24-nov-2026)
- Módulos **Fiscal › Perfil tributario** y **Fiscal › Impuestos** (tabla `finanzas.impuestos` con tasa, tipo, cuenta
  contable más adelante, activo; retenciones aparte).
- Configuraciones › Finanzas deja de estar «en espera»: entran las secciones **Perfil tributario** e **Impuestos**.
- El perfil decide qué obligaciones verá el calendario fiscal (fin-10) y qué campos piden ventas y compras.

### fin-2 · Comprobantes (NCF / e-NCF) — hecha (24-nov-2026)
- Tipos y secuencias (migra `ncf_tipos` / `ncf_secuencias` del CRM y añade los E31–E47), alertas de agotamiento y
  vencimiento (en la campanita, como los proveedores sin cuota), **Anular NCF** (registro para el 608).
- Toma del número **en una transacción** (el CRM podía repetir un NCF con dos cajeros a la vez: se corrige).

### fin-3 · Maestros — hecha (24-nov-2026)
- **Contactos** únicos (clientes y proveedores; un paciente o una empresa pueden ser cliente sin duplicarlos): RNC o
  cédula validados, tipo de comprobante por defecto, términos de pago, límite de crédito.
- **Productos** = Ítems (ya migrado) con su impuesto, cuenta de ingreso y precio por ARS más adelante.

### fin-4 · Ventas I: facturas, cobros y Caja
- Cotización → factura (con NCF de papel o interno mientras no haya e-CF), recibo, cobro parcial o total, nota de
  crédito. PDF igual al tamaño de papel configurado, envío por correo / WhatsApp con los proveedores del Hub.
- **Caja**: abrir, cobrar, arqueo y cierre (reemplaza la del CRM). **Agenda › Cobrar cita** crea la factura y el cobro.
- Migración de las facturas del CRM como históricas (solo lectura). Secciones **Facturación** y **Caja** en Configuraciones.
- Se adaptan Pacientes (saldo, facturas y cobros en la ficha) y Agenda (estado de cobro de la cita).

### fin-5 · Ventas II: e-CF
- Emisor y certificado (sección **Facturación electrónica**), firma XML y envío a la DGII con cola y reintentos
  (`fiscal/ecf/`), TrackId y estado, representación impresa con QR y código de seguridad, RFCE para consumo.
- Notas de crédito y débito electrónicas, **Recurrentes** (cron que deja borradores) y **Apartados**.

### fin-6 · Certificación e-CF y recepción
- Asistente de 12 pasos con su avance; **Facturas recibidas** (ACECF / ARECF) con los endpoints públicos que pide la
  DGII; anulación de rangos (ANECF).

### fin-7 · Tesorería y Compras
- Cuentas bancarias, cobros y pagos aplicados a facturas, transferencias, conciliación (importar extracto), tasas de
  cambio, **CxC y CxP**, estado de cuenta por contacto. **Caja chica y gastos** (absorbe Gasto Express, con su IA).
- **Compras:** solicitud → orden (las de Inventario) → factura de proveedor → nota, retenciones; alimenta el 606.
- Secciones **Tesorería** en Configuraciones.

### fin-8 · Contabilidad
- Plan de cuentas dominicano, asientos automáticos desde Ventas, Compras, Tesorería, Caja chica e Inventario (costo
  promedio) y manuales, periodos con cierre y reapertura, reportes contables (mayor, balanza, balance, resultados,
  flujo). Los `contab_*` del CRM quedan como históricos. Sección **Contabilidad** en Configuraciones (la del CRM).

### fin-9 · Seguros (ARS)
- ARS, planes y contratos; **tarifario por ARS** sobre los ítems; autorización y número de afiliado en la cita; la
  factura del paciente cobra solo la diferencia; **lote mensual a la ARS** (e-CF), glosas y su seguimiento; CxC por ARS
  y conciliación de pagos. Sección **Seguros (ARS)** en Configuraciones.

### fin-10 · Calendario fiscal y Reportes DGII
- Obligaciones según el perfil (606, 607, 608, 609, IT-1, IR-17, IR-3, anticipo, IR-2/IR-1, TSS) con alertas; 606–609
  en TXT de la DGII y borradores de IT-1 e IR-17 a partir de los movimientos.

### fin-11 · Tablero Finanzas y Reportes
- Facturado, cobrado, CxC, CxP, flujo por cuenta y caja, margen por estudio y por médico, gastos por categoría y
  comparación con el periodo anterior; Reportes reestructurados (comerciales, contables, fiscales, inventario, clínicos).

### fin-14 · Integridad contable (Carlos, 7-dic-2026)
Lo que pide el traspaso financiero (§4, §18) y aún no tiene Ecognia, después de fin-13 y antes de fin-10:
- **Base de datos:** trigger de cuadre (debe = haber) al contabilizar; bloqueo de UPDATE y DELETE sobre asientos
  contabilizados (se corrige con reverso); rechazo de asientos en un periodo cerrado; montos de asientos en
  `numeric(18,2)`.
- **Idempotencia:** `idempotency_key` única en todo lo que asienta (hoy solo el POS y el borrador de Ventas).
- **IDOR:** `public_id` (uuid) en facturas, cobros, asientos, facturas de proveedor y reclamaciones ARS, y filtro por
  alcance en cada ruta financiera (`docs/guias/ids-predecibles-idor.md`).
- **Pruebas:** propiedad del libro mayor (siempre cuadra, el reverso deja cero, balanza en cero), concurrencia de NCF y
  de número de asiento (20 en paralelo, sin repetidos ni huecos) y redondeo del ITBIS por línea contra el total.
- Cierre con `auditor-finanzas`, `auditor-flujos` y `auditor-datos`.

### fin-15 · Cotización / Proforma y anticipo de reserva (Carlos, 7-dic-2026, aprobada)
**Pedido:** reservar el cupo de un estudio muy especializado con un porcentaje (20, 30, 40, 50 % o el que se diga).

**Base (investigada el 7-dic):** la proforma no es comprobante fiscal (no lleva NCF). La DGII no tiene norma propia
para anticipos; en su foro dice que el NCF nace al prestar el servicio (Reglamento 254-06). El CNSS y la SISALRIL
prohíben pedir depósito o anticipo a los afiliados del SFS. **Solo para pacientes privados** (Carlos): con ARS no hay
anticipo; si un asegurado decide hacerse el estudio como privado, sin usar el seguro, cuenta como privado.

1. **Cotización / Proforma:** la cotización actual de Ventas pasa a llamarse así, con validez en días y el botón
   «Reservar con anticipo». Sin NCF.
2. **Porcentaje por estudio:** en Ítems, «Requiere anticipo» con su % por defecto; al agendar se cambia a cualquier % o
   monto (bajarlo pide permiso).
3. **Cita «Reservada con anticipo»:** el cupo queda apartado; si el anticipo no se paga antes de la fecha límite, el
   cupo se libera solo, con aviso.
4. **Recibo de anticipo** (`ANT-`) sin NCF: asiento Caja o Banco contra **210501 Anticipos de pacientes**; cuenta en el
   turno de caja; se imprime y se envía como un recibo.
5. **Factura final** por el total con el anticipo aplicado como forma de pago; solo se cobra el saldo. Opción en
   Configuraciones › Facturación: «Emitir NCF por el anticipo si el cliente lo pide» (según el contador).
6. **Política de cancelación (aprobada por Carlos):**

   | Caso | Anticipo |
   |---|---|
   | Cancela con 48 h o más | Devolución completa o saldo para reprogramar, a elección del paciente |
   | Cancela con menos de 48 h | Sin devolución en dinero; saldo a favor para reprogramar una vez en 60 días |
   | No se presenta sin avisar | Se retiene y se factura como ingreso con su NCF |
   | El saldo para reprogramar vence | Se retiene igual |
   | La clínica cancela | Siempre devolución completa o reprogramación |

   Las horas, los días, las reprogramaciones y el % retenido (100 % por defecto) se ajustan en Configuraciones ›
   Facturación. La política sale en la proforma y en el recibo, y el paciente la acepta al pagar, con registro
   (Ley 358-05).
7. Más adelante, con el Communication Hub: enlace de pago para la reserva web.

Antes de construirla, `asesor-legal` confirma con la Ley 358-05 la retención por no presentarse y el texto de la política.

### fin-12 · Nómina (aparte, cuando Carlos lo pida)
- Plan detallado por fases: `docs/plan-nomina.md` (Nómina, Ponche y Honorarios médicos).
- Empleados, AFP/SFS/ISR, vacaciones, asistencia y relojes, cálculo, volantes, archivo del banco; alimenta IR-3, IR-13 y TSS.

### fin-13 · Factura primero: los servicios clínicos nacen de la factura (Carlos, 7-dic-2026)
**Pedido:** a ningún paciente se le hace un informe sin haber facturado antes su servicio. Al facturar, el servicio
aparece en la tabla de su módulo como «Solicitado».

**Qué hacen otros sistemas (investigado el 7-dic-2026):**
- Los RIS de imágenes siguen la misma cadena: orden → registro → estudio → informe → cobro. Un número de acceso une el
  estudio con la orden y la visita del paciente.
- En consulta externa, OpenMRS y Bahmni crean un cargo pendiente al pedir un estudio. En los centros que cobran
  antes, una «barrera de pago» frena la toma de muestra o el informe hasta que la caja marca el cargo como pagado o
  exonerado. Ejemplos: el gate de imágenes de UVL-EMR y el de patología de OpenELIS en Etiopía.
- En la República Dominicana, para los asegurados la autorización de la ARS va antes del estudio.

**Lo que ya existe (ag-4, 27-nov-2026):**
- Al emitir una factura con paciente y una línea de estudio, se crea la cita completada, que alimenta PACS y Evaluación
  (`ventas/emitir.ts` → `realizarCita`).
- Anular la factura o hacer una nota de crédito total cancela lo que no se hizo.

**Lo que falta, y es fin-13:**
- Que **completar una cita sin factura** ya no cree el estudio (`agenda/realizar.ts`, `agenda/escribir.ts` y
  `agenda/pacs.ts`).
- Que la orden guarde su `factura_id` y su `factura_linea_id`.
- La barrera de pago al firmar y entregar.
- Las urgencias.
- Extenderlo a Certificados, Historia clínica y Notas.
- La columna de cobro en las tablas.

**Cómo queda en Ecognia (propuesta):**
1. Cada ítem facturable dice qué servicio clínico genera:
   - imagen (PACS, por la modalidad de su subcategoría, como hoy);
   - evaluación médica (con su certificado médico);
   - consulta (historia clínica y nota de evolución);
   - certificado;
   - laboratorio;
   - ninguno.
2. Al **emitir la factura**, o cuando la ARS autoriza, cada línea crea su orden en el módulo como «Solicitado». La
   orden guarda `factura_id` y `factura_linea_id`. Una línea crea una sola orden y nunca dos, la misma invariante de
   `docs/plan-auditoria-flujos.md`. Esto reemplaza crear el estudio de PACS al completar la cita (`agenda/pacs.ts`).
   La cita sigue siendo el camino normal: Agenda › Cobrar cita factura, y la factura crea las órdenes.
3. **Barrera de pago:** se puede preparar el borrador del informe, pero no se puede firmar, entregar, imprimir el final
   ni enviar por correo si la factura no está cobrada o cubierta. Cuenta como cubierta si:
   - tiene la autorización de la ARS y el paciente pagó la diferencia;
   - va a crédito a una empresa;
   - es una cortesía con factura en 0 y su motivo.

   La API lo revisa en cada acción, no solo la pantalla.
4. **Urgencias:** quien tenga el permiso nuevo `puede_atender_sin_factura` puede crear la orden sin factura. Debe
   escribir el motivo y queda en la bitácora. La orden lleva la marca «Por facturar» y sale en la Caja hasta que se
   cobre. La firma queda bloqueada hasta entonces.
5. **Anular la factura:**
   - si la orden no tiene informe, la orden pasa a «Anulada»;
   - si ya tiene informe firmado, la anulación pide nota de crédito y avisa al médico. El informe no se borra.
6. En cada tabla clínica, cada fila muestra el estado del cobro (Pagado, Cubierto por la ARS, Por facturar) con un
   enlace a su factura. La ficha del paciente muestra los servicios facturados que todavía no tienen informe.

**Depende de** fin-4 (facturas y cobros) y fin-9 (autorización de la ARS). Antes de construirlo se audita el flujo
con `auditor-flujos`.

**Decisiones de Carlos:**
- **D2–D5 de `docs/auditoria/flujo-6-clinico.md` §9.4 (Carlos, 7-dic-2026, aprobadas):**
  - D2: en citas con servicio clínico se quitan «Completar sin cobrar» y «Cobrar sin factura»; sin factura solo queda la
    urgencia con permiso (13e);
  - D3: la cortesía es una orden interna sin NCF, con permiso y motivo (13e);
  - D4: con la ARS al 100 %, la orden nace al completar la cita con su reclamo vigente;
  - D5: una orden por unidad (cantidad 2 = dos órdenes, cada una con su estudio o su evaluación).
- **D1 y D10 (Carlos, 7-dic-2026, aprobadas):**
  - D1: quien debe tiene el informe firmado y enviado al médico tratante; se le retiene solo la entrega hasta que pague.
    Una urgencia sin factura no se firma, salvo urgente o crítico. Lo urgente o crítico nunca se retiene;
  - D10: permiso nuevo «Entregar informes y documentos», separado de «ver».
- **D6–D9 (Carlos, 7-dic-2026, aprobadas):**
  - D6: el certificado se crea en borrador y la barrera va al botón «Emitir»;
  - D7: la consulta se cierra siempre (obligación legal) y recetas e indicaciones nunca se retienen; la barrera va solo a
    lo que se entrega como informe (notas con PDF, reporte de salud);
  - D8: lo anterior a `fin13_desde` queda como `legado`, sin bloqueo y sin rellenar órdenes;
  - D9: el laboratorio queda reservado: su orden queda «solicitada» hasta que exista el módulo.
- **Bloquear solo al firmar y entregar (Carlos, 7-dic-2026).** Sin factura no hay orden, pero con la orden creada el
  técnico y el médico adelantan el borrador hasta que se complete el pago.

- **Facturas a crédito (Carlos, 7-dic-2026, aprobado):**
  - crédito solo a cuentas aprobadas (empresa, ARS o convenio) con límite y autorización; su factura a crédito cuenta
    como cubierta para firmar y entregar, y se cobra por cuentas por cobrar;
  - paciente particular sin crédito abierto: si debe, el informe se firma y va al médico tratante, y solo se retiene la
    entrega al paciente (en mano o por correo) hasta el pago, con aviso en Caja;
  - un resultado urgente o crítico nunca se retiene, ni se niega la historia clínica por deuda; se cobra con estado de
    cuenta, recordatorios y plan de pagos;
  - antes de construirlo, `asesor-legal` confirma la base en RD (Ley 42-01 y derechos del paciente).
- **Urgencias sin factura (Carlos, 7-dic-2026):** el permiso nuevo `puede_atender_sin_factura` lo tiene solo el
  superadmin, y él lo otorga por usuario en Seguridad (por ejemplo, a los médicos de guardia). Resguardos:
  - motivo obligatorio y registro en la bitácora con quién, cuándo y para qué paciente;
  - la orden sale «Por facturar» en Caja y en un listado diario para el superadmin hasta que se cobre;
  - no se recomienda darlo a Caja ni a Recepción: quien salta la factura no debe ser quien cobra.

## 5 · Permisos
Se conservan los del CRM (`puede_ver_facturas`, `puede_crear_facturas`, `puede_anular_facturas`, `puede_caja`,
`puede_ver_caja`, `puede_gestionar_ncf`, `puede_ver_contabilidad`, `puede_crear_contabilidad`, `puede_editar_contabilidad`,
`puede_cerrar_periodos`, `puede_reabrir_periodos`, `puede_revertir`, `puede_ver_finanzas`, `puede_usar_gasto_express`…)
y se agregan, por módulo, los que falten (`puede_ver_fiscal`, `puede_configurar_fiscal`, `puede_emitir_ecf`,
`puede_ver_tesoreria`, `puede_ver_compras`, `puede_ver_ars`…), con su lugar en el editor de permisos de Usuarios.

## 6 · Decisiones para Carlos (con la propuesta por defecto)
1. **Facturas del CRM:** no se traen; Ventas empieza de cero (Carlos, 24-nov-2026). El PDF de la factura sigue el estilo de la receta y la orden médica, adaptado y más moderno.
2. **Corte:** mientras convivan, el CRM sigue facturando; Ecognia factura en «pruebas» hasta que Carlos dé el corte. *(propuesta)*
3. **e-CF:** emisión **directa con la DGII** (firma en el servidor), sin intermediario (PSFE). *(propuesta; cambia fin-5 si se prefiere un PSFE)*
4. **Orden:** fin-1 → fin-12 como está arriba (fiscal primero porque todo lo demás lo necesita). *(propuesta)*

Avance de cada ronda en su ficha `docs/modulos/<clave>.md` y en `docs/modulos/README.md`.
