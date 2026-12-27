# Propuesta del ponche (pon-1 a pon-4) · asistencia de los empleados

Estado: **aprobada por Carlos el 15-dic-2026** («apruebo todo lo recomendado», D1–D14). Plan: [`plan-nomina.md`](plan-nomina.md)
§3 y §3b. Antes: Nómina nom-0 a nom-9b (en `main`). El ponche no existía: solo el permiso `puede_gestionar_ponche`.

## 1. Lo que se investigó (15-dic-2026)
- **Sistemas de asistencia actuales** (Buk, GeoVictoria, Connecteam, Buddy Punch, Homebase, ADP):
  - la geocerca prueba *dónde* se marcó, no *quién*: se combina con foto, PIN propio o un solo teléfono por persona;
  - kiosco: tableta compartida con PIN o QR y foto;
  - se marca la salida y la vuelta del almuerzo, con los minutos reales;
  - redondear la hora es riesgoso: se cuenta el minuto exacto;
  - la marca olvidada la pide el empleado con motivo y la aprueba el supervisor; toda corrección queda en la bitácora y
    el reporte muestra el original junto al ajuste;
  - avisos de tardanza, ausencia y marca faltante; las incidencias pasan a la nómina solo aprobadas.
- **Ley dominicana** (Código de Trabajo, Ley 16-92; a confirmar en el texto oficial por `asesor-legal`, ver §4):
  - jornada de 8 h diarias y 44 semanales (art. 147);
  - horas extra por semana: de la 45 a la 68, 35 % más; pasada la 68, 100 % más (art. 203); tope de 80 por trimestre;
  - trabajo nocturno: al menos 15 % más (art. 204);
  - descanso semanal de al menos 36 horas seguidas.

## 2. Decisiones aprobadas
| # | Decisión | Ronda |
|---|---|---|
| D1 | Turno de cada empleado: fijo, rotativo o guardia de 12 o 24 h, que puede cruzar la medianoche, con su descanso semanal. Feriados y horario de los médicos salen de lo que ya usa la Agenda (no se cargan dos veces) | pon-1 |
| D2 | Tolerancia de entrada de 10 minutos, configurable en Parámetros | pon-1 |
| D3 | Cada sede con su ubicación y un radio de 150 m; fuera del radio no se marca desde el teléfono (geocerca obligatoria, foto opcional) | pon-1 |
| D4 | Todos los empleados pueden marcar desde un solo teléfono suyo; cambiar de teléfono lo aprueba RR. HH. | pon-2 |
| D5 | Kiosco en recepción: PIN de 6 dígitos y foto; la foto es privada | pon-2 |
| D6 | Sin internet: la marca se guarda con su hora, sube al volver (hasta 72 h) y queda «fuera de línea» para revisión | pon-2 |
| D7 | Pestaña «Ponche» en Nómina (Hoy, Marcas, Horarios) y botón «Ponchar» en el inicio de cada empleado | pon-1/pon-2 |
| D8 | Marcas inmutables: hora del servidor, se descarta la repetida en 2 minutos, nadie borra; se corrige con un ajuste con motivo que aprueba el supervisor | pon-2 |
| D9 | Almuerzo: se marca la salida y la vuelta, minutos reales, sin redondeo | pon-1 (turno) · pon-2 (marca) |
| D10 | Horas extra según la ley: por semana, 35 % hasta la hora 68 y 100 % después; aviso al acercarse a 80 por trimestre; a la nómina solo aprobadas | pon-4 |
| D11 | Trabajo nocturno con 15 % de recargo, con el horario que confirme el Código | pon-1 (parámetro) · pon-4 (cálculo) |
| D12 | Marca olvidada: el empleado la pide desde su teléfono con motivo, el supervisor la aprueba y queda junto a la original | pon-2 |
| D13 | Avisos al supervisor de tardanzas, ausencias y marcas faltantes | pon-4 |
| D14 | Antes de calcular la quincena, RR. HH. revisa y cierra la asistencia (como los frenos de cierre de Nómina) | pon-4 |

## 3. Orden
1. **pon-1 · Horarios:** turnos y su asignación, descanso, almuerzo, tolerancia, horario nocturno, sedes con geocerca;
   pestaña «Ponche» › Horarios. Sin marcas todavía.
2. **pon-2 · Marcar:** se divide en **pon-2a** (hecha: teléfono vinculado con geocerca y foto opcional, sin conexión,
   marcas inmutables, pedido de corrección; Ponche › Hoy y › Marcas; botón «Ponchar») y **pon-2b** (hecha: kiosco con PIN y
   foto, con el permiso nuevo «Kiosco de ponche» que eligió Carlos el 16-dic-2026).
3. **pon-4 · Reglas y tablero:** tardanzas, ausencias, horas extra y nocturnas → novedades con aprobación; avisos; cierre
   de la asistencia antes de la quincena; «Quién está» y la llegada del médico en la Agenda.
4. **pon-3 · Relojes de ponche (genérico):** cualquier marca y modelo, configurado en Ecognia (propuesta en §6).

## 4. Pendiente de confirmar
`asesor-legal` (15-dic-2026) no pudo abrir los PDF oficiales (`transparencia.mt.gob.do` y NATLEX están bloqueados en la
red de la sesión); según fuentes secundarias, **por confirmar con el texto oficial antes de pon-4**:
- nocturna de 9:00 p. m. a 7:00 a. m.; la mixta con más de 3 h nocturnas cuenta como nocturna (art. 149);
- horas extra por semana: 35 % de la 45 a la 68 y 100 % pasada la 68 (art. 203); el tope de 80 por trimestre, sin
  artículo confirmado; el reglamento 258-93 (art. 26) pide avisar las horas extra a Trabajo;
- nocturno con 15 % (art. 204), sin confirmar si se suma al de horas extra;
- descanso semanal de 36 h (art. 163); feriado trabajado con 100 % (art. 205); día de descanso trabajado, sin confirmar;
- almuerzo de al menos 1 h tras 4 h seguidas (o 1 h 30 tras 5), no pagado (art. 157);
- la reforma del Código no es ley a dic-2026 (proyecto en el Senado desde ago-2026).

Por eso **todos los porcentajes, horarios y topes son parámetros** (`nomina.ponche_config`), no valores fijos en el código.
- Modelo del reloj: ya no hace falta. Carlos (16-dic-2026) pidió que funcione con cualquier marca (§6).

## 5. Propuesta de pon-4 · Asistencia, horas extra y cierre (16-dic-2026, por aprobar)
Lo que ya está aprobado (D10, D11, D13, D14) llevado a reglas concretas. Las marcas nunca se tocan: pon-4 solo **lee**
las marcas y los turnos, calcula y propone novedades que siguen la aprobación normal de Nómina. Se divide en dos partes:
**pon-4a** (cálculo, cierre y novedades) y **pon-4b** (avisos, la Agenda y el reporte).

| # | Decisión propuesta (recomendada) | Parte |
|---|---|---|
| A1 | **Día de trabajo:** cada jornada se arma con sus marcas (entrada → salida, menos el almuerzo real). Una jornada que cruza la medianoche cuenta para el día en que empezó. Se calcula sola cuando termina el turno, más 4 horas. | 4a |
| A2 | **Tardanza:** los minutos después de la entrada más la tolerancia. Se registra y avisa, pero **no se descuenta sola**. El parámetro «Descontar tardanzas» queda apagado por defecto. | 4a |
| A3 | **Falta:** un día de turno sin marcas, sin ausencia aprobada (vacaciones, licencia) y sin feriado. Propone la novedad «Día no trabajado» (salario diario = mensual ÷ 23.83), **pendiente** de aprobación, nunca automática. | 4a |
| A4 | **Jornada incompleta:** entrada sin salida, o almuerzo sin regreso. No se calcula hasta que se corrija (la persona pide la corrección, D12), y frena el cierre. | 4a |
| A5 | **Horas extra (D10):** se cuentan por semana (lunes a domingo) las horas trabajadas por encima de la jornada semanal (44). Hasta la hora 68 van al 35 % y después al 100 %. Valor de la hora = salario diario ÷ 8. Minutos reales, sin redondeo, en horas con 2 decimales. Salen como novedades «Horas extra 35 %» y «Horas extra 100 %» (cantidad × tarifa), pendientes de aprobación. | 4a |
| A6 | **Nocturno (D11):** las horas dentro del horario nocturno llevan el recargo (15 %) sobre la hora normal. Si son extra, el recargo se calcula aparte, **sin multiplicarse** con el de horas extra (por confirmar en el art. 204). Novedad «Recargo nocturno». | 4a |
| A7 | **Feriado y día de descanso trabajados:** las horas llevan el 100 % (feriado, art. 205). El descanso semanal trabajado va con el mismo parámetro, también por confirmar. Novedad «Feriado trabajado». | 4a |
| A8 | **Tope trimestral:** al llegar al 80 % (64 h) y a las 80 h extra del trimestre sale un aviso en Ponche › Hoy y en el cierre. **No bloquea:** la ley pide avisar a Trabajo, y esa decisión queda en RR. HH. | 4a |
| A9 | **Cierre de la asistencia (D14):** nueva vista «Cierre» en Ponche, por quincena, con una fila por persona: días trabajados, tardanzas, faltas, extra 35/100, nocturnas, feriado y pendientes. No se cierra con jornadas incompletas, correcciones pendientes o marcas sin internet sin revisar. Al cerrar se crean las novedades pendientes. Calcular la quincena **se frena** mientras la asistencia de quien tiene turno no esté cerrada. Reabrir pide motivo y quita solo las novedades que aún no se aprobaron. La cierra quien tiene `puede_gestionar_ponche`. | 4a |
| A10 | **Quién cuenta:** solo los empleados con turno asignado. El médico sin turno (horario de la Agenda) y los honorarios no generan extra ni faltas. | 4a |
| A11 | **Avisos (D13):** en la campana de Ecognia, a quien gestiona el ponche: una tardanza 30 min después de la entrada esperada, la falta al terminar el turno y las jornadas incompletas al día siguiente. Una sola vez por persona y día. **Sin** correo ni WhatsApp por ahora. | 4b |
| A12 | **La Agenda y el reporte:** en la columna del médico que también es empleado, «En el centro desde las 8:05» cuando ya marcó. Además, el reporte CSV de la asistencia del período, que queda en la bitácora. | 4b |

**Antes de pon-4a hay que confirmar** con el texto oficial del Código los puntos de §4. Todo se deja como parámetro:
si el artículo dice otra cosa, se cambia en Parámetros › Reglas del ponche sin tocar código.

## 6. pon-3 · Relojes de ponche de cualquier marca (16-dic-2026, aprobada por Carlos: «Apruebo lo recomendado pon-3»)
Carlos (16-dic-2026): «el modelo debe ser algo genérico para cualquier tipo de modelo que el centro consiga». Por eso
Ecognia no se ata a un modelo. Se ata a **cómo** entrega las marcas el reloj. Casi todos los relojes del mercado usan una
de estas cuatro formas:

| Forma | Quién la usa | Cómo llega la marca |
|---|---|---|
| **Envío en vivo «ADMS / iclock»** | ZKTeco (todas sus líneas con «Cloud Server» o ADMS) y las marcas que usan su firmware: Anviz, Granding, Hysoon, Timmy, Realand y otras | El reloj llama a Ecognia por internet (`/iclock/cdata`) cada vez que alguien marca. No hace falta una computadora en el centro. |
| **Envío en vivo «eventos HTTP»** | Hikvision, Dahua, Suprema y otros con «HTTP listening» o webhook | El reloj manda cada marca como JSON a una dirección de Ecognia con una llave. |
| **Archivo** | Cualquier reloj, aunque no tenga red (memoria USB o programa del fabricante) | Se sube el TXT, CSV o Excel en Ponche › Relojes, y se eligen las columnas una sola vez por reloj. |
| **API genérica** | Lo que venga después, o un programa intermedio | `POST /api/reloj/marcas` con la llave del reloj y una lista de marcas. |

| # | Decisión propuesta (recomendada) |
|---|---|
| R1 | **Relojes en Configuración:** en Parámetros › Ponche › «Relojes», cada reloj se agrega con su nombre, sede, forma de conexión (las cuatro de arriba), número de serie (si lo tiene) y zona horaria. Ecognia genera la **llave** y muestra, con «Copiar», la dirección y los datos que se escriben en el reloj. La marca y el modelo se anotan, pero solo como dato: no cambian nada. |
| R2 | **Quién es quién:** cada empleado tiene su «código en el reloj» (el número con el que lo registraron en el aparato). Por defecto es el mismo para todos los relojes; si un reloj usa otro número, se cambia por reloj. Un código desconocido no se pierde: queda en «Marcas sin dueño» para asignarlo después. |
| R3 | **Tipo de marca:** si el reloj dice entrada, salida, almuerzo o regreso (la tecla que se toca), se respeta. Si no lo dice (lo normal), Ecognia lo deduce con el turno y la marca anterior, como ya hace el ponche. Dos marcas de la misma persona en menos de **2 minutos** (parámetro) cuentan como una. |
| R4 | **Marcas iguales que las demás:** entran a `nomina.marcas` con `origen = 'reloj'`, inmutables, y pasan por todo lo de pon-4 (tardanzas, extra, cierre, avisos, Agenda). La hora es la **del reloj** (es la hora real del dedo); si se aleja más de 5 min de la del servidor al llegar en vivo, la marca queda para revisar como las de sin internet. |
| R5 | **Sin duplicados:** una marca con la misma persona, el mismo reloj y la misma hora no se guarda dos veces. Así se puede reenviar o volver a subir el mismo archivo sin miedo. |
| R6 | **Seguridad:** cada reloj tiene su llave (se guarda solo su huella SHA-256) y solo puede marcar en su sede. Un reloj desconocido o desactivado se rechaza y se anota en la bitácora. Los relojes no reciben datos de nadie: Ecognia nunca manda nombres, huellas ni fotos al aparato. Las huellas dactilares y las caras **se quedan en el reloj**, nunca en Ecognia. |
| R7 | **Estado del reloj:** en «Relojes» se ve la última vez que habló, cuántas marcas mandó hoy y si su hora está desfasada. Si un reloj en vivo no habla en 2 horas dentro del horario, sale un aviso en la campana. |
| R8 | **Permisos:** agregar o cambiar relojes y subir archivos con `puede_gestionar_ponche`. Las direcciones del reloj no usan sesión de usuario: solo la llave del reloj. |
| R9 | **Prueba sin aparato:** se prueba simulando un ZKTeco por ADMS, un Hikvision por eventos HTTP y un archivo de ejemplo, con datos ficticios. Cuando el centro compre el reloj, solo se agrega en «Relojes». |
| R10 | **Partes:** **pon-3a** relojes, códigos, API genérica, archivo y ADMS (ZKTeco y compatibles); **pon-3b** eventos HTTP (Hikvision y otros) y el aviso de reloj callado. |

**Lo que queda fuera:** dar de alta personas o huellas en el reloj desde Ecognia (se hace en el propio aparato) y abrir
puertas. Si un día se quiere, es otra ronda.

**Nota para la compra:** que el reloj diga en su ficha «ADMS», «Cloud Server», «Push» o «HTTP event»; con eso marca
en vivo. Si no lo dice, igual sirve con el archivo.

## 7. pon-5 · Enlace de la tableta y ubicación del teléfono (27-dic-2026, aprobada por Carlos: «Hacer las dos cosas»)
- **Enlace por sede, sin sesión:** Nómina › Ponche › «Enlace para la tableta» (`puede_gestionar_ponche`) crea
  `/tableta-ponche#k=<llave>` y su QR. Se ve una sola vez; la base guarda solo la huella SHA-256 (`nomina.tabletas_ponche`,
  migración 167). Una sede tiene un enlace vigente: cambiarlo o quitarlo deja fuera a la tableta anterior.
- **Qué puede esa llave:** ver los nombres de quienes tienen PIN en esa sede y marcar con PIN y foto (`origen = 'kiosco'`, sin
  usuario). Nada más de Ecognia. Va en la cabecera `x-tableta-llave`, nunca en la dirección que ve el servidor.
- **Teléfono:** la cabecera `Permissions-Policy` traía `geolocation=()` y el navegador negaba la ubicación antes de
  preguntar; ahora es `geolocation=(self)`.
- `/kiosco-ponche` (con sesión) sigue igual y usa la misma pieza (`ponchar/kiosco/Kiosco.tsx`).
- Pruebas: `apps/api/test/ponche-tabletas.test.ts` y `e2e/flujos/70-ponche-tableta.spec.ts`.
