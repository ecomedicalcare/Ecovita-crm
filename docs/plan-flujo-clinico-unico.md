# Plan: flujo clínico sin duplicados (fcu-1 … fcu-6)

**Estado:** aprobado por Carlos el 25-dic-2026 (N1–N4 «Sí, las 4»). Propuesta completa con fuentes y hallazgos:
[Claude Doc «Flujo clínico sin duplicados»](https://claude.ai/artifact/XxqrvwSv5ExYJZsL8bByqy). Amplía
`docs/plan-flujo-clinico.md` (F1–F5) y `docs/plan-consultorio.md` (con-1 … con-8); si chocan, manda este plan.

## Idea
Un expediente por paciente (Historia clínica), una sola **atención** donde el médico trabaja y firma (Consultorio), y los
documentos salen de esa atención. Los demás módulos son vistas y listas de lo mismo, no copias.

## Lo repetido que se quita (revisado en main, 25-dic-2026)
| # | Qué | Dónde hoy |
|---|---|---|
| R1 | Dónde se atiende | Consultorio, Historia (modal de 3 pasos y «Atención de hoy»), Médicos › ficha (Hoy, Consultas, Pacientes, Evolución) |
| R2 | El control | Tipos «Control» y «Seguimiento» de Historia y Notas de evolución |
| R3 | Signos vitales | 4 tablas (`hc_signos_vitales`, `evaluaciones.sv_*`, `notas_evolucion.ta_*`, `certificados.sv_*`), 3 tablas de rangos (`historia.ts`, `notas-evolucion.ts`, `evaluacion-motor.ts`), 6 pantallas |
| R4 | Antecedentes, alergias, vacunas, medicación | La evaluación no lee la Historia; al firmar la copia (`evaluaciones/hc/prellenar.ts`) |
| R5 | Resumen clínico | Cabecera y Resumen de Historia, panel de la consulta, ficha del Consultorio |
| R6 | Línea de tiempo | Historia, Pacientes, Evaluación, Notas y Médicos (5 piezas) |
| R7 | Aptitud | Evaluación y certificados «laboral» y «aptitud física» |
| R8 | Motor de documentos | Hoja PDF, validar QR, envío, numeración y papelera en Certificados, Recetas y órdenes, Evaluación, Notas y Médico-legales |

## Decisiones de Carlos (25-dic-2026)
- [x] **N1.** La nota de evolución es la atención tipo «Control» del Consultorio, en formato SOAP. El módulo Notas queda
  para la lista, el episodio, el PDF, el ZIP y el CSV; «Nueva nota» abre el Consultorio. Las notas existentes no cambian.
- [x] **N2.** La evaluación médica se atiende en el Consultorio con su plantilla de 15 secciones y llega llena con lo que
  la Historia ya sabe. Su módulo queda para empresas, vigencias, envíos y ZIP.
- [x] **N3.** El certificado laboral o de aptitud física toma la aptitud de la evaluación cuando la hay (no se teclea de nuevo).
- [x] **N4.** Médicos queda como directorio y ajustes del médico (perfil, horario, ausencias, firma y sello, ARS,
  honorarios, ficha PDF); «Mi día», Consultas, Pacientes y Evolución pasan a un resumen con «Abrir consultorio».
- [x] **N5.** La presión arterial se califica con ACC/AHA 2017 en todo Ecognia: normal < 120/80, elevada 120–129,
  hipertensión grado 1 desde 130/80 (Carlos, 25-dic-2026). Tabla única: `packages/shared/src/signos-vitales.ts`.

## Rondas (una a la vez, cada una con su PR; nada firmado cambia y no se borra ningún dato)
| Ronda | Qué |
|---|---|
| fcu-1 | Piezas comunes sin tocar datos: signos vitales (una pieza y un solo juego de rangos en shared, configurable), resumen clínico y línea de tiempo, usadas por Historia, Consultorio, Evaluación, Notas, Pacientes y Médicos |
| fcu-2 | con-8: retirar el modal de 3 pasos y «Atención de hoy»; Médicos › ficha según N4; Agenda › Atender abre el Consultorio |
| fcu-3 | N2 y N3: la evaluación lee la Historia al abrir y escribe en la misma ficha al firmar; tipo «Evaluación ocupacional» en el Consultorio; certificado con la aptitud de la evaluación |
| fcu-4 | N1: tipo «Control» con SOAP en el Consultorio; la lista de Notas la muestra; los tipos «Control» y «Seguimiento» de Historia se unen a él |
| fcu-5 | Signos en un solo lugar: primero una vista de PostgreSQL que une las 4 tablas para leer; después una tabla única para escribir (migración nueva) |
| fcu-6 | Un solo motor de documentos clínicos: una página de validar QR y un envío, conservando el diseño de cada hoja |

## Avance
- **fcu-1a (25-dic-2026):** Historia, Consultorio, Notas y el PDF del expediente califican los signos con la tabla única
  (`signos-vitales.ts`): `SIGNOS` de historia.ts y `VITALES` de notas-evolucion.ts quedan como etiquetas y sacan sus cifras
  de ella, y la copia local del PDF (`pacientes/impresion/hc-catalogos.ts`) desaparece. Cambios que se ven: la presión de
  120 a 139 ya no sale «normal» en Historia, la temperatura normal llega a 37.2 °C y la glucemia normal a 99 mg/dL (en
  ayunas); los textos dicen «Hipertensión» sin abreviar (§6.1 del reglamento). Lo aceptado se amplía al rango más ancho de
  las tablas viejas. Evaluación conserva sus umbrales editables, que ya coinciden con ACC/AHA en los grados.
- **fcu-1b (25-dic-2026):** pieza del kit `kit/SignosVitales.tsx` (lee con `leerSv()` de shared: presión junta, calificación
  en texto y cambio desde la atención anterior). La usan el detalle de consulta de Historia, la consulta leída del
  Consultorio (antes no marcaba nada fuera de lo normal) y la lectura y la vista rápida de Notas (`CifrasVitales` se quita).
- **fcu-1c (25-dic-2026):** `resumenAlergias()` (shared/resumen-clinico.ts) decide una vez si las alergias están
  registradas, negadas o sin preguntar, cuáles son graves y en qué orden se muestran; lo usan el expediente de Historia
  (cabecera y aviso de la pestaña) y el Consultorio. La línea de vida del paciente (Pacientes) suma las consultas de la
  Historia, que no salían, y la fecha de la consulta toma `fecha_consulta` (las copiadas no traen `creado_en`).
- **fcu-2a (25-dic-2026):** se atiende solo en el Consultorio. `/consultorio/atender` es la única puerta: con `?cita=` la
  consulta de la cita y con `?hc=` o `?paciente=` la del paciente sin cita (retoma mi borrador; `?otra=1` abre otro).
  Agenda › Atender, Médicos, Pacientes, el expediente («Nueva consulta», «Continuar») y «Atender paciente» de Historia
  llegan ahí (`rutaAtender` en `historia/rutas.ts`). Se retiraron el modal de 3 pasos y «Atención de hoy». La migración
  152 da los permisos del Consultorio a quien ya registraba consultas en Historia, para que nadie pierda lo que podía hacer.
- **fcu-2b (25-dic-2026):** Médicos › «Mi día» es el resumen del día con «Abrir consultorio»; sus citas y borradores
  llevan a la consulta en el Consultorio. El panel «Evolución del paciente» de Médicos (una línea de tiempo más) se retira:
  cada paciente abre sus consultas en el expediente de Historia clínica. Sale también su ruta de la API.
- **fcu-3a (25-dic-2026):** la evaluación nueva (o la solicitada desde la Agenda) llega con lo que la historia afirma:
  antecedentes marcados, alergias (o «niega»), medicación activa, vacunas y lo gineco-obstétrico (`evaluaciones/hc/desde-historia.ts`).
  Lo que la historia no marcó no se da por negado: el médico lo sigue preguntando. Un aviso dice cuántos datos llegaron.
  El certificado de aptitud física y el de buena salud toman la aptitud de la evaluación vinculada: «No apto» sale «No apto»
  (con su justificación) aunque el formulario mande apto. Con «Pendiente» o «Apto con restricciones» el certificado sale
  apto, sin mencionarlo (Carlos, 25-dic-2026). El tipo «Evaluación ocupacional» dentro del Consultorio queda para fcu-3b.
- **fcu-3b (26-dic-2026):** la evaluación ocupacional se atiende desde el Consultorio. La consulta suma el tipo «Evaluación
  ocupacional» y, en «Documentos de esta consulta», el botón «Evaluación ocupacional»: abre su formulario ya lleno con la
  historia y con los signos vitales de esa consulta (kg y cm), sin teclearlos de nuevo. Una sola por consulta: si existe se
  retoma, y la «solicitada» por la Agenda para esa cita se liga en vez de crear otra. Queda en la lista de documentos de la
  consulta (migración 154, `clinico.evaluaciones.consulta_id`). El módulo Evaluación médica sigue para empresas, vigencias,
  envíos y ZIP. Médicos usa la misma lista de tipos de consulta (`TIPOS_CONSULTA_HC` deja de ser una copia).
- **fcu-4 (26-dic-2026):** la nota de evolución es la consulta tipo «Control» del Consultorio. Con ese tipo, la consulta
  se escribe en SOAP (S motivo y evolución, O signos y examen, A diagnóstico y evolución, P plan y medicamentos) y pide
  cómo va el paciente: mejora, estable o empeora. Al finalizarla, su nota sale sola en Notas de evolución (lista, PDF, ZIP,
  CSV y episodio), con el código `CONS-<consulta>-EV<n>` y marcada como control (`notas_evolucion.de_control`, migración
  155): no se escribe dos veces. Se corrige desde la consulta: Notas no la edita, no la anula ni la manda a la papelera;
  reabrir la consulta la deja en borrador y finalizarla otra vez la reescribe. «Nueva nota» en Notas: la evaluación abre su
  nota como siempre; el paciente de una consulta abre su control en el Consultorio. «Seguimiento» se une a «Control»: ya no
  se elige y lo nuevo se guarda como control; las consultas viejas conservan su tipo. Las notas que ya existen no cambian.
- **fcu-5a (26-dic-2026):** la vista `clinico.v_signos_vitales` (migración 156) junta para leer las tomas de las 4 tablas
  con los nombres de la tabla única, el peso en kg y la talla en cm, sin repetir lo que ya está en otra (la nota que es un
  control, la evaluación que pasó a la historia o salió de una consulta, el certificado emitido desde una consulta). No
  mueve datos. La tendencia de presión y peso del expediente la usa: suma notas, evaluaciones y certificados firmados.
  fcu-5b (tabla única para escribir) no se hace por ahora: pide copiar los datos existentes y basta con la vista (26-dic);
  se retoma si Carlos lo pide.
- **fcu-6 (26-dic-2026):** la validación por QR ya era una sola (`/validar/:codigo`, qr-1) y los correos ya salen por
  `correos-motor`; el único documento clínico fuera del motor era la nota de evolución. Ahora cada nota tiene su token
  (migración 157) y la nota firmada imprime el QR junto a la firma; `/validar/NE-…` usa la misma página pública que los
  demás (firmada, anulada o sin firmar, paciente enmascarado y médico, sin SOAP ni signos), con el mismo límite y
  bitácora. Con la entrega retenida (fin-13d) no sale el QR ni se confirma. El envío por correo de la nota no se agrega:
  es un documento interno del expediente; se suma si Carlos lo pide. El diseño de cada hoja no cambia.
- La línea de tiempo del expediente de Historia (consulta a consulta, con cambios de signos) sigue siendo su propia vista;
  la de Evaluación y la «Evolución» de Médicos se resuelven con fcu-2 y fcu-3, cuando esas pantallas cambien.

Los hilos de interfaz (Historia clínica y Médicos por las 8 fases) no pulen lo que retira fcu-2 y hacen genéricas las
piezas de fcu-1.
