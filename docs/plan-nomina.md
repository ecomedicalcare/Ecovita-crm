# Plan del módulo Nómina (propuesta, 27-nov-2026)

> **Propuesta para Carlos.** Se construye solo lo que apruebe, fase por fase (regla del proyecto: no se pasa a la
> siguiente fase sin terminar la actual). Reemplaza el resumen de `plan-modulos-nuevos.md` §5 y `plan-finanzas.md` fin-12.
> El CRM PHP **no tiene nómina**: es un módulo nuevo. No se replica nada, pero sigue el kit, los permisos y la
> auditoría como el resto.

## 1 · Qué resuelve
Pagar bien, a tiempo y declarado a cada persona de la clínica: personal fijo (recepción, enfermería, técnicos,
administración) y médicos, sean **asalariados** o **por honorarios** (por estudio o por porcentaje de su producción).
Sale de aquí:
- lo que cobra cada uno;
- lo que se retiene: TSS e ISR;
- lo que le cuesta a la clínica: aportes patronales, INFOTEP y provisiones de regalía, vacaciones y prestaciones;
- lo que se declara: TSS, IR-3, IR-13 e IR-17;
- el pago: archivo del banco o efectivo, y el asiento contable.

Todo con trazabilidad: cada monto dice de dónde viene y nadie paga una nómina que no aprobó otra persona.

## 2 · Reglas de la República Dominicana (vigentes a nov-2026; **se vuelven a verificar en nom-0**)
Los valores **no van en el código**. Van en tablas con fecha de vigencia (`nomina.parametros`). Cuando la ley
cambia, se agrega una fila nueva y los períodos viejos se recalculan con lo que regía en su fecha.

| Tema | Regla | Fuente a confirmar |
|---|---|---|
| AFP (Ley 87-01) | Empleado 2.87 %; empleador 7.10 %; tope 20 salarios mínimos cotizables (RD$ 464,460 desde feb-2026) | TSS, Res. 01-2025 |
| SFS (salud) | Empleado 3.04 %; empleador 7.09 %; tope 10 salarios (RD$ 232,230); dependientes adicionales a cargo del empleado | TSS |
| SRL (riesgos laborales) | Solo el empleador, ~1.10 % (según la actividad); tope 4 salarios (RD$ 92,892) | TSS |
| INFOTEP | Empleador 1 % de la nómina; empleado 0.5 % de la bonificación | Ley 116-80 |
| ISR asalariados 2026 | Exento hasta RD$ 416,220 al año; luego 15 %, 20 % y 25 % por tramos (Res. DDG-AR1-2026-00001). **Desde 2027 cambia** (Ley 30-26: exento mayor, tramo de 27 % y ajuste anual por inflación) | DGII |
| Base del ISR | Salario − AFP − SFS del empleado. Se proyecta al año y se retiene 1/12 por mes (o 1/24 por quincena) | DGII, Guía 11 |
| Salario mínimo | Por tamaño de empresa (CNS-01-2025, desde feb-2026: de RD$ 16,993.20 a 29,988); salud privada no tiene tarifa propia | Ministerio de Trabajo |
| Salario diario | Mensual ÷ 23.83 (para vacaciones, prestaciones y descuentos por día) | Código de Trabajo |
| Horas extra | +35 % de 44 a 68 h semanales; +100 % pasadas 68; nocturna +15 %; descanso o feriado trabajado +100 % | CT arts. 203-205 |
| Vacaciones | 14 días laborables tras 1 año; 18 tras 5; proporcionales al salir | CT art. 177 |
| Regalía pascual | 1/12 de lo devengado en el año, antes del 20-dic; exenta de ISR y TSS hasta 5 salarios mínimos | CT art. 219 |
| Bonificación | 10 % de los beneficios netos; tope de 45 días de salario (menos de 3 años) o 60 (3 o más) | CT art. 223 |
| Prestaciones | Preaviso (7, 14 o 28 días) y cesantía (6, 13, 21 o 23 días por año) según el tiempo trabajado y la causa | CT arts. 76 y 80 |
| Licencias | Maternidad 14 semanas (subsidio SFS); paternidad 2 días; enfermedad con subsidio SFS desde el 4.º día | CT y Ley 87-01 |
| Honorarios (médico independiente) | Retención de ISR (10 % a personas físicas) y declaración en IR-17 y 606; sin TSS de empleador | DGII, Norma 07-2007 |

Cada número tiene una prueba automática con un caso verificado a mano y contra la calculadora oficial de la DGII o la
TSS. Si una fuente oficial contradice esta tabla, manda la fuente y se anota aquí.

## 3 · Cómo encaja con lo que ya hay (sin duplicar)
- **Usuarios y Médicos:** un empleado puede ser usuario del CRM, médico (`clinico.medicos`), las dos cosas o ninguna. Se
  enlaza; no se copian sus datos.
- **Agenda:**
  - el horario del médico (ag-1 §3.8) es el mismo horario de la nómina;
  - una vacación o licencia aprobada bloquea su agenda;
  - la **producción por médico** (ag-2d, `agenda/dinero.ts`, una sola fuente) da la base de comisiones y honorarios.
- **Tesorería:** el pago sale de una cuenta de banco o de una caja, deja su movimiento y concilia como cualquier otro.
- **Contabilidad:** un asiento por nómina aprobada:
  - Debe: sueldos y salarios, aportes patronales y provisiones;
  - Haber: TSS por pagar, ISR retenido por pagar, préstamos a empleados y nómina por pagar.

  Al pagar: Debe nómina por pagar, Haber banco.
- **Fiscal:** el calendario avisa la TSS (pago hasta el 3.er día hábil), el IR-3 (vía SUIR+), el IR-13 (anual) y el IR-17.
- **Empresas (salud ocupacional):** su «nómina» es la lista de empleados de la empresa cliente. **No se mezcla** con esta
  nómina, que es la de la clínica.
- **Multiempresa** (Empresa al entrar): cada empresa del dueño tiene su propia nómina, con su RNC y su registro en la TSS.

## 4 · Datos (PostgreSQL, esquema `nomina`; migraciones `sql/pg/NNN-nomina-*.sql`)
- **Personas y estructura:**
  - `empleados`: persona, cédula, NSS, fecha de ingreso, contrato, cargo, departamento, centro de costo, forma y
    frecuencia de pago, cuenta bancaria, estatus, `usuario_id`, `medico_id` y `deleted_at`;
  - `salarios`: historial con vigencia; nunca se pisa el anterior;
  - `departamentos`, `cargos`, `centros_costo`.
- **Reglas y conceptos:**
  - `parametros`: TSS, topes, escala de ISR, salario mínimo, INFOTEP; todo con `vigente_desde`;
  - `conceptos`: catálogo de ingresos y descuentos, con banderas: cotiza TSS, grava ISR, entra en regalía, fijo o
    variable, y su cuenta contable.
- **Movimientos del período:**
  - `novedades`: lo variable del período (horas extra, ausencias, comisiones, bonos, descuentos);
  - `prestamos` y `prestamo_cuotas`: avances y préstamos, que se descuentan solos;
  - `periodos`: tipo (quincenal, mensual, regalía, bonificación, liquidación), fechas y estado;
  - `nomina_lineas`: el resultado por empleado y concepto; la base de cada línea queda guardada.
- **Asistencia y ausencias:**
  - `asistencia_marcas` y `horarios`;
  - `vacaciones` y `licencias`, con saldo y aprobación.
- **Salidas y archivos:**
  - `liquidaciones`: prestaciones de salida;
  - `envios_tss` y `archivos_banco`: lo generado, su hash y quién lo envió.

**Estados de un período:** `borrador → calculada → aprobada → pagada → cerrada`.
- Calcula una persona y aprueba otra (la del permiso «Aprobar nómina»; el superadmin puede las dos cosas, con
  advertencia).
- Una nómina aprobada no se edita: se reabre con motivo, en la bitácora, o se corrige en el período siguiente.

## 5 · Fases
| Fase | Qué se entrega | Depende de |
|---|---|---|
| **nom-0** | Decisiones de Carlos (§7); parámetros legales verificados en las fuentes oficiales y cargados con vigencia; permisos; menú; esquema `nomina` | — |
| **nom-1** | **Empleados:** ficha completa, historial de salario, departamentos, cargos y centros de costo; enlace con Usuarios y Médicos; importar desde Excel o CSV; documentos del empleado (contrato, cédula) privados | nom-0 |
| **nom-2** | **Conceptos y novedades:** catálogo de ingresos y descuentos; novedades del período (a mano o importadas); préstamos y avances con cuotas; **comisiones y honorarios de médicos desde la producción por médico** (ag-2d) | nom-1 |
| **nom-3** | **Motor de cálculo:** quincenal y mensual; TSS con topes; ISR proyectado; salario mínimo vigilado; cálculo de un empleado o de todos; flujo borrador → calculada → aprobada; vista previa por empleado con cada número explicado; pruebas con casos verificados | nom-2 |
| **nom-4** | **Volantes y pago:** volante en PDF (correo, WhatsApp y portal); pago por archivo del banco, cheque o efectivo; asiento contable y movimiento en Tesorería; estado «pagada» | nom-3, Tesorería, Contabilidad |
| **nom-5** | **Declaraciones:** archivo de autodeterminación y novedades de la TSS (ingreso, salida, cambio de salario); IR-3 vía SUIR+; IR-13 anual; IR-17 y 606 de honorarios; avisos en el calendario fiscal | nom-4, Fiscal |
| **nom-6** | **Asistencia:** horarios y turnos (los mismos de la Agenda); marcas del reloj biométrico (importar archivo o conector); PIN por empleado; tardanzas y horas extra automáticas que pasan a novedades **con aprobación** | nom-3, ag-1 |
| **nom-7** | **Vacaciones y licencias:** saldo por antigüedad, solicitud y aprobación, licencias médicas y de maternidad con subsidio SFS, calendario de ausencias que bloquea la Agenda | nom-6 |
| **nom-8** | **Pagos del año:** regalía pascual (cálculo, exención y pago en diciembre) y bonificación (10 % con tope de 45 o 60 días) | nom-3 |
| **nom-9** | **Salidas:** liquidación por renuncia, desahucio, despido o dimisión (preaviso, cesantía, vacaciones y regalía proporcionales); carta y recibo de descargo; novedad de salida en la TSS | nom-3, nom-7 |
| **nom-10** | **Reportes y cierre del módulo:** costo de nómina por departamento, centro de costo y médico; provisión de prestaciones; comparativos; exportaciones en la bitácora; auditoría con `auditor-finanzas`, `auditor-seguridad`, `auditor-roles` y `auditor-responsive`; cuadre N01… | todo |

Cada fase termina con su ficha de paridad (`docs/modulos/nomina.md`), capturas a Carlos (375 y 1280 px, claro y
oscuro), `npm run verificar` y un PR en verde. Lo que mueve dinero se prueba con datos **ficticios** y con consultas
de cuadre (`tools/cuadre.sql`, bloque «N»):
- la suma de las líneas da el neto;
- el neto pagado da el banco;
- lo retenido da lo declarado;
- cada nómina aprobada tiene un asiento;
- nadie cobra menos del salario mínimo sin una advertencia aprobada.

## 6 · Seguridad y privacidad (`docs/seguridad.md`)
- **Salarios y préstamos son datos sensibles.** Solo los ve quien tiene «Ver salarios». Las listas generales muestran
  el nombre y el cargo, no el monto.
- **Permisos nuevos** (Ecognia, en `PERMISOS_ECOGNIA`; no se toca el PHP):
  - `puede_ver_nomina`, `puede_ver_salarios`, `puede_editar_empleados`;
  - `puede_calcular_nomina`, `puede_aprobar_nomina`, `puede_pagar_nomina`;
  - `puede_liquidar_empleados`.
- **Cuentas bancarias:** cifradas en la base; en pantalla solo los últimos 4 dígitos.
- **Archivos:** documentos del empleado y volantes privados, nunca públicos (como los archivos clínicos). Cada archivo del
  banco y cada envío a la TSS quedan en la bitácora con su hash.
- **Portal del empleado:** cada uno ve solo lo suyo (volantes, vacaciones, préstamos). Se prueba con `auditor-roles`.

## 7 · Decisiones para Carlos (con la propuesta por defecto)
1. **Frecuencia de pago:** quincenal (15 y 30) para todos. *(propuesta)* Mensual para quien se elija.
2. **Médicos:** cada médico puede ser asalariado, por honorarios o mixto, y los honorarios se calculan con la
   producción por médico. *(propuesta)* Falta definir: ¿porcentaje por estudio o fijo por estudio?, ¿sobre lo
   cobrado o sobre lo facturado? *(propuesta: sobre lo cobrado, como el recibo de cierre)*.
3. **Banco del archivo de pago:** ¿Popular, Banreservas, BHD u otro? Se hace primero el que usa la clínica.
4. **Reloj biométrico:** ¿marca y modelo? (ZKTeco es lo más común: se importa su archivo o se conecta por red). Si no
   hay reloj, la asistencia se marca en Ecognia con PIN.
5. **Horas extra:** salen del reloj, pero **solo se pagan con la aprobación** de un supervisor. *(propuesta)*
6. **Quién aprueba la nómina:** quien tenga «Aprobar nómina», y no puede ser quien la calculó. *(propuesta)*
7. **Préstamos y avances a empleados:** sí, con cuotas que se descuentan solas y un tope por quincena. *(propuesta)*
8. **Portal del empleado** (volantes, vacaciones, préstamos): sí, con su usuario del CRM. *(propuesta)*
9. **Orden:** nom-0 a nom-5 primero (lo que se necesita para pagar y declarar); nom-6 a nom-10 después. *(propuesta)*
10. **Cuándo:** el plan original ponía Nómina al final de Finanzas (fin-12). Carlos decide si va antes.

## 8 · Fuera de alcance (por ahora)
- Nómina pública o de zonas francas.
- Pagos en dólares.
- Integración automática con la TSS por API (hoy no hay API pública; se genera el archivo para el SUIR+).
- Evaluación de desempeño y reclutamiento (eso sería «Recursos humanos», otro módulo).

## Fuentes consultadas (27-nov-2026; se confirman en nom-0 con los documentos oficiales)
- DGII, Impuesto sobre la Renta: https://dgii.gov.do/cicloContribuyente/obligacionesTributarias/principalesImpuestos/Paginas/impuestoSobreRenta.aspx
- DGII, Guía 11 · Retenciones del ISR: https://dgii.gov.do/publicacionesOficiales/bibliotecaVirtual/GuiasContribuyente/Impuestos y Contribuciones/2-Guia-11-Retenciones del Impuesto Sobre la Renta.pdf
- Escala ISR 2026 y cambio de 2027 (Alegra, Revista Mercado): https://blog.alegra.com/republica-dominicana/retenciones-isr-de-nomina/ · https://revistamercado.do/money-invest/daily-news/nueva-escala-del-isr-desde-cuanto-pagaras-impuesto-sobre-la-renta-en-rd-a-partir-de-2027/
- TSS, Resolución 01-2025 y topes 2026: https://www.tss.gob.do/assets/reso01-2025.pdf · https://presidencia.gob.do/noticias/tss-informa-nuevos-topes-de-cotizacion-del-regimen-contributivo-del-sdss
- Salario mínimo 2026 (EY, Alegra): https://www.ey.com/es_ce/technical/tax/tax-alerts/republica-dominicana-salario-minimo-2026 · https://blog.alegra.com/republica-dominicana/salario-minimo-en-rd/
