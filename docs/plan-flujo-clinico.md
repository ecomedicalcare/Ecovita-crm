# Plan: flujo clínico cronológico (expediente único) — Notas de evolución, Historia clínica y Evaluación médica

Pedido de Carlos (21-nov-2026): antes de migrar Notas de evolución, analizar cómo se hace el flujo en República Dominicana
y decidir si la nota se conecta también con la Historia clínica, con un flujo cronológico correcto. **Estado: aprobado por Carlos el
21-nov-2026 (F1–F5 tal como se recomiendan).**

## 1. Lo que exige la norma dominicana (lo que se pudo verificar)
| Regla | Fuente |
|---|---|
| Hay **un solo expediente por paciente**, sin importar cuántas veces se atienda. Las notas de evolución forman parte de él (con el diagnóstico y el resumen de alta). | Reglamento General de Hospitales |
| La **nota de evolución la elabora el médico tratante** y **la firma y la sella** en cada atención ambulatoria; registra los **hallazgos objetivos medibles, el análisis y el plan**. | Reglamento Técnico para la Gestión del Expediente Clínico, §6.5.2 (Resolución MSP 0013-2023, 29-ago-2023) |
| **Toda nota, orden o reporte lleva fecha, hora, nombre completo y firma** de quien la elabora (además, nombre, apellido, firma y sello del médico responsable). | Mismo reglamento, §6.1 |
| Lenguaje técnico, **sin abreviaturas, sin enmendaduras ni tachaduras**. | Mismo reglamento, §6.1 |
| Las transfusiones se registran en la nota de evolución, una por unidad. | Mismo reglamento, §6.1.10 |
| Criterios obligatorios para elaborar y archivar el expediente en prestadores públicos, de la seguridad social y privados; todas las notas con fecha. | Norma Nacional de Expedientes Clínicos (SESPAS, 2003) |
| Los datos de salud son datos personales protegidos (confidencialidad, acceso del titular). | Ley 172-13 de protección de datos; derechos del paciente en la Ley General de Salud 42-01, art. 28 |

No se pudo abrir el texto completo del reglamento (el dominio del Ministerio no está permitido en esta red): antes de
cerrar el módulo conviene que Carlos o su asesor confirmen el plazo de conservación y cómo se corrige una nota firmada.
SOAP no es obligatorio por norma, pero cubre lo que pide el §6.5.2 (subjetivo, hallazgos objetivos, análisis y plan).

## 2. Qué no cumple hoy el CRM
1. **La nota cuelga solo de una Evaluación médica** (ocupacional): un paciente de consulta general no puede tener notas
   de evolución, y la Historia clínica no las ve en su línea de tiempo.
2. **«Reeditar» reabre una nota finalizada y la cambia sin rastro:** equivale a una enmendadura (prohibida por el §6.1).
3. **Falta la hora**: la nota solo guarda la fecha (el §6.1 pide fecha y hora). La hora de la firma no se guarda.
4. **No hay sello obligatorio:** se puede finalizar sin médico firmante, o con uno sin firma ni sello cargados.
5. **Anular** cambia el estado de cualquier nota, incluso de un borrador (ver la ficha).

## 3. Flujo propuesto (cronológico, un expediente por paciente)

```mermaid
flowchart LR
  P[Paciente<br/>registro único] --> HC[Historia clínica<br/>apertura · antecedentes]
  A[Cita de Agenda] --> E1
  HC --> E1{Primera atención<br/>del episodio}
  E1 -->|consulta general| C[Consulta de HC]
  E1 -->|salud ocupacional| EV[Evaluación médica]
  C --> N[Notas de evolución SOAP<br/>cada control]
  EV --> N
  N --> O[Plan: recetas · órdenes<br/>referimientos · certificados]
  O --> R[Resultados de estudios] --> N
  N --> F[Firma y sello<br/>fecha y hora · inmutable]
  F -->|corregir| AD[Adenda<br/>fecha · hora · autor · motivo]
  F -->|error grave| AN[Anulada con motivo<br/>sigue visible]
  N --> L[Línea de tiempo del expediente]
```

- **Episodio de atención:** la primera atención abre el episodio (una Consulta de la Historia clínica o una Evaluación
  médica); cada control posterior es una **Nota de evolución** de ese episodio. La nota siempre lleva el paciente y su
  origen (`evaluacion` o `consulta`), y puede venir de una cita de la Agenda.
- **Una sola línea de tiempo:** Historia clínica, ficha del paciente, Evaluación y Notas leen la misma secuencia
  (consultas, evaluaciones, notas, adendas, recetas, órdenes, estudios, certificados) por fecha y hora.
- **Firma = cierre:** al finalizar se guardan la fecha y hora de la firma, el médico y su sello; desde ahí la nota no se
  edita. Requisitos para firmar: Análisis y Plan con texto, médico firmante activo con firma (y sello si la clínica lo
  pide). Sin borradores huérfanos: el borrador de más de N días avisa en la Agenda/Eco.
- **Corrección = adenda**, no reedición: se agrega abajo con fecha, hora, autor y motivo, y sale en el PDF. «Reeditar»
  queda solo para borradores (y, si Carlos lo quiere, para el superadmin con motivo y rastro de la versión anterior).
- **Anular** solo notas firmadas, con motivo; la nota sigue visible y el PDF sale con la marca «ANULADO».
- **Del Plan a los documentos:** desde la nota se emiten receta, orden o referimiento y certificado ya ligados al episodio.

## 4. Cambios de datos (migración nueva, sin tocar lo del CRM)
- `clinico.notas_evolucion`: `origen` (`evaluacion` | `consulta`), `consulta_id`, `cita_id`, `firmado_en timestamptz`,
  `firmado_por`; `evaluacion_id` deja de ser obligatoria. Las notas del CRM quedan con `origen = 'evaluacion'`.
- `clinico.notas_evolucion_adendas` (nota_id, texto, motivo, autor_id, creado_en) o reutilizar el patrón de
  `clinico.hc_adendas`.
- Índice por `paciente_id, fecha` para la línea de tiempo.

## 5. Rondas (reemplaza las de `docs/modulos/notas_evolucion.md` si Carlos lo aprueba)
1. **notas-1:** API y modelo nuevo (origen, hora de firma, adendas), inicio del módulo (indicadores, gráficas, filtros,
   tabla, vista rápida, CSV, papelera) y «Nueva nota» desde una evaluación **o** una consulta.
2. **notas-2:** episodio (línea de tiempo, estudios, tendencia de signos), formulario SOAP, firma con sello, adendas,
   anular y lectura; las notas aparecen en la línea de tiempo de la Historia clínica y de la ficha del paciente.
3. **notas-3:** PDF carta (con adendas, hora de firma y sellos), ZIP, del Plan a receta/orden/referimiento, enlaces de
   todos los módulos sin abrir el CRM, Impeccable y seguridad.

## 6. Decisiones de Carlos (aprobadas el 21-nov-2026: todas «sí», como se recomiendan)
- **F1.** ¿La nota de evolución se puede crear también desde una **consulta de Historia clínica** (no solo desde una
  evaluación)? *(recomendado: sí)*
- **F2.** Una nota firmada, ¿se corrige con **adenda** en vez de «Reeditar»? *(recomendado: sí; «Reeditar» solo
  borradores)*
- **F3.** ¿El **sello del médico es obligatorio** para firmar la nota? *(recomendado: sí, si el médico lo tiene cargado;
  si no, avisar)*
- **F4.** ¿Se guarda y se imprime la **hora** de la nota y de la firma? *(recomendado: sí, lo pide el §6.1)*
- **F5.** ¿Avisar de **borradores viejos** sin firmar (más de 3 días)? *(recomendado: sí)*

## Fuentes
- [Reglamento técnico para la gestión del expediente clínico (MSP)](https://msp.gob.do/web/Transparencia/documentos_oai/2270/cp-04-rt-expediente-clinico/23290/reglamento-tecnico-18.pdf)
- [Normas Nacionales de Expedientes Clínicos de Atención Médica (SESPAS, 2003)](https://repositorio.msp.gob.do/bitstream/handle/123456789/60/Normas%20Nacionales%20de%20Expedientes%20Clinicos%20de%20Atencion%20Medicas_2003.pdf?sequence=1&isAllowed=y)
- [Reglamento General de Hospitales de la República Dominicana](https://conabios.gob.do/wp-content/uploads/2021/08/11-Reglamento-General-de-Hospitales-de-la-Republica-Dominicana.pdf)
- [Resumen del Reglamento Técnico (Studocu)](https://www.studocu.com/latam/document/universidad-catolica-tecnologica-del-cibao/pre-hospitalario/reglamento-tecnico-mmmmmmmmmmmmmmmmmmmmmmmmmmmmmm/83353724)
- [El expediente clínico (Diario Salud)](https://diariosalud.do/articulos/el-expediente-clinico-un-elemento-que-trasciende-la-relacion-medico-paciente/)
- [La protección de datos médicos en el ordenamiento dominicano (vLex)](https://do.vlex.com/vid/proteccion-datos-medicos-ordenamiento-1114841753)
- [Ley 42-01, derechos del paciente (Acento)](https://acento.com.do/opinion/los-derechos-de-los-pacientes-8184251.html)
