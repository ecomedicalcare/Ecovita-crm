# Notas de evolución (`notas_evolucion`)

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** Notas de evolución (`notas_evolucion`), rondas 8, 12, 43 y 54 del CRM.
- **Archivos:** `notas-evolucion-lista.php` (inicio del módulo), `nota-evolucion.php` (línea de tiempo de la evaluación,
  formulario SOAP y lectura), `nota-evolucion-actions.php`, `nota-evolucion-pdf.php` (mPDF, carta), `nota-evolucion-zip.php`,
  `nota-evolucion-adjunto.php`, `includes/nota_evolucion_helpers.php`, `assets/js/nota_evolucion.js`,
  `nota_evolucion_lista.js`, `nota_evolucion_form.js`, `estudios-visor.js`, `assets/css/components/nota_evolucion.css`,
  `estudios-visor.css`.
- **Tablas:** `notas_evolucion` → `clinico.notas_evolucion`; `notas_evolucion_adjuntos` → `clinico.notas_evolucion_adjuntos`
  (solo lectura desde la R43); `evaluacion_estudios_archivos` → `clinico.evaluacion_archivos` (con `nota_id`);
  `evaluaciones_medicas`, `pacientes`, `medicos`, `medicos_especialidades`, `admin_users`, `configuracion_clinica`.
- **Permisos:** los de Evaluación médica (las notas son un sub-recurso): `puede_ver_evaluaciones` (ver todo, PDF, ZIP, CSV),
  `puede_crear_evaluaciones` (crear, guardar, finalizar, reeditar, subir estudios), `puede_eliminar_evaluaciones` (anular,
  papelera una/selección/filtro). `notaevol_reeditar_solo_admin` reserva «Reeditar» al superadmin.
- **Configuración:** `notaevol_frases` (frases rápidas por sección), `notaevol_pdf_firma`, `notaevol_pdf_sello_medico`,
  `notaevol_reeditar_solo_admin`, `notaevol_adjunto_max_mb`, `notaevol_adjuntos_max`, datos de la clínica y medidas de
  firma y sellos (`firma_medico_*`, `sello_medico_*`, `clinic_sello_*`).

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos, rangos de signos vitales, textos y frases | `packages/shared/src/notas-evolucion*.ts` |
| Servicio y consultas | `apps/api/src/modulos/notas/*` |
| Endpoints | `apps/api/src/app/api/notas/[accion]/route.ts` |
| Pantallas | `apps/web/src/modulos/notas/*` (lista, evaluación, formulario, lectura, PDF) |
| Rutas | `/notas_evolucion`, `/notas_evolucion/evaluacion/:id`, `/notas_evolucion/evaluacion/:id/nueva`, `/notas_evolucion/:id` |

## Flujo clínico (aprobado por Carlos, 21-nov-2026)
Sigue `docs/plan-flujo-clinico.md`: la nota nace de una Evaluación **o** de una Consulta de Historia clínica (F1); firmada
no se edita: se corrige con adenda y «Reeditar» queda solo para borradores (F2); sello obligatorio si el médico lo tiene
(F3); fecha y hora de la nota y de la firma (F4); aviso de borradores con más de 3 días (F5).

## Rondas (cada una completa y en `main` antes de la siguiente; el módulo se cierra al terminar la 3)
1. **notas-1 — inicio del módulo:** API base, indicadores, análisis (4 gráficas con período), filtros en la URL, tabla de
   Órdenes (10 por página), selección, menú ⋯, vista rápida, «Nueva nota» (buscar evaluación finalizada), CSV, papelera
   (una, selección y filtro), anular y reeditar desde la lista.
2. **notas-2 — evaluación, formulario y lectura:** línea de tiempo de la evaluación (resumen, estudios, tendencia de signos
   vitales, historial paginado), formulario SOAP completo y lectura de una nota.
3. **notas-3 — impresos y cierre:** PDF carta igual al de mPDF (membrete, ficha, signos con color, SOAP, evolución, próximo
   control, adjuntos con miniaturas, firma y sellos, marca de agua, pie «Página X de Y»), ZIP de selección y de todo,
   adjuntos viejos de solo lectura, enlaces desde Pacientes, Médicos, Historia clínica y Evaluación (ninguno abre el CRM),
   revisión Impeccable, auditoría del kit y seguridad.

## Lista de paridad

### Inicio del módulo (`notas-evolucion-lista.php`) — notas-1
- [x] Encabezado: «Evaluaciones médicas» (enlace) y «Nueva nota» (si puede crear).
- [x] Indicadores: total con barra borradores/finalizadas/anuladas, hoy (vs. ayer, minigráfica de 14 días), este mes (vs.
      mes pasado), borradores pendientes, finalizadas (% del total), con estudios (% del total).
- [x] Análisis con período 30 días / 6 meses / 12 meses: actividad (finalizadas, borradores, anuladas), dona de evolución
      clínica (sin anuladas), evolución en el tiempo (apilada), médicos que firman (top 7).
- [x] Filtros: búsqueda (paciente, cédula, código de nota o de evaluación, médico; atajo «/»), estado con conteos, evolución
      con conteos, «Solo con estudios», médico firmante, desde/hasta, orden (recientes, antiguas, paciente A–Z, código),
      fechas rápidas (hoy, 7 días, este mes, mes pasado), fichas activas y «Limpiar filtros». En la URL.
- [x] Tabla (10 por página fijo): nota (código, fecha, extracto), paciente (edad a la fecha de la nota, sexo, cédula),
      evaluación (enlace a sus notas), médico firmante (especialidad, CMD; si no, «Redactó»), evolución, signos vitales con
      color (TA peor de las dos, FC, SpO₂, T), estudios (adjuntos + estudios de la evaluación), estado, acciones.
- [x] Acciones de fila: continuar (borrador) / ver, PDF (no borrador), vista rápida, menú ⋯ (todas las notas de la
      evaluación, descargar PDF, reeditar, anular, papelera).
- [x] Selección de página, contador, «ZIP selección» y «Eliminar» selección; «CSV» del filtro; «Descargar todo» (ZIP de
      finalizadas); «Vaciar filtro» con doble confirmación.
- [x] Paginación con «Ir a» y estados vacío, cargando y error con «Reintentar».
- [x] Vista rápida (panel): SOAP, signos con interpretación, próximo control, motivo de anulación, médico, adjuntos y
      acciones.
- [x] «Nueva nota»: buscador de evaluaciones finalizadas (paciente, cédula o código; 15 resultados) → formulario nuevo.
      Desde la ficha del paciente: solo sus evaluaciones finalizadas.

### Evaluación (`nota-evolucion.php?evaluacion_id=`) — notas-2
- [x] Migas, encabezado con fichas (paciente, edad · sexo, documento, evaluación, nota y estado), «Volver», «Evaluación
      médica» y «Nueva nota».
- [x] Resumen: notas registradas, finalizadas, borradores, última nota (hace N días).
- [x] Estudios de la evaluación en vivo (los mismos de Evaluación médica; se revisan cada 15 s) y subir (si puede crear y la
      evaluación no está anulada).
- [x] Tendencia de signos vitales (con 2+ notas no anuladas): TA, FC, SpO₂, temperatura, peso.
- [x] Historial (10 por página): código, fecha, evolución, estado, extracto, signos con color, adjuntos, médico o «Redactó»;
      continuar/ver, PDF, reeditar, anular, papelera. Vacío con «Crear la primera nota».

### Formulario SOAP — notas-2
- [x] Fecha de la nota, evolución (mejora/estable/empeora; nueva = estable), próximo control con atajos (7 y 15 días,
      1 y 3 meses) que actualiza la frase «Control médico…» del Plan.
- [x] Nota nueva con todo redactado (subjetivo, objetivo, análisis y plan según la evolución, con edad, sexo y evaluación);
      cambiar la evolución reescribe Análisis y Plan mientras no se hayan editado (avisa qué cambió y qué no).
- [x] Editor por sección (como PACS: título, formato, listas, tablas…), contador de palabras y pendientes «___»;
      herramientas: «Texto normal», «De la nota anterior», «Dictar» (voz, es-DO), «Vaciar»; frases rápidas configurables
      que se insertan en el cursor y seleccionan el primer «___».
- [x] Barra «Hay una nota anterior… Copiar la nota» (sin signos vitales).
- [x] Signos vitales (TA, FC, FR, temperatura, SpO₂, peso, glucemia, dolor EVA) con interpretación al escribir, referencia,
      flecha y diferencia contra la nota anterior, resumen «N de M · K fuera de lo normal», «Valores normales» (solo vacíos,
      con confirmación) y «Pasar a Objetivo».
- [x] Médico que firma: selector (activos) con tarjeta (datos, firma, sello y aviso si faltan); vacío = el del usuario.
- [x] Riel de progreso (anillo y pasos que llevan a cada sección; estudios cuentan los de la evaluación).
- [x] Barra: estado de guardado, Cancelar, Limpiar campos, Guardar borrador (Ctrl+S), «Finalizar y ver PDF» (Análisis y Plan
      obligatorios; avisa si quedan «___»); autoguardado a los 45 s en borradores ya creados; aviso al salir sin guardar.

### Lectura — notas-2
- [x] Código, estado, evolución, fecha y próximo control; motivo si está anulada; SOAP y signos con interpretación;
      estudios de la evaluación; Ver PDF, Descargar, Reeditar, Anular, «Todas las notas de la evaluación», Volver; riel con
      el médico firmante (datos, firma y sello).

### Acciones (`nota-evolucion-actions.php`)
- [x] `buscar_evaluaciones`, `listar`, `stats`, `detalle`, `exportar_csv` — `puede_ver_evaluaciones`.
- [x] `guardar` (crear con código `EVAL-…-EVn` o actualizar solo en borrador; HTML saneado; signos con rango) —
      `puede_crear_evaluaciones`.
- [x] `finalizar` (Análisis y Plan con texto), `reeditar` (solo finalizadas; regla del superadmin) — `puede_crear_evaluaciones`.
- [x] `anular` (con motivo), `eliminar`, `eliminar_seleccion`, `eliminar_todo` (del filtro) — `puede_eliminar_evaluaciones`.
- [x] `subir_adjunto`, `eliminar_adjunto`: desde la R43 los estudios van a los de la evaluación (`nota_id`); los adjuntos
      viejos se ven de solo lectura.

### PDF, ZIP y CSV — notas-3 (CSV en notas-1)
- [x] PDF carta (vista y descarga) igual al de mPDF; borrador y anulada con marca de agua.
- [x] ZIP de la selección y de todas las finalizadas (máximo 500, avisa si se pasa).
- [x] CSV con BOM y «;» (18 columnas) del filtro actual, en la bitácora.

## No se replican los errores del CRM
- Todas las consultas con parámetros (el PHP armaba SQL con texto escapado).
- `anular` solo anula notas **finalizadas** (el PHP anulaba cualquier estado, incluso borradores).
- El código `EV n` se reserva con un candado por evaluación (dos médicos a la vez podían repetirlo).
- «Hoy», «ayer» y «este mes» en la hora de Santo Domingo, no la del servidor.
- La búsqueda ignora tildes; la selección masiva tiene un tope (200).
- Exportaciones (CSV, ZIP, PDF) en la bitácora.

## notas-1 · hecho (21-nov-2026)
- `/notas-evolucion` con el kit y la composición del CRM: 6 indicadores (barra de estados, minigráfica de 14 días, mes vs.
  mes pasado, borradores con el aviso de los de más de 3 días —F5—, anillos de firmadas y con estudios; tocarlos filtra),
  4 gráficas con período 30 días / 6 meses / 12 meses y «Ver datos», filtros en la URL (búsqueda «/», estado y evolución
  con conteos, fechas rápidas, médico, fechas, orden, origen, solo con estudios), tabla de Órdenes de 10 por página
  (origen, médico, evolución, signos con color, estudios, estado, aviso «+3 días», adendas), selección, menú ⋯, vista
  rápida lateral, CSV del filtro (bitácora), papelera (una, selección ≤ 200 y el filtro con doble aviso) y anular con motivo
  (solo firmadas). «Nueva nota» busca evaluaciones finalizadas **y consultas de Historia clínica** (F1).
- Migración **033**: `origen`, `consulta_id`, `cita_id`, `hora_nota`, `firmado_en/por`, `anulado_en/por` y la tabla de
  adendas (F2, F4). API `/api/notas/:accion` (opciones, lista, stats, detalle, origenes, csv; anular, eliminar).
- **Temporal hasta notas-2/notas-3:** abrir/continuar la nota, sus notas de la evaluación, el PDF y el ZIP se abren en el CRM
  en otra pestaña; una consulta elegida en «Nueva nota» avisa que llega con el formulario nuevo.

## notas-2 · hecho (21-nov-2026)
- **Episodio** `/notas-evolucion/evaluacion/:id` y `/notas-evolucion/consulta/:id` (F1): resumen, estudios de la evaluación en
  vivo (cada 15 s, visor y subir), tendencia de signos vitales (TA, FC, SpO₂, temperatura, peso) e historial de 10 por página.
- **Formulario** `/notas-evolucion/nueva?evaluacion=|consulta=` y `/notas-evolucion/:id`: fecha **y hora** (F4), evolución que
  reescribe Análisis y Plan mientras no se editen, próximo control con atajos que actualiza la frase del Plan, 4 editores
  (Quill) con «Texto normal», «De la nota anterior», «Dictar» (es-DO) y «Vaciar», frases rápidas de Configuraciones,
  contador de palabras y «___»; signos vitales con interpretación, flecha contra la nota anterior, «Valores normales» y
  «Pasar a Objetivo»; médico firmante con tarjeta (aviso si falta firma o sello, F3); progreso; guardar (Ctrl+S),
  autoguardado a los 45 s, aviso al salir, limpiar, copiar la nota anterior y **Firmar** (Análisis, Plan y médico).
- **Lectura**: SOAP, signos, próximo control, firma con fecha y hora, **adendas** con «Agregar adenda» (F2; no hay
  «Reeditar»), anular, papelera y el médico firmante con firma y sello.
- **Conectado**: Historia clínica › Consultas (botón «Notas de evolución» en cada consulta cerrada), ficha del paciente
  («Nueva nota» solo con sus evaluaciones y consultas, «Ver» la nota), Evaluación médica (lista, formulario e historia) y
  Médicos abren las pantallas de Ecognia.
- **Corregido**: Historia clínica › Documentos y la ficha del paciente abrían el PDF del CRM con el número de Ecognia (podía
  abrir otra nota). El PDF del CRM solo se ofrece para notas migradas (`legacy_id`); las creadas en Ecognia tendrán el suyo
  en notas-3.
- Falta (notas-3): PDF carta propio, ZIP, las notas en la línea de tiempo de la Historia clínica, Impeccable y auditoría.

## notas-3 · hecho (21-nov-2026) — módulo cerrado
- **PDF propio** (carta, igual al mPDF del CRM): membrete, ficha del paciente y del médico tratante, signos con color,
  SOAP con su formato, evolución y próximo control destacados, **adendas**, estudios, firma con **fecha y hora** (F4),
  sello del médico y de la clínica (según `notaevol_pdf_firma` y `notaevol_pdf_sello_medico`), marca BORRADOR/ANULADO y
  «Página X de Y». Ver (ventana imprimible) y Descargar (`Apellido_Nombre_CODIGO.pdf`). `POST /api/notas/pdf`.
- Pedido de Carlos: la ficha «Datos del paciente» (fondo, líneas subrayadas, origen y raya) y el bloque «Médico tratante»
  del pie (firma, línea, nombre, especialidad, «Exequátur No. | CMD», fecha y sello debajo o al lado según Configuración, y
  el sello de la clínica) son iguales a los del PDF de Evaluación médica; los títulos nunca quedan solos al pie de la hoja.
- **ZIP** de la selección o de las firmadas del filtro (máximo 500 como el CRM; nombres repetidos numerados).
- PDF y ZIP para **todas** las notas (las migradas y las de Ecognia); ninguna pantalla del módulo abre ya el CRM.
- **Historia clínica**: cada consulta de la línea de tiempo muestra sus notas de evolución (fecha y evolución) y «Ver
  episodio». La ficha del paciente vuelve a tener «PDF» (el propio).
- **Revisión Impeccable** (critique + audit + polish, modo Operate): composición del CRM con piezas del kit; acento por
  módulo; contraste de los chips de signos (aviso/alto/bajo con texto oscuro sobre fondo suave); foco visible en chips,
  herramientas, pasos y botones de evolución; toques de 44 px en la barra de acciones del celular (botones a media fila);
  sin desborde a 360 px; claro y oscuro con tokens; `prefers-reduced-motion` respetado. Corregido en la revisión: los KPI
  en 6/3/2 columnas, curvas monótonas en las gráficas, el asterisco de obligatorio, los números de las listas en la lectura
  y el buscador del modal «Nueva nota».
- Seguridad: permisos por acción en la API, PDF/ZIP/CSV en la bitácora, HTML del editor saneado en la API (lista blanca
  del CRM), firma y sello incrustados (nunca la ruta), sin JS en línea en el documento (la barra se conecta con `activarDoc`).

## Fallas corregidas (25-dic-2026, antes de la Parte B)
Pruebas: `e2e/flujos/50-notas-evolucion.spec.ts` y `packages/shared/test/notas-vitales.test.ts`.
- **Texto viejo al reabrir un borrador:** se abría con la copia en memoria y el siguiente guardado borraba lo último escrito.
  Cada visita pide los datos de nuevo (`PaginaNota`).
- **Guardado** (`nota/useGuardado.ts`): dos Ctrl+S en una nota nueva creaban dos borradores; lo escrito mientras se guardaba
  quedaba como guardado; si fallaba no reintentaba; salir por el menú perdía los cambios sin preguntar.
- **Dos personas en el mismo borrador:** el segundo guardado avisa (`version`, código `cambio_ajeno`) y pregunta.
- **Firma y autoguardado a la vez:** la nota firmada ya no puede cambiar (fila tomada y `estado = 'borrador'` en el UPDATE).
- **Signos imposibles** (temperatura 380) se borraban en silencio; ahora se dicen con su campo (`revisarVitales`). La presión
  con una sola cifra no se firma: no salía en el PDF.
- **Al firmar** se leen el paciente, quién firma y los signos anormales; avisa si el texto todavía dice que son normales.
- Fecha futura, próximo control anterior a la nota y médico inactivo se rechazan (antes se cambiaban o se borraban solos).
- La nota de una evaluación anulada no se firma. Las notas cuya evaluación o consulta está en la papelera se pueden abrir,
  y las consultas en la papelera ya no salen en «Nueva nota» (que ahora también busca por código `CONS-`).
- La lectura de una nota firmada por un médico que ya no está activo decía «Sin médico firmante».
- La firma y el sello viajan solo para el médico elegido (`GET /api/notas/medico`), no los de todos.
- CSV sin fórmulas, «Borradores» bien escrito, aviso en menores de 18, micrófono apagado al salir y «+3 días» con la fecha
  de Santo Domingo.

## Parte B · M0 a M7: rediseño con el kit (25-dic-2026)
- **M0:** capturas «antes» en 1440 y 390 px, claro y oscuro.
- **M1:** todo con piezas del kit y Tailwind; se borraron `notas.css`, `notas-2.css` y `nota/nota.css`. El editor queda en
  `estilos/tokens-notas.css` (sus piezas las crea Quill).
- **Lista:** el estado pasa a pestañas con conteo; 4 cifras que filtran (hoy, este mes, borradores, con estudios); el
  análisis va en «Resumen», con su período; filtros como los de Evaluación médica. En los signos solo lleva color lo que
  está fuera de rango.
- **Todas sus notas** (evaluación o consulta): cifras, historial en tabla del kit con sus acciones, tendencia y estudios.
- **Formulario:** índice con el paciente siempre a la vista y lo que falta para firmar; presión arterial en una sola casilla
  doble; cada signo con su lectura, su referencia y el valor anterior; barra fija con Cancelar, Guardar y Firmar. En el
  celular, «Dictar» queda a la vista y las demás herramientas en «⋯».
- **Lectura:** «Ver PDF» y «Agregar adenda» a la vista; Descargar, Anular y Papelera en «Más».
- **M2:** barras con 2D · 3D y «Ver datos»; la tendencia sigue en línea.
- **M4:** vista rápida y «Nueva nota» se bajan al abrirlas; «Actualizado hace…» y «Reintentar».
- **M5:** textos cortos, sin mayúsculas sostenidas.
- Los filtros leen la dirección actual: escribir en la búsqueda ya no borra un filtro recién tocado.
- **M7 · fallas de la revisión de cierre, corregidas:**
  - «Eliminar todo el filtro…» cuenta las notas en ese momento y la API rechaza (409) si la cifra confirmada ya no coincide.
  - En una nota nueva, volver a la pestaña podía mostrar el propio borrador como «nota anterior»; la cabecera seguía en
    «Sin guardar» después de guardar.
  - Adenda, anular y papelera dicen de qué paciente son.
  - En menores, la lectura y la vista rápida avisan que las lecturas usan rangos de adulto.
  - En el celular se lee «No se pudo guardar» (antes, solo un punto rojo).
  - «Médicos que más firman» contaba borradores; tocar una evolución del Resumen filtra con el mismo período.
  - Al copiar la nota anterior, la frase «Control médico…» del Plan queda con el próximo control de la nota nueva.
  - En el celular el PDF abre con la hoja completa y «Cerrar» a la vista (también en Evaluación médica y PACS).
  - «Cancelar» en una nota nueva vuelve a las notas de esa evaluación o consulta; el ZIP de firmadas no sale en las pestañas
    Borradores y Anuladas.
- **Cambia de sitio:** la especialidad y el CMD del médico pasan de la tabla a la vista rápida.
- **Pendiente (Carlos):** rangos propios para menores de 18, igual que en Evaluación médica.
