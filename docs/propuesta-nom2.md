# Propuesta nom-2 · Conceptos, novedades, préstamos y avances

Estado: **propuesta para Carlos (13-dic-2026)**. Nada de esto se construye hasta que Carlos lo apruebe. Plan:
[`plan-nomina.md`](plan-nomina.md) §6–§8; ficha: [`modulos/nomina.md`](modulos/nomina.md).

## 1. Qué entra en nom-2
- **Conceptos:** la lista de todo lo que puede sumar o restar en un volante, con sus banderas (cotiza TSS, grava ISR,
  entra en la regalía) y su cuenta contable.
- **Novedades:** lo que cambia en una quincena para una persona (una comisión, un bono, horas extra aprobadas, un
  descuento autorizado). Se cargan antes del cálculo (nom-3), que las lee.
- **Préstamos y avances:** el dinero que la clínica adelanta y se descuenta por cuotas.
- No entra todavía: el cálculo (nom-3), el volante y el pago (nom-4), la TSS y la DGII (nom-5).

## 2. Lo que dice la ley (leído el 13-dic-2026)
| Tema | Regla | Fuente |
|---|---|---|
| Salario cotizable (TSS) | Salario ordinario + comisiones + vacaciones. Horas extra, bonos, bonificación y dietas van como «Otras remuneraciones» y **no cotizan** | ✓ TSS, Res. CNSS 72-03 y preguntas frecuentes del SUIR |
| ISR del asalariado | Grava salario, comisiones, horas extra, bonificación, vacaciones y la regalía que pase de 1/12 del salario anual | ✓ DGII, Guía 11 de retenciones |
| Regalía (salario de Navidad) | 1/12 del salario ordinario del año; **no se le puede descontar nada** (ni préstamos ni avances) y no paga ISR | ✓ Código de Trabajo arts. 219 y 222 |
| Descuentos al salario | **Solo cinco:** 1) los que manda la ley (TSS, ISR, embargos); 2) cuota sindical con autorización escrita; 3) anticipos del empleador; 4) crédito de un banco con garantía del empleador, **máximo 1/6 del salario mensual**; 5) aporte a un plan de pensión privado | ✓ Código de Trabajo art. 201 |
| Embargo | El salario es inembargable salvo **1/3** por pensión alimentaria (más, si es por hijos menores según su ley) | ✓ Código de Trabajo art. 200 |
| Horas extra | +35 % hasta 68 h por semana; +100 % pasadas 68 | ✓ Código de Trabajo art. 203 |

## 3. Diseño

### 3.1 Conceptos (en la pestaña Parámetros)
Cada concepto tiene nombre, tipo (ingreso o descuento), forma (monto fijo, cantidad × tarifa o porcentaje del salario),
las tres banderas, la cuenta contable y si es **del sistema** (lo calcula Ecognia y no se edita) o **propio**.

Catálogo inicial (Carlos puede agregar más; las banderas de los del sistema siguen la ley y no se cambian):

| Concepto | Tipo | Cotiza TSS | Grava ISR | Entra en regalía | Origen |
|---|---|---|---|---|---|
| Salario | Ingreso | Sí | Sí | Sí | Sistema |
| Comisión | Ingreso | Sí | Sí | No ◐ | Propio |
| Vacaciones pagadas | Ingreso | Sí | Sí | No | Sistema (nom-6) |
| Horas extra (35 % / 100 %) | Ingreso | No | Sí | No | Sistema (pon-4) |
| Bono o incentivo | Ingreso | No | Sí | No | Propio |
| Beneficio en efectivo (transporte, alimentación, combustible) | Ingreso | No | Sí | No | Propio |
| Reembolso de gastos (con factura) | Ingreso | No | No | No | Propio |
| AFP, SFS y dependientes del SFS | Descuento | — | Rebaja la base | — | Sistema |
| ISR | Descuento | — | — | — | Sistema |
| Avance (anticipo) | Descuento | — | — | — | Sistema (art. 201-3) |
| Cuota de préstamo de la clínica | Descuento | — | — | — | Sistema (art. 201-3, anticipo) |
| Crédito bancario con garantía | Descuento | — | — | — | Propio, tope 1/6 (art. 201-4) |
| Cuota sindical | Descuento | — | — | — | Propio, pide la autorización firmada (art. 201-2) |
| Plan de pensión privado | Descuento | — | — | — | Propio (art. 201-5) |
| Embargo por pensión alimentaria | Descuento | — | — | — | Propio, tope 1/3 salvo orden por menores (art. 200) |

◐ La comisión en la regalía: el art. 219 dice «salario ordinario»; hay fallos que incluyen las comisiones fijas. Por
defecto **no** entra y Carlos lo confirma con su contador (decisión D2).

### 3.2 Novedades (pestaña nueva «Novedades»)
- Una novedad = persona + concepto + quincena + monto (o cantidad × tarifa) + motivo + adjunto opcional.
- **Única** (solo esa quincena) o **fija** (se repite con fecha de inicio y de fin, por ejemplo el beneficio de
  transporte o la cuota sindical).
- Estados: pendiente → aprobada o rechazada. Quien la registra no la aprueba (la misma regla de §8-9).
- Lista con la tabla del kit: filtros por quincena, estado y concepto; acción en lote «Aprobar las seleccionadas».
- Avisos que no dejan guardar: un descuento que no está en el art. 201; un crédito bancario de más de 1/6; un
  embargo de más de 1/3 sin la marca de «orden por menores».

### 3.3 Préstamos y avances (pestaña nueva «Préstamos»)
- **Avance:** se descuenta entero en la quincena siguiente.
- **Préstamo:** monto, número de cuotas quincenales y fecha de la primera; Ecognia arma la tabla de cuotas.
- Tope de la cuota: **30 % del neto** de la quincena (decisión de Carlos, §8a). Si el préstamo no cabe, propone más
  cuotas.
- Sin intereses (decisión D3).
- Acciones: abonar fuera de nómina, pausar una cuota (pasa al final), saldar y anular (solo sin cuotas cobradas).
- El desembolso sale por **Tesorería** con su asiento a «Cuentas por cobrar a empleados». Cada cuota descontada abona
  esa cuenta.
- La regalía nunca descuenta cuotas (art. 222). El saldo al salir de la empresa se ve en nom-8.
- A los **médicos** que cobran honorarios, la cuota se les descuenta en la liquidación (hon-3); hasta entonces solo
  se registra.

### 3.4 Pantalla
- Las pestañas de Nómina pasan a ser Empleados · Novedades · Préstamos · Estructura · Parámetros. Los conceptos van
  dentro de Parámetros.
- Plantilla de §0.4: «Resumen» con cifras (novedades por aprobar, préstamos activos, saldo prestado, cuotas de esta
  quincena), tabla del kit y ficha en panel lateral.
- En la ficha del empleado, una sección «Préstamos y novedades» con lo suyo.
- Todo con Tailwind + piezas del kit, claro y oscuro, de 240 a 1440 px.

### 3.5 Datos y permisos
- Migración **101**: `nomina.conceptos`, `nomina.novedades`, `nomina.prestamos` y `nomina.prestamo_cuotas`, con
  `deleted_at` y bitácora.
- Ver: `puede_ver_nomina`.
- Registrar novedades y préstamos: `puede_calcular_nomina`.
- Aprobar: `puede_aprobar_nomina`.
- Desembolsar: `puede_pagar_nomina`.
- Montos y saldos solo con esos permisos.

## 4. Decisiones para Carlos (con la propuesta por defecto)
- **D1. Catálogo y banderas:** se aprueba la tabla de §3.1 *(propuesta: sí)*.
- **D2. Comisión en la regalía:** *(propuesta: no entra, hasta que lo confirme su contador)*.
- **D3. Préstamos sin intereses** *(propuesta: sí; los intereses complican el ISR y la contabilidad)*.
- **D4. Avance en una sola quincena** *(propuesta: sí; si se quiere en cuotas, se registra como préstamo)*.
- **D5. Solo los descuentos del art. 201** *(propuesta: sí; no hay descuentos por daños, uniformes o faltas, porque
  la ley no los permite)*.
- **D6. Cuenta contable de los préstamos:** «Cuentas por cobrar a empleados» *(propuesta: crearla en el catálogo si
  no existe)*.
- **D7. Propuestas al kit que esperan desde nom-1** (tocan todos los módulos):
  - K1: `Campo` con `htmlFor` como pieza común;
  - K2: `ZonaArchivo` para elegir archivo con teclado y en táctil;
  - K3: el título pequeño de sección como clase del kit;
  - K4: filtros con etiqueta visible;
  - nombre de fila que envuelve en el celular en vez de cortarse;
  - cifras a la derecha en `Celda`.

  *(Propuesta: aprobar todas; se hacen en esta misma ronda porque nom-2 las usa.)*

## Fuentes
- TSS: preguntas frecuentes del SUIR (`tss.gob.do/assets/faq_tss922.pdf`) y Res. CNSS 72-03.
- DGII: Guía 11, Retenciones del Impuesto sobre la Renta; Consulta 19, ISR en el salario de Navidad.
- Código de Trabajo, Ley 16-92, arts. 200, 201, 203, 219 y 222 (texto de la colección de leyes de drlawyer.com, leído el
  13-dic-2026).
