# Plan: Consultorio del médico y panel por usuario (con-1 … con-8)

**Estado:** decidido D2–D6 (Carlos, 7-dic-2026); falta confirmar el nombre (D1). Se construye solo lo que Carlos apruebe, ronda por ronda, con capturas de
antes y después. Ecognia no se relaciona con el CRM PHP: todo se diseña aquí con el kit.

## 1. Lo que pidió Carlos
- El panel de cada usuario muestra **solo las tarjetas que el superadmin le otorgue** y, además, **lo que tiene que ver
  con su trabajo**. Un médico ve sus consultas, sus evaluaciones, sus pacientes agendados y su agenda.
- El médico trabaja en un solo lugar, como el «Consultorio médico» de Kontab:
  - una lista con lo pendiente (por atender, seguimientos…);
  - una pantalla de consulta con la ficha del paciente, la consulta y su historial;
  - desde ahí emite recetas, indicaciones, certificado médico, licencia médica, constancia de asistencia y referimiento,
    con el modal de cada módulo.
- Hay que reacomodar Historia clínica para un mejor flujo, usando el módulo Médicos como puente.

## 2. Cómo está hoy (lo revisado en el código)
| Pieza | Dónde | Qué hace |
|---|---|---|
| Panel por perfil | `packages/shared/src/dashboard.ts` (`PERFILES_DASH`) | 5 perfiles por rol: general, médico («Mi consulta»), contabilidad, recepción y enfermería. El perfil **solo cambia el orden**; los datos los deciden los permisos. |
| Panel por usuario | Usuarios › «Panel principal» (`ModalPanel.tsx`) | El superadmin fija la vista de un usuario y si puede personalizarla. **No elige tarjetas.** |
| «Mi panel» | `inicio/MiPanel.tsx` | Cada usuario ordena, oculta y fija secciones y módulos. |
| «Mías» | `DatosDash.mios` | El médico puede ver solo sus citas de Hoy. Es opcional: el resto de las cifras son del centro. |
| Atención de hoy | Historia clínica (`PaginaHistoria`) | Citas del día con atender, continuar y ver. |
| Mi día | Médicos › ficha › `Hoy.tsx` | Citas de hoy, borradores por cerrar, controles, documentos por firmar y 12 meses. |
| Consulta | Historia › expediente › `ModalConsulta` (3 pasos) | Modal sobre el expediente, con signos, examen, CIE-10, plan y medicación. |
| Documentos | Expediente › pestaña Documentos | Botones que abren Recetas/Órdenes (`docmed/emitir`) y Certificados (`certificados/modal`). |
| Sala | Agenda | Estados visibles: En sala y En atención (de la hora de llegada y la de atención). |
| Médico ↔ usuario | `clinico.medicos.usuario_id` (`medicoDe`) | Ya se sabe qué médico es cada usuario. |

**El problema:** el trabajo del médico está repartido en **tres lugares** (Agenda, Historia clínica y Médicos › Mi día),
y la consulta es un modal encima del expediente. Faltan **licencia médica** y **constancia de asistencia**: hoy solo
existen el certificado médico y la indicación de reposo. En el panel, el perfil médico todavía trae secciones del centro
(Pulso, e-CF, Explorar, mapa de calor), en otro orden.

## 3. Cómo lo hacen los sistemas clínicos (investigación)
- **Lista de pacientes por estado** (NextGen Patient Tracker, Kipu): la lista del día se divide en esperando, en
  consulta y terminado. «Iniciar» pasa al paciente a «en consulta» y se ve el tiempo de espera.
- **Notas en curso** (Practice EHR): una sección aparte con las consultas abiertas que falta cerrar.
- **Panel del médico con bandeja de pendientes** (AdvancedMD): el día, las prioridades y lo que hay que revisar o
  firmar, todo en un mismo lugar.
- **Tarjetas por rol en 2 capas** (OpenEMR, «Dashboard Context Manager»):
  - el administrador define qué tarjetas ve cada rol o usuario;
  - el usuario solo ordena u oculta lo que se le dio.

Fuentes: [NextGen Patient Tracker](https://www.community.nextgen.com/mtknowledge/articles/Knowledge/Patient-Tracker),
[Practice EHR](https://phase1-docs.vercel.app/home.html),
[Kipu patient queues](https://kipuhealth.zendesk.com/hc/en-us/articles/10395996499483-Working-with-Patient-Queues),
[AdvancedMD physician dashboard](https://www.advancedmd.com/?p=148627),
[OpenEMR Dashboard Context Manager](https://www.open-emr.org/wiki/index.php/OpenEMR_7_The_Dashboard_Context_Manager).

## 4. Propuesta

### 4.1 Tres capas para el panel
1. **Permisos** (`puede_*`, como hoy): qué datos existen para el usuario. Nunca se salta.
2. **Tarjetas otorgadas** (nuevo, solo el superadmin): en Usuarios › «Panel principal», además de la vista, una lista de
   tarjetas para marcar. Solo se ofrecen las que sus permisos permiten. Vacía = las del perfil.
3. **Mi panel** (como hoy): el usuario ordena y oculta lo que se le otorgó. No puede agregar nada más.

Además, el superadmin define **una vez** las tarjetas de cada perfil en Configuraciones › Usuarios › Paneles por rol, y
cada usuario las hereda. Lo que se marca en un usuario pisa lo del perfil.

### 4.2 Alcance «lo mío»
El perfil médico filtra **siempre** por su `medico_id`: sus citas, sus consultas, sus pacientes, sus seguimientos y sus
documentos por firmar. El interruptor «Mías» queda solo para el admin.

En lo clínico, el médico ve el **expediente completo** del paciente que atiende, también lo que escribieron otros médicos,
porque lo necesita para atender bien. Las notas privadas ajenas no se ven nunca, igual que hoy.

### 4.3 Tarjetas por perfil (borrador)
| Perfil | Tarjetas |
|---|---|
| Médico | Por atender hoy · En consulta (borradores) · Seguimientos próximos y vencidos · Por firmar · Mi agenda de los próximos días · Mis cifras (consultas de la semana y del mes, diagnósticos frecuentes) |
| Recepción | Llegadas y sala de espera · Por cobrar antes de atender (fin-13) · Confirmar las citas de mañana · Riesgo de no venir · Tareas |
| Enfermería | Como hoy (el triaje queda en duda, D5) |
| Contabilidad y general | Igual que hoy |

### 4.4 Módulo «Consultorio» (`/consultorio`)
Es el lugar de trabajo del médico y **reemplaza** la «Atención de hoy» de Historia clínica y el «Mi día» de Médicos: los
dos pasan a enlazar aquí. No crea tablas nuevas: usa la cita (Agenda), la consulta (Historia) y los documentos de cada
módulo.

**A. Bandeja**
- **Pestañas** (`PestanasGoo`):
  - **Por atender**: hoy, en sala y confirmadas, por orden de llegada, con el tiempo de espera y la marca «Sin pagar» de
    fin-13.
  - **En consulta**: borradores abiertos.
  - **Seguimiento**: controles próximos y vencidos, con llamar.
  - **Finalizadas**: las de hoy.
- **Filtros:** fecha, y médico solo para el admin.
- **Atender siguiente:** botón principal, que también responde a Enter.
- **Lista:** con la tabla de Órdenes (`.ck-lista` + `.ck-filas`).

**B. Pantalla de consulta** (`/consultorio/:consulta`), una página, no un modal:
- **Cabecera:** paciente, estado, Guardar y «Finalizar consulta».
- **Columna izquierda, ficha del paciente:** alergias a la vista, tipo de sangre, crónicas, medicación, antecedentes y
  notas clínicas, editables con su permiso.
- **Centro, la consulta:**
  - motivo, signos vitales (si enfermería los tomó, ya vienen llenos), examen físico, diagnóstico con CIE-10, plan,
    notas y fecha de seguimiento;
  - debajo, los bloques **Recetas**, **Análisis y estudios** y **Certificados y referimientos de esta consulta**.
- **Columna derecha, historial:** consultas previas, análisis y estudios (PACS), en pestañas.
- **En el celular:** las tres columnas se apilan, con la ficha plegable arriba.
- **Finalizar consulta:**
  - cierra la consulta y marca la cita como completada;
  - pasa al paciente a Finalizadas y ofrece atender al siguiente;
  - con fin-13, firmar y entregar informes sigue la regla aprobada.

**C. Documentos desde la consulta** (con el modal de cada módulo, sin pantallas nuevas)

Cada documento sale ya ligado a la consulta y al paciente, con el diagnóstico copiado.

| Documento | Modal |
|---|---|
| Receta | `docmed/emitir` (Receta) |
| Indicación, análisis y estudios | `docmed/emitir` (Indicación) |
| Referimiento | `docmed/emitir` (Interconsulta) |
| Certificado médico | `certificados/modal` |
| **Licencia médica** (nuevo) | Plantilla nueva de Certificados: dirigido a, texto, diagnóstico, reposo desde, hasta y días calculados |
| **Constancia de asistencia** (nuevo) | Plantilla nueva de Certificados: dirigido a, texto, llegó, salió y motivo (la hora de llegada sale de la Agenda) |

Cada modal tiene Guardar y «Guardar e imprimir» (al papel configurado), igual que los demás impresos.

### 4.5 Historia clínica después del cambio
Historia queda como el **archivo**: buscar paciente, ver el expediente completo, PDF, comparar, adendas y vacunas.
- La consulta nueva o en curso se abre en Consultorio.
- El modal de 3 pasos se retira cuando la pantalla de consulta esté lista, para que no haya dos formas de hacer lo mismo.
- Médicos › ficha › «Mi día» muestra un resumen con «Abrir consultorio».
- Agenda › «Atender» abre Consultorio.

### 4.6 Menú del médico
Inicio («Mi consulta»), Consultorio, Agenda (la suya), Pacientes, Historia clínica y Documentos. Lo demás se oculta por
permisos, como hoy.

## 5. Seguridad
- **Endpoints nuevos** con `conAuth`:
  - `puede_ver_consultorio` y `puede_atender_consultorio`;
  - la API filtra por el `medico_id` del usuario conectado, y solo el admin pasa otro médico;
  - el acceso por URL directa a la consulta de otro médico da 403.
- **Bitácora:** abrir la consulta, finalizarla, cada documento emitido e imprimir.
- **Privacidad:** las notas privadas, las firmas y los archivos clínicos siguen las reglas de `docs/seguridad.md`; nada
  del paciente va en la URL fuera del id.

## 6. Rondas
| Ronda | Qué |
|---|---|
| con-1 ✅ (24-dic-2026: versión B, «Consultorio») | Maqueta en `/consultorio` (solo superadmin, fuera del menú, datos ficticios) para aprobar: capturas de la bandeja y de la pantalla de consulta, en celular, tablet y escritorio |
| con-2 ✅ (PR #556) | Bandeja (4 pestañas, atender siguiente, estados de la Agenda) |
| con-3 ✅ (PR #556) | Pantalla de consulta (ficha, consulta, historial, guardar y finalizar) |
| con-4 ✅ (25-dic-2026, PR #562) | Documentos desde la consulta, más las plantillas Licencia médica y Constancia de asistencia. El estilo viejo de las ventanas de Receta y Certificado queda para la ronda twm-docmed-emitir (exención escrita de Carlos, 25-dic-2026) |
| con-5 ✅ (25-dic-2026, PR #564) | Panel del médico con «lo mío» siempre y sus seis tarjetas: por atender, en consulta, seguimientos, por firmar, mi agenda (7 días) y mis cifras |
| con-6 ✅ (25-dic-2026, PR #570) | Tarjetas otorgadas por el superadmin en «Panel principal» de cada usuario y, por perfil, en Gestión de usuarios › «Paneles por perfil» (los roles de las cuentas no dicen el oficio; por eso va por perfil). Quien tiene ficha de médico cae solo en «Mi consulta» |
| con-7 ✅ (25-dic-2026) | Panel de Recepción con sus cinco tarjetas: llegadas y sala, por cobrar antes de atender, confirmar las citas de mañana, riesgo de no venir y tareas (el triaje de Enfermería queda en duda, D5) |
| con-8 | (la lleva fcu-2 de `plan-flujo-clinico-unico.md`) Historia como archivo, enlaces desde Agenda y Médicos, retiro del modal de 3 pasos, menú del médico |

## 7. Decisiones de Carlos (7-dic-2026)
- [x] **D1.** Nombre del módulo: «Consultorio». Al ver la maqueta Carlos dijo «Procede» (24-dic-2026) con la recomendación:
  ese nombre y la versión (b) de D2, una sola página.
- [x] **D2.** **En con-1 se le muestran a Carlos las dos propuestas** de la pantalla de consulta, con capturas en
  celular, tablet y escritorio: (a) los 3 pasos de hoy (motivo y signos · examen y diagnóstico · plan y receta) y
  (b) una sola página con scroll, donde cada paso es una sección y la consulta anterior pasa a la columna del historial.
  Carlos elige la que se vea mejor. En las dos no se pierde ningún campo de hoy.
- [x] **D3.** Sí: en sus listas el médico ve solo lo suyo; del paciente que atiende ve el expediente completo, **sin las
  notas privadas de otros médicos**.
- [x] **D4.** Solo el médico emite la constancia de asistencia (y todos los documentos de la consulta).
- [x] **D5.** En duda: el triaje de Enfermería necesitaría sus propios módulos. **Mientras tanto el médico lo hace todo**
  (signos incluidos). Se quita de con-7 el triaje; el panel de Enfermería queda como hoy.
- [x] **D6.** Sí: el superadmin marca, por usuario, qué tarjetas ve en su panel (dentro de lo que sus permisos permiten),
  además de lo que trae el perfil de su rol (§4.1).
- [x] **D7.** Sí (25-dic-2026): se reemplaza. Al recetar de nuevo un medicamento que el paciente ya toma, la nueva reemplaza a la
  anterior, que pasa al historial con el motivo «Cambio de medicamento».
- [x] **D8.** La licencia médica y la constancia de asistencia **van incluidas en la consulta**: no generan cobro. El
  certificado médico sigue como está (25-dic-2026).
