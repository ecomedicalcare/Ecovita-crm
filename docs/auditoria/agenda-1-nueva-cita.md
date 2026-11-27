# ag-1 · Auditoría del modal «Nueva cita» (27-nov-2026)

Ronda ag-1 de `docs/plan-auditoria-agenda.md`. Carlos eligió las funciones §3.1, §3.4, §3.7, §3.8 y §3.9.

Auditaron `auditor-paridad` (contra el PHP: `includes/modal-agenda-cita.php`, `assets/js/agenda.js`, `api-agenda.php`) y
`auditor-flujos` (base, API e invariantes). Ninguno cambió archivos.

Captura del modal de hoy: se le mandó a Carlos. Tiene:
- paciente con búsqueda y campos libres;
- fecha, hora y médico con «Primer hueco libre» y los horarios del día;
- estudios con precio, descuento y médico;
- notas y opciones; total al pie.

## Resumen
| Función | PHP | Ecognia hoy | Qué falta |
|---|---|---|---|
| 3.1 Paciente nuevo | Campos en el modal y **aviso de duplicados** mientras se escribe | Campos en el modal; el alta y la regla de duplicados existen en Pacientes, pero el modal no los usa | Aviso de duplicados y «Usar este paciente» (**se perdió en la migración**); alta real de la ficha; lector de cédula; dígito verificador; sexo «Otro», edad y nacionalidad |
| 3.4 Seguro (ARS) | No existe (solo el texto del seguro en la historia clínica) | Igual; fin-9 sin empezar | Todo |
| 3.7 Sala o equipo | No existe | No existe | Todo; permiso propio para el sobrecupo |
| 3.8 Horario, feriados y primer hueco | Sí, con el motivo junto a la hora y 3 opciones | Sí, pero sin el motivo y con una sola opción | Ausencias del médico; motivo junto a la hora; las 2 opciones extra (**se perdieron**) |
| 3.9 Citas repetidas | No existe (solo en Tareas) | No existe | Todo |

## Hallazgos (todos pendientes)
| # | Sev. | Hallazgo | Evidencia | Arreglo propuesto |
|---|---|---|---|---|
| A1 | **Alta** | Dos citas en el mismo hueco del mismo médico: el choque es solo un SELECT, sin candado. Pasa con dos recepcionistas a la vez o con un doble envío. | `agenda/disponibilidad.ts:22-31`, `agenda/guardar.ts:74` | Candado por médico y día (`pg_advisory_xact_lock`) antes de `conflicto()` al crear y al mover; clave `uuid_cliente` única para el doble envío |
| A2 | **Alta** | El choque no mira el médico de cada estudio: una cita del médico A con un estudio del médico B no choca en la agenda de B | `disponibilidad.ts:26`, `cita_estudios.medico_id` | `conflicto()` también cruza `cita_estudios.medico_id` |
| A3 | **Alta** | Cobrar con el método «seguro» mete en la caja dinero que debe la ARS, y no queda cuenta por cobrar | `047-caja.sql:18`, `ventas/contab.ts:21` | Con fin-9: la cobertura es un crédito a la ARS, no un cobro de caja |
| A4 | Media | El servidor no revisa horario, feriado ni médico ausente al guardar: con la hora escrita a mano se agenda en un feriado | `guardar.ts`, `moverCita` (no llaman `ventana()`) | Revisar `ventana()` al guardar; saltarla solo con sobrecupo y su permiso |
| A5 | Media | «Agendar de todos modos» (sobrecupo) no pide permiso | `ModalCita.tsx:56-61`, `guardar.ts:75` | Permiso propio de Ecognia «Agendar sobrecupo» (como «Supervisar caja»; el PHP no se toca) |
| A6 | Media | El alta de paciente puede duplicar si dos lo crean a la vez: los duplicados se buscan fuera de la transacción | `pacientes/guardar.ts:54` | Buscar dentro de la transacción con candado por el documento |
| A7 | Media | Una cita sin ficha de paciente no aparece en el POS, que crea otra cita y otra factura para el mismo servicio | `ventas/posCita.ts:34` | Lo resuelve 3.1: el modal crea o vincula la ficha |
| A8 | Baja | Un médico con dos tramos el mismo día: el hueco del medio cuenta como libre. El tope de citas por día suma todos los médicos. `sistema.feriados` sobra (la buena es `dias_festivos`). | `disponibilidad.ts:44,50`, `009-agenda.sql:280` | Leer cada tramo; tope por médico; dejar la tabla de solo lectura |

## Propuesta por rondas (para que Carlos apruebe)
1. **ag-1a · Arreglos sin cambio visible:**
   - A1, A2, A4, A6 y A8;
   - A5 cambia algo visible: sin el permiso nuevo, «Agendar de todos modos» no aparece.

   Migración 068: `uuid_cliente` y el permiso.
2. **ag-1b · Paciente en el modal (3.1):**
   - aviso de duplicados con «Usar este paciente» y «No es la misma persona», y la pregunta antes de guardar (paridad);
   - el modal crea la ficha real al agendar (o al completar, como el PHP);
   - lector de cédula (el de Pacientes);
   - dígito verificador con su chip;
   - sexo «Otro», edad y nacionalidad sugerida.
3. **ag-1c · Horario (3.8) y salas o equipos (3.7):**
   - ausencias del médico (vacaciones, congreso);
   - motivo junto a la hora («feriado», «fuera de horario», «Horario disponible»);
   - las 3 opciones del primer hueco;
   - salas y equipos (el ítem pide su equipo) con choque por equipo.
4. **ag-1d · Citas repetidas (3.9):** cada N días o semanas hasta una fecha o N veces. Cada repetición es su propia cita
   (una cita = una factura); antes de crearlas se listan las que chocan; se cancela o mueve «esta» o «esta y las
   siguientes».
5. **3.4 Seguro (ARS):** es el núcleo de **fin-9**:
   - catálogo de ARS, seguro del paciente (ARS, plan, afiliado);
   - en la cita: ARS, autorización y cobertura (lo que paga el paciente y lo que paga la ARS);
   - y el arreglo A3.

   Se puede hacer como ronda propia de fin-9 o dejar para después.

Modelo de datos propuesto por `auditor-flujos` (a revisar en cada ronda): `finanzas.ars`, `clinico.paciente_seguros`,
`agenda.recursos`, `clinico.medico_ausencias`, `agenda.cita_series` y columnas nuevas en `agenda.citas` y
`agenda.cita_estudios`.

## Decisiones de Carlos (27-nov)
- **ag-1a:** sí, con el permiso propio «Agendar sobrecupo» (`puede_agendar_sobrecupo`, hereda de «Modificar la hora»; el PHP
  no se toca).
- **ARS:** ahora, como ronda de fin-9, después de ag-1a.
- **Orden:** ag-1a → fin-9 (ARS) → ag-1b → ag-1c → ag-1d.

## ag-1a · hecha (27-nov, migración 068)
- **A1:**
  - crear, editar y mover citas de un mismo día van de una en una (`candadoDia`, también en la reserva web);
  - el modal manda una clave por cita nueva (`uuid_cliente` único), y un doble envío devuelve la cita ya creada.
- **A2:** el choque mira el médico de la cita y el de cada estudio (`SQL_MEDS` en `agenda/disponibilidad.ts`); al mover,
  también los estudios con médico propio.
- **A4:** al guardar y al mover, el servidor revisa feriado, horario de la clínica, pausa, horario de cada médico y el tope
  del día (`revisarHorario`). Saltarlo es un sobrecupo.
- **A5:** el sobrecupo («Agendar de todos modos», también al arrastrar) pide «Agendar sobrecupo». Sin el permiso, el modal y
  el arrastre avisan y piden otro horario. «Deshacer» de un arrastre fuerza solo con el permiso.
- **A6:** el alta de paciente revisa otra vez los duplicados por documento dentro de la transacción, con el candado tomado.
- **A8:** el horario del médico se lee tramo por tramo: el hueco entre dos tramos ya no se ofrece ni se acepta.
  - Queda igual: el tope de citas del día sigue siendo de toda la clínica (es la configuración del día, no un error).
- `crypto.randomUUID` solo existe con HTTPS: la clave sale de `lib/uuid.ts`, compartido con el POS.
- **Probado por la API** con datos ficticios:
  - dos guardados a la vez en el mismo hueco: uno entra y el otro da choque;
  - doble envío con la misma clave: una sola cita;
  - estudio del médico 2 en una cita del médico 1: choca;
  - 12:30, entre los tramos del médico: fuera de horario;
  - feriado: rechazado;
  - sobrecupo sin el permiso: 403; con el permiso: se agenda;
  - mover a un hueco ocupado o a un feriado: rechazado;
  - horarios libres del médico sin el hueco de 12:00 a 14:00.
- Cuadre: C72 (informativa: citas que se pisan) y C73 (doble envío, debe dar 0).

## ag-1b · hecha (27-nov, sin migración)
**Decisión de Carlos (27-nov):** la ficha del paciente se crea **solo al cobrar** la cita, no al agendar.
- **Al agendar:**
  - aviso de duplicados en vivo (paridad con el PHP): «Usar este paciente» vincula su ficha; «No es la misma persona» lo
    descarta (el mismo documento no se puede descartar). Con el mismo documento, el servidor la vincula solo (como antes);
  - «Leer cédula»: el lector de Pacientes (se descarga solo al abrirlo);
  - chip del documento: «Cédula válida», «El dígito verificador no coincide» o «Pasaporte»; al salir se pone con guiones y
    se sugiere la nacionalidad «Dominicana» (lista de nacionalidades al escribir);
  - sexo «Otro» y la edad junto a «Nacimiento».
- **Al cobrar en la Agenda** (`agenda/fichaCobro.ts`), si la cita no tiene ficha:
  - con un posible duplicado por nombre, se pregunta: «Sí, usar este paciente» / «No, es otra persona» / «Volver»;
  - si no, se crea la ficha (PAC-AAAA-NNNNN, mismo alta que Pacientes: `insertarFicha`, con candado y revisión del
    documento) dentro de la transacción del cobro, con su seguro de la cita (fin-9a);
  - sin el permiso «Crear pacientes», se cobra y queda sin ficha (como hoy).
- **Probado por la API** con datos ficticios:
  - cobrar una cita sin ficha la crea (sexo «Otro», con su seguro);
  - otra cita con el mismo nombre: el cobro pregunta; con «usar este paciente» se vincula sin crear otra;
  - «No es la misma persona»: se crea su ficha;
  - cita nueva con la cédula de una ficha: se vincula sola al agendar.
- **Queda (A7, POS):** una cita sin cobrar y sin ficha sigue sin aparecer en el POS por paciente.

## ag-1c (parte 1) · hecha (27-nov, migración 070)
- **Ausencias del médico** (`clinico.medico_ausencias`): en su ficha, pestaña Horario, bloque «Ausencias» (desde, hasta,
  motivo; las cambia quien puede editar al médico). En esos días la Agenda no ofrece sus horarios, el primer hueco los salta
  y el servidor no acepta citas suyas (salvo sobrecupo con su permiso). Al guardarla se avisa cuántas citas tiene esos días.
- **Motivo junto a la hora** (paridad con el PHP): «Horario disponible», «Ese horario ya está ocupado», «Fuera del horario
  de atención o del médico», o el feriado o la ausencia del día.
- **Primer hueco libre con 3 opciones** (se habían perdido): el primero se elige solo y salen «Otras opciones» (otra del
  mismo día y la de otro día).
- «Cuándo» pasó a `agenda/cita/Horario.tsx`.
- Probado por la API: con la ausencia, el día no ofrece horarios («El médico no atiende ese día (Congreso…)»), el primer
  hueco la salta, recepción no puede editarlas (403) y quitarla devuelve los horarios.

## ag-1c (parte 2) · hecha (27-nov, migración 071)
**Decisión de Carlos:** la sala o el equipo se define **en el ítem**.
- `agenda.recursos` (sala o equipo, activo); `finanzas.items.recurso_id`; `agenda.cita_estudios.recurso_id` (la cita lo copia
  del ítem al guardar).
- **Configuraciones › Mi empresa › Horarios y feriados › Salas y equipos:** agregar, editar y apagar (se guarda al momento,
  con el permiso de Horarios). **Finanzas › Ítems:** «Sala o equipo que usa» en los servicios.
- **Choque:** dos citas que usan el mismo equipo a la misma hora chocan aunque sean de médicos distintos (al crear, editar y
  mover); el aviso dice «Sonógrafo 1 ya está ocupado a esa hora (…)». Los horarios libres y el primer hueco del modal ya
  descuentan la sala o el equipo de los estudios elegidos.
- Probado por la API: médico 1 y médico 2 con el mismo sonógrafo a las 10:00 → choque; un estudio sin equipo a esa hora →
  entra; los horarios libres con `recursos=1` marcan las 10:00 ocupadas.
- **Queda:** la reserva web no mira los equipos (solo médico y horario).

## ag-1d · hecha (27-nov, migración 072)
- **Repetir esta cita** (solo al crear): cada N días o semanas, N veces (con esta) o hasta una fecha; máximo 52 y un año.
  «Ver fechas» muestra cuáles están libres y cuáles chocan (médico, sala o equipo) o caen fuera de horario, feriado o ausencia.
- Cada repetición es **su propia cita** (una cita = una factura): `agenda.cita_series` solo las une (`serie_id`, `serie_n`).
  Se crean con el candado del día; las ocupadas no se crean y el aviso dice cuántas.
- **Detalle:** «Cita N de una serie repetida»; en «Más»: «Mover esta y las siguientes» (los mismos días de diferencia y la
  hora nueva; las que chocan no se mueven y se dicen) y «Cancelar esta y las siguientes» (solo pendientes o confirmadas,
  sin cobrar ni factura).
- Probado por la API: serie de 4 semanas con una fecha ocupada → 1 + 2 creadas y 1 omitida; mover a un martes (el médico
  no atiende) → ninguna se mueve; mover a otra hora del mismo lunes → 2 movidas; cancelar → 2 canceladas.
