# Plan del módulo Nómina, Ponche y Honorarios médicos (propuesta, 27-nov-2026)

> **Propuesta para Carlos.** Se construye solo lo que apruebe, fase por fase (no se pasa a la siguiente sin terminar la
> actual). Reemplaza el resumen de `plan-modulos-nuevos.md` §5 y `plan-finanzas.md` fin-12. El CRM PHP **no tiene
> nómina**: es un módulo nuevo, con el kit, los permisos, la seguridad y la auditoría de siempre.
>
> Carlos (27-nov) pidió dos cosas más:
> - un **sistema de ponche en línea integrado a la máquina de ponche**;
> - **pagos de honorarios médicos por porcentaje de la producción**, como se hace en los centros de salud.
>
> Por eso el módulo tiene tres bloques que comparten las fichas, las reglas legales y la contabilidad: **Nómina**,
> **Ponche** y **Honorarios médicos**.

## 1 · Qué resuelve
Pagar bien, a tiempo y declarado a cada persona de la clínica:
- **Personal fijo** (recepción, enfermería, técnicos, administración): nómina con TSS e ISR, a partir del ponche.
- **Médicos:** asalariados, por honorarios (porcentaje o monto por estudio sobre su producción) o mixtos (salario más
  porcentaje).

Sale de aquí:
- cuánto cobra cada uno;
- cuánto se le retiene;
- cuánto le cuesta a la clínica (aportes, INFOTEP y provisiones);
- qué se declara: TSS, IR-3, IR-13, IR-17 y 606;
- el pago (archivo del banco o efectivo) y su asiento.

Cada monto dice de dónde viene, y nadie paga lo que no aprobó otra persona.

## 2 · Reglas de la República Dominicana (vigentes a nov-2026; **se vuelven a verificar en nom-0**)
Los valores **no van en el código**. Van en `nomina.parametros`, con vigencia. Cuando la ley cambia, se agrega una
fila nueva y cada período usa lo que regía en su fecha.

| Tema | Regla | Fuente a confirmar |
|---|---|---|
| AFP (Ley 87-01) | Empleado 2.87 %; empleador 7.10 %; tope 20 salarios cotizables (RD$ 464,460 desde feb-2026) | TSS, Res. 01-2025 |
| SFS | Empleado 3.04 %; empleador 7.09 %; tope 10 salarios (RD$ 232,230); dependientes adicionales a cargo del empleado | TSS |
| SRL | Solo el empleador, ~1.10 % (según la actividad); tope 4 salarios (RD$ 92,892) | TSS |
| INFOTEP | Empleador 1 % de la nómina; empleado 0.5 % de la bonificación | Ley 116-80 |
| ISR asalariados | 2026: exento hasta RD$ 416,220 al año; luego 15/20/25 % por tramos (Res. DDG-AR1-2026-00001). **Desde 2027**, nueva escala por la Ley 30-26 (exento mayor, tramo de 27 %, ajuste por inflación) | DGII |
| Base del ISR | Salario − AFP − SFS del empleado; se proyecta al año y se retiene 1/12 por mes o 1/24 por quincena | DGII, Guía 11 |
| **Retención a honorarios** (persona física) | **15 %** como pago a cuenta (Ley 30-26, art. 309 del Código Tributario; antes 10 %). Las fuentes no coinciden en la fecha de inicio: 1-jul-2026 (Aviso 10-26) o el ejercicio 2027. Se confirma en el aviso oficial. A una sociedad médica (SRL) no se le retiene así. Se declara en el IR-17 (día 10) y el 606 | DGII |
| Comprobante del honorario | El médico con RNC factura a la clínica con su NCF o e-CF. Sin RNC, la clínica emite el comprobante de compras (B11 / E41) | DGII |
| Salario mínimo | Por tamaño de empresa (CNS-01-2025, desde feb-2026: de RD$ 16,993.20 a 29,988); la salud privada no tiene tarifa propia | Ministerio de Trabajo |
| Salario diario | Mensual ÷ 23.83 | Código de Trabajo |
| Jornada y extras | 44 h semanales; +35 % de 44 a 68 h; +100 % pasadas 68; nocturna +15 %; descanso o feriado trabajado +100 % | CT arts. 147, 203-205 |
| Vacaciones | 14 días laborables tras 1 año; 18 tras 5; proporcionales al salir | CT art. 177 |
| Regalía pascual | 1/12 de lo devengado, antes del 20-dic; exenta de ISR y TSS hasta 5 salarios mínimos | CT art. 219 |
| Bonificación | 10 % de los beneficios; tope de 45 días (menos de 3 años) o 60 (3 o más) | CT art. 223 |
| Prestaciones | Preaviso (7, 14 o 28 días) y cesantía (6, 13, 21 o 23 días por año) según el tiempo y la causa | CT arts. 76 y 80 |
| Licencias | Maternidad 14 semanas (subsidio SFS); paternidad 2 días; enfermedad con subsidio SFS desde el 4.º día | CT y Ley 87-01 |
| ARS | La ARS paga en un plazo de 10 días (Ley 87-01, art. 171), pero con **glosas** (objeciones) que bajan o retrasan el pago | Ley 87-01, SISALRIL |
| Datos personales | Huellas y fotos son datos sensibles: la huella se queda en el reloj; Ecognia guarda solo la marca y, si se usa, la foto, en privado | Ley 172-13 |

Cada número tiene una prueba automática con un caso verificado a mano y contra la calculadora oficial. Si una fuente
oficial contradice esta tabla, manda la fuente y se anota aquí.

## 3 · Bloque Ponche: en línea y con la máquina de ponche
**Tres formas de marcar, una sola lista de marcas** (`nomina.marcas`, inmutable). Cada marca guarda:
- quién marcó;
- la hora del servidor y la del equipo;
- el origen: reloj, web, móvil o kiosco;
- el equipo y, si aplica, la ubicación y la foto.

1. **Máquina de ponche (biométrico) en tiempo real.**
   - Los relojes ZKTeco y compatibles se configuran con la dirección de Ecognia (PUSH/ADMS, «servidor en la nube»).
   - El reloj llama solo, por HTTP, a `/iclock/cdata` (marcas), `/iclock/getrequest` (comandos) y `/iclock/devicecmd`
     (confirmación). No hace falta IP fija ni un programa en la PC.
   - **Equipos registrados:** solo se aceptan los números de serie dados de alta (Configuraciones › Nómina ›
     Relojes), con límite de peticiones. Cada lote queda en la bitácora.
   - **Comandos desde Ecognia:**
     - poner la hora del reloj;
     - dar de alta o de baja a un empleado (con su código y su PIN);
     - pedir las marcas que falten.
   - **La huella no sale del reloj.**
   - **Relojes sin red:** importar el archivo que se baja por USB (`attlog` o CSV).
   - **Relojes viejos que solo hablan por el puerto 4370:** el conector local, como el de las impresoras
     (`plan-impresoras.md`).
2. **Ponche en línea (web y móvil, PWA).**
   - Botón «Ponchar entrada / salida» con:
     - **geocerca**: dentro del radio de la sede;
     - **dispositivo vinculado** al empleado;
     - **foto opcional** en el momento;
     - aviso si la IP no es la de la clínica.
   - Para médicos que entran por varias sedes, personal de visitas y guardias.
   - **Sin conexión:** la marca se guarda en el teléfono con su hora y sube al volver. Queda marcada «fuera de línea»
     (lo mismo que se aprendió en el POS sin conexión).
3. **Kiosco en recepción:** una tableta con PIN o código QR del empleado, más una foto. Para quien no tiene reloj ni
   teléfono.

**Reglas y tablero:**
- **Horarios y turnos:**
  - turno fijo o rotativo;
  - guardias de 12 o 24 h;
  - turnos que cruzan la medianoche;
  - tolerancia de entrada;
  - descanso semanal.

  Los feriados y el horario de los médicos son **los mismos de la Agenda** (ag-1 §3.8): no se cargan dos veces.
- **Cálculo automático:** tardanzas, salidas tempranas, ausencias, horas extra (35 % y 100 %) y nocturnas. Pasan a la
  nómina como **novedades que un supervisor aprueba**. Nada se paga solo porque el reloj lo dijo.
- **Correcciones:**
  - la marca original no se borra;
  - una marca olvidada o mala se corrige con un ajuste, con motivo, quién y cuándo, y aprobación;
  - el reporte muestra el original y el ajuste.
- **Tablero en vivo «Quién está»:** presentes, tarde, ausentes y en vacaciones. Si un médico poncha su entrada, la
  Agenda lo ve como llegado (su sala de espera empieza a correr).
- **Seguridad del ponche:**
  - la hora es la del servidor;
  - se descartan marcas repetidas en 2 minutos;
  - la foto queda privada;
  - el permiso para corregir es aparte;
  - `auditor-seguridad` prueba que no se pueda marcar por otro.

## 4 · Bloque Honorarios médicos por producción
**Así se hace en los centros de salud:**
- cada médico tiene un **acuerdo**, con un porcentaje o un monto por estudio, según la especialidad o el servicio;
- la clínica cobra al paciente o a la ARS;
- en cada período **liquida** al médico su parte de lo producido, con el detalle de cada servicio;
- le **retiene** el ISR que manda la ley;
- le paga y lo declara.

En Ecognia la base ya existe: la **producción por médico** de ag-2d (`agenda/dinero.ts`), con una sola fuente,
contada por movimiento y repartida por línea o estudio.

**Acuerdo por médico** (`nomina.acuerdos_medico`, con vigencia):
- **Modelos** (se pueden combinar):
  - porcentaje de lo cobrado *(por defecto)*;
  - porcentaje de lo facturado;
  - monto fijo por estudio;
  - fijo más porcentaje;
  - escalonado por volumen (por ejemplo, 50 % hasta 100 estudios y 55 % después);
  - mínimo garantizado al mes;
  - salario más porcentaje sobre una meta. Este va por nómina, como concepto «comisión por producción», y sí cotiza TSS
    y grava ISR.
- **Por qué:** por ítem, familia o especialidad, con excepciones por médico. Ejemplo: consulta 70 %, sonografía 40 %,
  lectura de rayos X RD$ 300 fijos.
- **Rol en el estudio:** quien lo **realiza**, quien lo **lee o informa** (el informe firmado en PACS) y el
  **asistente**. Cada rol tiene su regla, para que dos médicos del mismo estudio cobren su parte.
- **Base del porcentaje** *(propuesta; Carlos decide en §8)*:
  - el neto de la línea, sin ITBIS (los servicios médicos están exentos);
  - el descuento se reparte en proporción;
  - opcional: menos el costo de los insumos que se consumieron (inventario por cita).

**Qué entra y cuándo:**
- **Cobro directo del paciente:** entra el día que se cobra. Si se anula, resta en la liquidación siguiente, que nunca
  borra una ya pagada.
- **Parte de la ARS:**
  - entra cuando la ARS paga, no cuando se factura;
  - la **glosa** (lo que la ARS no paga) baja la base del médico;
  - la diferencia o copago que paga el paciente entra como cobro directo.
- **Honorario que el médico le factura directo a la ARS:** se marca en la línea y **no se liquida** (la ARS se lo paga
  a él). Sale en el reporte para que nadie lo cobre dos veces.
- **Nada se liquida dos veces:** cada parte (movimiento × línea × médico × rol) se liquida una sola vez, con un
  índice único.

**Liquidación** (`nomina.liquidaciones_honorarios`):
- **Período:** quincenal o mensual.
- **Detalle:** por servicio, con fecha, estudio, paciente (iniciales en la vista del médico), base, regla y monto. Se
  suman ajustes, anulaciones, glosas, adelantos y préstamos.
- **Estados:** borrador → **revisión del médico** (la ve en su portal y puede objetar una línea, con motivo) →
  aprobada (por otra persona) → pagada.
- **Retención de ISR:** 15 % a una persona física (con la tasa vigente del §2); no a una sociedad.
- **Comprobante:** se registra el NCF o e-CF del médico, o se emite el B11/E41 si no tiene RNC.
- **Pago:** por Tesorería, con el asiento:
  - Debe: gasto de honorarios médicos;
  - Haber: retenciones por pagar y honorarios por pagar.
- **Al cerrar el mes:** el IR-17 (día 10), el 606 y la constancia de retención de cada médico.

**Portal del médico:**
- su producción en vivo (la misma cifra del recibo de cierre);
- sus liquidaciones y volantes;
- objeciones;
- constancias de retención.

**Cuadre:**
- liquidado = producción × reglas;
- nada liquidado dos veces;
- lo anulado se descuenta;
- retenido = IR-17.

## 4b · Recursos Humanos: comparación con Kontab y Gestión Negocio (Claro) — Carlos, 27-nov
Carlos mandó los menús de Nómina de **Kontab** y de Recursos Humanos de **Gestión Negocio (Claro)**. Son referencia de
funciones, nunca de diseño. **Todo lo de ellos está en el plan** y cada punto tiene su fase:

| Función (Kontab / Claro) | Dónde va en Ecognia |
|---|---|
| Empleados · Empleado · Tipo de empleado · Departamento | nom-1 (ficha, tipos: fijo, temporal, por obra, médico asalariado u honorarios) |
| Cambio de salario · Nivel salarial | nom-1: historial con vigencia y **escalas salariales** por cargo (nivel, mínimo y máximo) |
| Dependiente · Parentesco | nom-1: dependientes con parentesco; los **adicionales del SFS** se descuentan al empleado (nom-3) |
| Nivel académico | nom-1: formación, títulos y **exequátur**, colegiatura y certificaciones (ver más abajo) |
| Beneficios · Bono · Bono de ley · Comisión | nom-2 (conceptos: beneficios fijos, bonos, comisiones) y nom-7 (bonificación de ley) |
| Deducciones · Deducciones periódicas · Préstamo | nom-2 (descuentos únicos o periódicos; préstamos y avances con cuotas) |
| Tanda | nom-2, **opcional**: ahorro en tanda entre empleados, como un descuento periódico y un pago por turno; solo si Carlos lo quiere |
| Cálculo de nómina · Proceso nómina · Configuración nómina | nom-3 y nom-0 |
| Gestión de envíos · Registro de pagos | nom-4 (volantes por correo o WhatsApp, en lote; archivo del banco y registro de cada pago) |
| Autodeterminación · Reporte novedades TSS | nom-5 (archivo para el SUIR+ y novedades: ingreso, salida, cambio de salario, licencias) |
| **Reporte DGT** | nom-5: **DGT-3** (planilla de personal fijo, cada año antes del 15 de enero, por el SIRLA) y **DGT-4** (cambios en esa planilla), del Ministerio de Trabajo |
| Asistencia diaria · Marcas del reloj · Relojes biométricos · PINes del reloj · Ponche | pon-1 a pon-4 |
| Horas extra | pon-4 → novedades con aprobación → nom-3 |
| Vacaciones · Ausencia · Licencia · **Permiso** | nom-6 (también los permisos de horas o días, con o sin goce de sueldo) |
| Días feriados · Calendario | pon-1 (los mismos feriados de la Agenda) y un calendario de RR. HH. (cumpleaños, aniversarios, vencimientos) |
| Salario de Navidad | nom-7 (regalía pascual) |
| Salida de empleado | nom-8 (liquidación y prestaciones) |
| Solicitudes RR. HH. | **rrhh-1** (nuevo): autoservicio del empleado (carta de trabajo, constancia de salario, vacaciones, permisos, adelantos), con aprobación y la carta generada en PDF |
| Reportes RR. HH. | nom-9 y el módulo Reportes (`plan-reportes.md`, grupo RR. HH.) |

**Lo que un CRM médico necesita además** (ni Kontab ni Claro lo traen; va en **rrhh-1** y **rrhh-2**):
- **Habilitación del personal de salud:** exequátur y número del Colegio Médico, colegiatura de enfermería y
  certificaciones (BLS, ACLS, radioprotección), con **aviso antes de que venzan**. Un médico con el exequátur vencido no
  se puede agendar sin advertencia.
- **Salud del personal:** vacunas (hepatitis B, influenza…) y chequeos.
- **Dosimetría** para el personal de rayos X: registro mensual de la dosis, con alerta si pasa del límite.
- **Expediente del empleado:** contrato, cédula, títulos, certificados y amonestaciones, todo privado. Lleva contacto de
  emergencia.
- **Capacitaciones:** cursos con su fecha y su certificado.
- *(Opcional, después)* evaluación del desempeño.

**Fases nuevas del Bloque D:**
| Fase | Qué se entrega |
|---|---|
| **rrhh-1** | Expediente y autoservicio: documentos, contactos de emergencia, solicitudes (cartas, constancias, permisos, adelantos) con aprobación, cartas en PDF, calendario de RR. HH. |
| **rrhh-2** | Personal de salud: exequátur, colegiatura y certificaciones con vencimientos, vacunas, dosimetría, capacitaciones; avisos en el tablero y en la Agenda |

## 5 · Cómo encaja con lo que ya hay (sin duplicar)
- **Usuarios y Médicos:** un empleado puede ser usuario, médico (`clinico.medicos`), las dos cosas o ninguna. Se
  enlaza; no se copian datos.
- **Agenda:** horarios y feriados compartidos; una vacación o licencia aprobada bloquea la agenda; el ponche marca la
  llegada del médico; la producción por médico es la base de los honorarios.
- **PACS e Inventario:**
  - el informe firmado da el rol «lee o informa»;
  - el consumo por cita da el costo de insumos, si Carlos lo quiere en la base.
- **Ventas y ARS:** líneas con su médico (ag-4); la parte de la ARS entra cuando se cobra a la ARS. Las glosas vienen
  del módulo de reclamaciones a ARS cuando exista; mientras tanto, se registran a mano.
- **Tesorería y Contabilidad:** el pago sale de un banco o una caja con su movimiento, y lleva un asiento por nómina o
  liquidación aprobada.
- **Fiscal:** el calendario avisa la TSS (3.er día hábil), el IR-3 (vía SUIR+), el IR-17 y el 606 (día 10) y el IR-13.
- **Empresas (salud ocupacional):** su «nómina» es la lista de empleados de la empresa cliente. No se mezcla.
- **Multiempresa:** cada empresa del dueño tiene su nómina, sus relojes, su RNC y su registro en la TSS.

## 6 · Datos (PostgreSQL, esquema `nomina`; migraciones `sql/pg/NNN-nomina-*.sql`)
- **Personas y estructura:**
  - `empleados` (con `usuario_id`, `medico_id` y `deleted_at`);
  - `salarios` (historial con vigencia);
  - `departamentos`, `cargos` y `centros_costo`.
- **Reglas:**
  - `parametros` (ley, con vigencia);
  - `conceptos` (con banderas: cotiza TSS, grava ISR, entra en regalía, y su cuenta contable).
- **Nómina:**
  - `novedades`, `prestamos` y `prestamo_cuotas`;
  - `periodos` (borrador → calculada → aprobada → pagada → cerrada);
  - `nomina_lineas` (con la base de cada número);
  - `vacaciones`, `licencias` y `liquidaciones`.
- **Ponche:**
  - `relojes` (número de serie, sede, último contacto y comandos pendientes);
  - `marcas` (inmutable), `marca_ajustes`, `horarios`, `turnos` y `geocercas`.
- **Honorarios:**
  - `acuerdos_medico` y `reglas_honorario` (con vigencia);
  - `honorario_partes` (movimiento × línea × médico × rol; índice único);
  - `liquidaciones_honorarios`, `honorario_objeciones` y `glosas`.
- **Archivos:**
  - `envios_tss` y `archivos_banco` (hash y quién los generó).

Salarios, préstamos y cuentas bancarias son datos sensibles: las cuentas van cifradas y en pantalla solo se ven los
4 últimos dígitos.

## 7 · Fases
**Bloque A · Nómina base** (para poder pagar y declarar):
| Fase | Qué se entrega |
|---|---|
| **nom-0** | Decisiones (§8); parámetros legales verificados en las fuentes oficiales; permisos; menú; esquema `nomina` |
| **nom-1** | Empleados: ficha, historial de salario, departamentos, cargos, centros de costo, enlace con Usuarios y Médicos, importar desde Excel, documentos privados |
| **nom-2** | Conceptos y novedades; préstamos y avances con cuotas |
| **nom-3** | Motor de cálculo: quincenal y mensual, TSS con topes, ISR proyectado, salario mínimo vigilado, vista previa con cada número explicado; flujo calculada → aprobada (por otra persona) |
| **nom-4** | Volantes (PDF, correo, WhatsApp y portal) y pago (archivo del banco, cheque o efectivo), con asiento y Tesorería |
| **nom-5** | Declaraciones: archivo y novedades de la TSS, IR-3 vía SUIR+, IR-13, **DGT-3 y DGT-4** del Ministerio de Trabajo (SIRLA); avisos del calendario fiscal |

**Bloque B · Ponche:**
| Fase | Qué se entrega |
|---|---|
| **pon-1** | Horarios, turnos y guardias (con los de la Agenda), feriados compartidos, tolerancias, geocercas por sede |
| **pon-2** | Ponche en línea: web y móvil (PWA) con geocerca, dispositivo vinculado, foto opcional y modo sin conexión; kiosco con PIN o QR |
| **pon-3** | Máquina de ponche: servidor PUSH/ADMS en tiempo real, registro de relojes, comandos (hora, altas y bajas, re-envío), importar archivo USB, conector para relojes viejos |
| **pon-4** | Reglas y tablero: tardanzas, ausencias, horas extra y nocturnas → novedades **con aprobación**; correcciones con motivo; «Quién está» en vivo; llegada del médico en la Agenda; reportes de asistencia |

**Bloque C · Honorarios médicos:**
| Fase | Qué se entrega |
|---|---|
| **hon-1** | Acuerdos por médico: modelos (%, fijo, escalonado, mínimo, mixto), reglas por ítem, familia o especialidad y por rol (realiza, informa, asiste), con vigencia; simulador «¿cuánto cobraría con esta regla?» |
| **hon-2** | Motor de partes: de la producción (`dinero.ts`) a `honorario_partes`, con roles de PACS, insumos opcionales, parte de la ARS al cobrarse, glosas, honorario directo a la ARS excluido y anulaciones como ajuste; producción liquidable en vivo |
| **hon-3** | Liquidación: período, detalle, revisión y objeciones del médico, aprobación, retención del 15 % (o la vigente), comprobante (NCF del médico o B11/E41), pago por Tesorería y asiento |
| **hon-4** | Declaraciones y portal: IR-17, 606, constancias de retención, portal del médico, reportes (honorarios por médico, por estudio, margen clínica/médico) |

**Bloque D · Completar la nómina:**
| Fase | Qué se entrega |
|---|---|
| **nom-6** | Vacaciones y licencias: saldo por antigüedad, solicitudes y aprobación, licencias con subsidio SFS, bloqueo en la Agenda |
| **nom-7** | Regalía pascual y bonificación |
| **nom-8** | Salidas: liquidación por renuncia, desahucio, despido o dimisión; carta y descargo; novedad de salida en la TSS |
| **nom-9** | Reportes (costo por departamento, centro de costo y médico; provisiones), auditoría con `auditor-finanzas`, `auditor-seguridad`, `auditor-roles` y `auditor-responsive`; cuadre del bloque «N» |

**Orden propuesto:** nom-0 → nom-1 → **hon-1 a hon-4** → nom-2 a nom-5 → pon-1 a pon-4 → nom-6 a nom-9 → rrhh-1 y rrhh-2. Los
honorarios van antes porque la producción por médico ya existe y es lo que más dinero mueve en una clínica. Carlos
decide el orden (§8).

**Al cerrar cada fase:**
- ficha de paridad (`docs/modulos/nomina.md`);
- capturas a Carlos (375 y 1280 px, claro y oscuro);
- `npm run verificar` y un PR en verde.

Lo que mueve dinero se prueba con datos **ficticios** y el cuadre (`tools/cuadre.sql`, bloque «N»):
- la suma de las líneas da el neto;
- el neto pagado da el banco;
- lo retenido da lo declarado;
- cada nómina o liquidación aprobada tiene su asiento;
- ningún honorario se liquida dos veces;
- nadie queda bajo el salario mínimo sin una advertencia aprobada.

## 8 · Decisiones para Carlos (con la propuesta por defecto)
1. **Frecuencia:** nómina quincenal (15 y 30); honorarios quincenales o mensuales. *(propuesta: los dos quincenales)*
2. **Honorarios, base:**
   - ¿sobre lo cobrado o lo facturado? *(propuesta: lo cobrado, como el recibo de cierre)*;
   - ¿se descuentan los insumos? *(propuesta: no, salvo en los estudios que Carlos marque)*;
   - ¿el descuento al paciente lo absorben los dos en proporción? *(propuesta: sí)*.
3. **Honorarios, porcentajes:** ¿por especialidad, por estudio o por médico? *(propuesta: regla por familia o
   especialidad con excepciones por médico)*. Carlos pasa la tabla actual de acuerdos para cargarla.
4. **ARS:** ¿el médico cobra su parte cuando paga la ARS? *(propuesta: sí, y la glosa le baja la base)*. ¿Qué médicos
   le facturan directo a la ARS?
5. **Comisión por referir pacientes:** *(propuesta: **no** se incluye)*. En medicina puede chocar con la ética médica y
   la ley; se agrega solo si Carlos lo confirma con su asesor.
6. **Máquina de ponche:** ¿marca y modelo de los relojes que tiene o va a comprar? *(propuesta: ZKTeco con
   PUSH/ADMS)*. Si no hay reloj, el ponche en línea basta.
7. **Ponche en línea:** ¿quién puede marcar desde el teléfono (todos, solo médicos, solo quien Carlos diga)? ¿Foto
   obligatoria? *(propuesta: geocerca obligatoria y foto opcional)*.
8. **Horas extra:** se pagan **solo con aprobación** del supervisor. *(propuesta)*
9. **Quién aprueba:** la nómina y las liquidaciones las aprueba quien tenga el permiso, y no puede ser quien calculó.
   *(propuesta)*
10. **Préstamos y avances a empleados y médicos:** sí, con cuotas y tope por quincena. *(propuesta)*
11. **Portal del empleado y del médico:** sí, con su usuario del CRM. *(propuesta)*
12. **Orden y fecha:** el de §7 o el que Carlos diga.

## 9 · Fuera de alcance (por ahora)
- Nómina pública o de zonas francas.
- Pagos en dólares.
- API directa con la TSS: no hay API pública; se genera el archivo para el SUIR+.
- Reconocimiento facial propio (la foto es evidencia, no se compara sola).
- Reclutamiento y selección (vacantes, candidatos): sería una fase aparte si Carlos la pide. La evaluación del desempeño queda como opcional en rrhh-2.

## Fuentes consultadas (27-nov-2026; se confirman en nom-0 con los documentos oficiales)
- DGII, ISR: https://dgii.gov.do/cicloContribuyente/obligacionesTributarias/principalesImpuestos/Paginas/impuestoSobreRenta.aspx
- DGII, Guía 11 · Retenciones del ISR: https://dgii.gov.do/publicacionesOficiales/bibliotecaVirtual/GuiasContribuyente/Impuestos y Contribuciones/2-Guia-11-Retenciones del Impuesto Sobre la Renta.pdf
- Ley 30-26, retención del 15 % a honorarios (fecha de inicio a confirmar en el Aviso 10-26): https://siemprealdia.co/republica-dominicana/impuestos/retencion-del-isr-en-servicios-profesionales/ · https://blog.alegra.com/republica-dominicana/retencion-a-servicios-tecnicos-independientes/ · https://www.deloitte.com/latam/es/services/tax/perspectives/do-3jul26-ley-tributaria-cambios-isr-itbis-fiscalidad.html
- Escala ISR 2026 y 2027: https://blog.alegra.com/republica-dominicana/retenciones-isr-de-nomina/ · https://revistamercado.do/money-invest/daily-news/nueva-escala-del-isr-desde-cuanto-pagaras-impuesto-sobre-la-renta-en-rd-a-partir-de-2027/
- TSS, Res. 01-2025 y topes 2026: https://www.tss.gob.do/assets/reso01-2025.pdf · https://presidencia.gob.do/noticias/tss-informa-nuevos-topes-de-cotizacion-del-regimen-contributivo-del-sdss
- Salario mínimo 2026: https://www.ey.com/es_ce/technical/tax/tax-alerts/republica-dominicana-salario-minimo-2026
- ARS, plazo de pago y glosas: https://www.dida.gob.do/noticias/dida-llama-a-las-ars-a-cumplir-con-el-pago-puntual-a-medicos-y-prestadores-de-salud/ · https://www.elcaribe.com.do/panorama/almuerzo-semanal/andeclip-cuestiona-la-intermediacion-de-las-ars-en-la-seguridad-social/
- Liquidación de honorarios en software clínico: https://www.nubimed.com/blog/liquidacion-doctores-gestion-de-una-clinica/ · https://medinetapp.com/soluciones/honorarios-medicos · https://gestionclinicas.com/
- Máquina de ponche (protocolo PUSH/ADMS de ZKTeco): https://cdn.tvc.mx/media/92189/General-Introduction-of-PUSH-SDK-Protocol.pdf · https://github.com/xeechaun/ZKTecoPushSDK
- Ponche en línea con geolocalización (referencia de funciones): https://www.geovictoria.com/es-do/
- Planilla de personal fijo DGT-3 (Ministerio de Trabajo): https://presidencia.gob.do/noticias/ministerio-de-trabajo-recuerda-empleadores-que-el-plazo-para-presentar-planilla-de · https://acento.com.do/economia/que-es-la-planilla-del-personal-fijo-dgt-3-que-exige-el-ministerio-de-trabajo-9605458.html
