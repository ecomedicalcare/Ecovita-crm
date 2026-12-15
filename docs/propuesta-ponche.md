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
2. **pon-2 · Marcar:** teléfono vinculado (PWA) con geocerca y foto opcional, kiosco con PIN, sin conexión, marcas
   inmutables, pedido de corrección; Ponche › Hoy y › Marcas; botón «Ponchar».
3. **pon-4 · Reglas y tablero:** tardanzas, ausencias, horas extra y nocturnas → novedades con aprobación; avisos; cierre
   de la asistencia antes de la quincena; «Quién está» y la llegada del médico en la Agenda.
4. **pon-3 · Reloj ZKTeco (PUSH/ADMS):** cuando Carlos diga el modelo del reloj.

## 4. Pendiente de confirmar
- Horario exacto de la jornada nocturna y la mixta, recargo por trabajar en el descanso semanal o en feriado, descanso
  intermedio y registro obligatorio: `asesor-legal` en el texto oficial del Código (antes de pon-4).
- Modelo del reloj (antes de pon-3).
