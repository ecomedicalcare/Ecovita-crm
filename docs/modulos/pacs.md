# PACS · Imágenes médicas (`pacs`)

> Tomado por la cuenta principal (21-nov-2026) mientras la otra cuenta hace Notas de evolución. Se migra en 4 rondas;
> no se pasa al siguiente módulo hasta cerrar las 4 (regla de Carlos).

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** `pacs` (18 archivos, 44 acciones, ~17 000 líneas).
- **Archivos:** `pacs.php` (lista · nuevo · ver · informe), `pacs-actions.php`, `pacs-pdf.php`, `pacs-visor.php`,
  `pacs-plantillas-admin.php`, `pacs-ai.php`, `verificar-pacs.php`, `cron-recordatorios-pacs.php`,
  `includes/pacs-helpers.php`, `includes/pacs-ai-helpers.php`, `includes/eco/datos-pacs.php`; JS `pacs.js`, `pacs-vista.js`,
  `pacs-collage-capa.js`, `pacs-plantillas.js`, `pacs-quill-shared.js`; CSS `pacs.css`, `pacs-visor.css`, `pacs-plantilla.css`, `pacs-ai.css`.
- **Tablas (PG, esquema `pacs`, migración 012):** `estudios`, `archivos`, `informes`, `informes_versiones`, `entregas`,
  `plantillas_informe`, `plantillas_categorias`, `tipo_categoria`, `ia_mensajes`.
- **Permisos:** `puede_ver_pacs`, `puede_crear_pacs`, `puede_editar_pacs`, `puede_informar_pacs`, `puede_eliminar_pacs`,
  `puede_configurar_sistema` (retención e IA).

## Rondas
| Ronda | Contenido |
|---|---|
| **pacs-1** | Lista (pulso, pestañas por estado, filtros, por paciente / por estudio, selección, menú de fila, historia de imágenes), estadísticas, CSV, nuevo estudio (alta rápida de paciente), flujo de estados, cancelar, reabrir, eliminar a la papelera |
| **pacs-2a** | Ver estudio: subir y eliminar imágenes (archivos privados), visor (zoom, 1:1, brillo/contraste, invertir, medir, comparar, pantalla completa), referencia con autoguardado, control del estudio, actividad, visor en otra ventana |
| **pacs-2b** | Editor de collage rehecho (estilos, formatos, encuadre por imagen, intercambio, vista previa = lámina, calidad nativa, impresión) con las correcciones pedidas por Carlos (abajo) |
| **pacs-2c** | Layout libre del CRM (mover y redimensionar a mano, guías, alinear, distribuir, deshacer) |
| **pacs-3** | Informe: editor con cuadros, plantillas rápidas y «guardar como plantilla», borrador con autoguardado, firmar, re-editar, versiones firmadas, vista previa, PDF igual al mPDF, QR y verificación pública; administrador de plantillas y categorías |
| **pacs-4** | Enviar informe (correo y WhatsApp), envío en lote, entregas, ZIP, retención/purga, IA (sugerir, chat, configuración, límite diario), recordatorios programados, herramientas de Eco |

## Lista de paridad

### pacs-1 · Lista, nuevo estudio y estados — ✅ hecho (21-nov-2026)
- [x] Encabezado: título, «Nuevo estudio», menú ⋯ (Estadísticas, Plantillas de informe → CRM hasta pacs-3, CSV del filtro, Actualizar). El contador de IA va en pacs-4
- [x] Pulso: hoy (urgentes, por informar, urgentes activos, sin radiólogo), mini semana, mes vs. anterior, horas solicitud → firma, 30 días por modalidad, flujo de trabajo, vigencia de informes, radiólogos (90 días); cada cifra filtra
- [x] Pestañas por estado con conteo (`PestanasGoo`, aviso en «Completado» si hay por informar)
- [x] Filtros en la URL: búsqueda («/»), modalidad en fichas, radiólogo, vigencia, desde/hasta, solo urgentes; fichas de lo aplicado y «Limpiar todo»
- [x] «Por paciente | Por estudio» (`Alternar`): URL › lo último de la persona › `pacs_lista_vista`
- [x] Tabla del kit (`.ck-filas`): paciente con la cinta del historial, estudio con «Anterior: …», solicitado, realizado por (y quién firmó si fue otro), informe con anillo de vigencia, estado y etiquetas; paginación del kit
- [x] Selección que se conserva al paginar: PDF (uno), CSV y eliminar. ZIP y «Enviar» van en pacs-4
- [x] Menú ⋯ de la fila: vista rápida, historial, visor, nuevo estudio para el paciente, informe, PDF, descargar, cancelar, reabrir, eliminar
- [x] Vista rápida (panel) e «Historia de imágenes» (panel: cifras, franja de tiempo, fichas por modalidad, estudio elegido, línea por año, 12 + «ver más», cancelados aparte, casillas de selección, ↑/↓/Enter); `?historia=&est=` la abre
- [x] Estadísticas (modal): totales, por estado, por modalidad, tendencia 6 meses, por radiólogo
- [x] CSV con BOM y celdas seguras, a la bitácora
- [x] Nuevo estudio `/pacs/nuevo[?paciente_id=]`: paciente (buscador + alta rápida con el asistente de Pacientes), estudio (modalidad en fichas, catálogo de Ítems o respaldo, «Otro (escribir)», región, solicitante, radiólogo, equipo, indicación), prioridad (urgente/STAT marcan urgente) y vigencia de imágenes; resumen en vivo; barra flotante; aviso de urgente por correo
- [x] Cancelar (con motivo opcional), reabrir, eliminar a la papelera (`deleted_at`); avanzar estado (`/api/pacs/estado`) para el visor de pacs-2
- [x] Acciones (`/api/pacs/:accion`): `opciones`, `lista`, `pulso`, `estadisticas`, `historia`, `estudio`, `previos`, `actividad`, `pacientes`, `archivo`, `csv`, `crear`, `estado`, `cancelar`, `reabrir`, `eliminar`
- Visor, informe y PDF abren el CRM en otra pestaña hasta pacs-2/3 (se reemplazan allí).

### Pedidos de Carlos (21-nov-2026) — obligatorios
- [x] **Collage · calidad nativa** (pacs-2b): la lámina se arma a la resolución real de las imágenes (sin remuestrear a 200/300 ppp, que las pixelaba); la opción por defecto es «Nativa», con tope de memoria del navegador.
- [x] **Collage · mosaico** (pacs-2b): con 7 imágenes (3 arriba + 3 a la derecha, y en todas las esquinas) las tiras deben ser proporcionales; se rehace el cálculo.
- [x] **Collage · cuadrícula de 6** (pacs-2b): la hoja horizontal se respeta (hoy siempre sale vertical).
- [x] **Collage · cuadrícula de 12** (pacs-2b) para hojas grandes (8.5 × 13 en adelante).
- [ ] **Enviar · correo del paciente** (pacs-4): el correo del paciente viene precargado (el CRM no lo traía).
- [ ] **Enviar · estudios del mismo día** (pacs-4): acción para mandar juntos todos los estudios recientes del paciente hechos el mismo día, con sus collages.

### Diseño del collage nuevo (pacs-2b), inspirado en el Picture Collage de Picasa
Estilos de Picasa como referencia de funciones: Pila de imágenes, Mosaico, Marco de mosaico, Cuadrícula y Hoja de contacto,
con formato de página, espaciado, fondo y borde. Motor rehecho:
- **Mosaico = árbol de cortes (guillotina binaria)**: cada imagen es una hoja del árbol; dos ramas se unen en horizontal
  (`a = a1 + a2`) o en vertical (`1/a = 1/a1 + 1/a2`), y se busca el árbol cuya proporción total se acerque más a la de la hoja.
  Así todas las tiras quedan proporcionales y llenan la hoja sin huecos (corrige el mosaico de 7). La «grande» de Picasa
  es la hoja con más área. Ver [diorama](https://github.com/mendrik/diorama) y el artículo de diseño adaptativo
  ([core.ac.uk](https://core.ac.uk/works/16984341)).
- **Cuadrícula**: filas por partición lineal óptima (justificada); respeta la orientación elegida (corrige la de 6) y admite
  12 imágenes en hojas grandes.
- **Calidad**: la lámina se dibuja a la resolución nativa de las imágenes (escala = la que conserva los píxeles reales de la
  imagen más detallada, con tope seguro de lienzo), suavizado de alta calidad y reducción por pasos; nunca se agranda una imagen.
- **Vista previa = misma geometría que la exportación** (la vista es la lámina final reducida), para que lo que se ve sea lo que
  se guarda e imprime.

### pacs-2a · Ver estudio — ✅ hecho (21-nov-2026) · `/pacs/:id`
- [x] Encabezado: modalidad, número, tipo, paciente (abre su Historia de imágenes), estado, urgente, informe y vigencia; Informe y PDF (CRM hasta pacs-3), Reabrir, menú ⋯ (historia, nuevo estudio, PDF, cancelar, eliminar)
- [x] Flujo solicitado → entregado con fechas y «Marcar» en los pasos siguientes; cancelado lo detiene
- [x] Visor: acercar, alejar, ajustar (0), 1:1 (1), restablecer, invertir, medir (píxeles de la imagen original), comparar (modal o `?cmp=`), abrir el original, eliminar, pantalla completa; brillo, contraste y zoom; ← →; rueda, pellizco, doble clic y arrastre; miniaturas; nota o nombre · peso · medidas
- [x] Cargar imágenes: arrastrar o elegir varias (JPG, PNG, GIF, WEBP, PDF; 25 MB c/u), progreso real por archivo, cancelar, reintento si se corta, dos a la vez; la primera pasa el estudio a «En proceso»
- [x] Referencia con autoguardado (1,2 s o al salir), estado visible, aviso al salir sin guardar; bloqueada con informe firmado, cancelado o entregado
- [x] Control del estudio (6 puntos, anillo, peso, collages, vencimiento) y Datos del estudio en vivo; Actividad (firmas y entregas)
- [x] Acciones: `subir` (multipart), `eliminar_imagen`, `referencia`, `archivo` (visor sin bitácora; abrir/descargar con bitácora)
- Collage: «Crear collage» abre el CRM hasta pacs-2b; los collages guardados se ven en el visor.

### pacs-2b · Collage — ✅ hecho (21-nov-2026)
- [x] Editor en el visor: elegir imágenes (todas o una a una), ordenar (arrastrar o ← →), estilos Cuadrícula, Mosaico, Marco de mosaico, Pila y Hoja de contacto
- [x] Hoja: Carta, A4, A5, Legal, Oficio, **Tabloide (nuevo)**, 10×15, 13×18, 20×25, Cuadrado y Personalizado (mm); horizontal o vertical (respetada siempre); capacidad por hoja según su tamaño (12 en Carta, 14 en Oficio, 16 en Legal, 20 en Tabloide en cuadrícula); páginas
- [x] Espacios, margen, borde con color, esquinas, sombra, fondo (blanco, negro, gris, color, sin fondo), completas o rellenar, numerar, mezclar, esquina de la grande, opciones de la hoja de contacto
- [x] Por imagen (sin tocar el archivo): girar 90°, encuadre (acercar/alejar y mover), brillo, contraste, invertir, hacerla principal, reemplazar, quitar; arrastrar una sobre otra las intercambia; en la Pila, la trae al frente
- [x] Calidad: Nativa (por defecto), 300 o 200 ppp; vista previa nítida (densidad de la pantalla) y con la misma geometría que la lámina
- [x] Guardar (cada página es un collage; al editar se reemplaza y la versión anterior va a la papelera), reabrir para editar con su receta (v1/v2 del CRM incluidas), imprimir (solo la imagen en su hoja), eliminar
- Acciones: `collage` (multipart, PNG/JPG hasta 60 MB) y `receta`

### pacs-3a · Informe — ✅ hecho (21-nov-2026) · `/pacs/:id/informe`
- [x] Encabezado (modalidad, número, «Informe · tipo», paciente, edad, sexo, fecha; Firmado / En corrección · vN / Borrador / Informe nuevo; estado), Visor y menú ⋯ (visor, abrir visor en ventana, PDF)
- [x] Avisos: estudio cancelado (solo lectura), informe firmado (solo lectura, con fecha), sin permiso de informar
- [x] Plantillas rápidas: las del tipo de estudio o, si no hay, las de la modalidad (aviso); Normal / Patológica con conteo; vista previa por secciones; aplicar reemplaza solo las secciones que trae (pregunta si pisa lo escrito); guarda `plantilla_id`
- [x] «Guardar como plantilla» (nombre, tipo, clasificación, secciones a incluir, aviso de datos del paciente; si existe igual, pregunta y reemplaza) y «Administrar» (CRM hasta pacs-3c)
- [x] 4 secciones con el editor tipo Word (Quill 2 + quill-table-better 1.2.3, la del CRM): fuente, tamaño en pt, negrita…, sub/superíndice, MAYÚS/minús, colores, alineación, listas, sangría, interlineado y espaciado de párrafo, cita, **cuadros** (insertar con filas/columnas/ancho/posición/bordes/encabezado; menú de la librería: insertar/eliminar filas y columnas, combinar/dividir, propiedades de cuadro y celda), borrar formato (sin romper listas ni cuadros), zoom de la hoja; ortografía en español; vista de hoja del PDF
- [x] Médico firmante (médicos activos, con especialidad y subespecialidad) + vista previa de la firma incrustada o aviso de que no tiene
- [x] Autoguardado a los 3 s, Ctrl+S, guardados encadenados, «Cambios sin guardar / Guardando… / Guardado · hh:mm», aviso al salir con cambios
- [x] Firmar y finalizar: valida hallazgos, impresión y firmante; confirma con el nombre del firmante; corrección → motivo (versión +1); estudio → informado, intérprete = firmante, `fecha_informe`; versión en `informes_versiones`; tokens del QR al crear; vuelve al visor
- [x] Re-editar informe firmado (→ «corregido», estudio → completado)
- [x] Lateral: imágenes (ampliar con flechas, abrir visor en ventana con Alt+V, imprimir collage sin membrete), notas del estudio, versiones firmadas con su motivo y vista de cada una
- [x] Todos los «Crear / Continuar informe» de la lista, vista rápida, historia y visor abren esta página (ya no el CRM)
- [x] Vista previa del PDF antes de firmar, Imprimir y Descargar (pacs-3b)
- [x] «Al firmar, enviar» al paciente (pacs-4a)
- [x] IA: Sugerir con IA y Chat con IA (pacs-4c)

### pacs-3b · PDF y verificación pública — ✅ hecho (21-nov-2026)
- [x] PDF igual al mPDF (`pdf/documento.ts`): membrete (logo, clínica, RNC, teléfonos, correo, web, dirección; N.° de estudio, fecha y estado), «INFORME», aviso de borrador/corrección, datos del paciente en 3 líneas (seguro y póliza de la historia clínica, edad a la fecha del estudio, modalidad, estudio, prioridad/URGENTE, solicitante) con la vigencia, indicación clínica, secciones numeradas (Recomendaciones solo si hay), firma (`pacs_pdf_firma`, tamaño `firma_medico_*_mm`), sello médico/institucional/ambos (`pacs_pdf_sello_tipo`, `pacs_pdf_sello_mm`; 32 mm máx. con los dos), QR de verificación generado dentro del documento; pie con centro, número, paciente, «Confidencial» y «Página X de Y»; marca BORRADOR / EN CORRECCIÓN / VISTA PREVIA; carta con los márgenes del CRM; títulos que no quedan solos al pie
- [x] Listas de Quill a viñetas/numeración reales (tramos mezclados), alineación, fuentes y sangría en línea; cuadros con borde y relleno del editor
- [x] Ver, Imprimir y Descargar (`Apellido_Nombre_NUM.pdf`) desde el informe, el visor, la lista, la vista rápida y la historia; bitácora `pacs_pdf`
- [x] Vista previa antes de firmar (lo del editor y el firmante elegido, sin guardar) con «Firmar y finalizar»
- [x] Hoja de imágenes con membrete para cada collage (horizontal si el collage es apaisado)
- [x] Verificación pública `/validar/pacs?token=` (`/api/publico/pacs`): sello, anillo de vigencia, estudio, paciente (cédula enmascarada), médico (firma y sello con `pacs_verificar_firma_sello`), PDF para ver/descargar, imágenes con vencimiento, visor con teclado y gestos, descarga individual y ZIP; límite por IP; solo firmado y vigente entrega archivos

### pacs-3c · Plantillas de informe — ✅ hecho (21-nov-2026) · `/pacs/plantillas`
- [x] Pestañas por modalidad con conteo; filtros en la URL (texto, categoría, Normal/Patológica, activas/inactivas) y «Quitar filtros»
- [x] Lista **agrupada por tipo de estudio** (como las ve el médico en «Plantillas rápidas»), Normales antes que Patológicas; «Sin tipo de estudio» al final
- [x] Vista **Tarjetas** o **Tabla** (pedido de Carlos, 21-nov-2026; la tabla es la del kit, la de Órdenes, con las mismas funciones; se recuerda la elegida). En Tabla la lista ocupa el ancho y Cobertura/Consejos van debajo
- [x] Tarjeta/fila: clasificación, inactiva, extracto de hallazgos e impresión, secciones con texto, actualizada, **Subir/Bajar** (orden de «Plantillas rápidas», solo sin filtros), Editar y menú (vista previa, editar, duplicar, subir/bajar, desactivar/reactivar, papelera)
- [x] Categoría del estudio en la cabecera de cada grupo (las plantillas la siguen) y «Nueva» con el tipo ya elegido
- [x] Modal **Categorías**: crear, renombrar, color, eliminar (sus estudios quedan sin categoría), cuántos estudios tiene cada una
- [x] Cobertura del catálogo (tipos del catálogo de Ítems con plantilla activa, los que faltan por categoría con «crear») y consejos
- [x] Editor como **página** (`/pacs/plantillas/:id`, `/nueva?modalidad&tipo`, `?dup=`): nombre, modalidad, tipo del catálogo u «Otro (escribir)», clasificación, activa, las 4 secciones con el mismo editor del informe, Vista previa (documento con paciente de ejemplo), Cancelar con aviso de cambios, Ctrl+S
- [x] «Administrar» del informe y «Plantillas de informe» de la lista ya abren esta pantalla (no el CRM)

### Ajustes de plantillas (pedido de Carlos, 21-nov-2026) — ✅
- [x] Vista Tarjetas **igual al CRM**: cuadrícula de 12 por página (sin contenedores por tipo) en el orden de «Plantillas rápidas», que se cambia **arrastrando** la tarjeta (clon que se inclina, hueco, resorte y destello; mantener presionada en táctil; Alt + flechas; «Mover al inicio / al final» en ⋮). Se quitaron las flechas subir/bajar
- [x] Barra de categorías con conteo y **Clasificar estudios** como en el CRM: tablero con una columna por categoría; los tipos de estudio se **arrastran** de una a otra (o «Mover a…»); crear, renombrar, cambiar color y eliminar ahí mismo
- [x] Filtro Todas / Normal / Patológica con conteo, fijo (ya no se encoge al elegir) y con la píldora que se desliza; tipo de estudio agrupado por categoría
- [x] Tras publicar una versión nueva, una pestaña abierta ya no falla al abrir la vista previa («Failed to fetch dynamically imported module»): se recarga una vez sola

### pacs-2c · Layout libre del collage — ✅ hecho (21-nov-2026)
- [x] Estilo **Layout libre** y «Ajustar manualmente» desde cualquier estilo: se entra con la disposición que se ve (nada se mueve); «Restablecer automático» vuelve al estilo de antes. Una sola hoja, hasta 16 imágenes
- [x] Mover arrastrando (varias con Mayús + clic), **8 asas** para el tamaño con la proporción bloqueada; «Proporción libre» recorta y nunca estira
- [x] **Guías inteligentes** (bordes y centros de la hoja y de las demás imágenes) y **cuadrícula** (G); posición y tamaño en **mm** al arrastrar y editables en la barra
- [x] Alinear (con una, respecto a la hoja; con varias, entre ellas), distribuir (3 o más), igualar tamaño, traer al frente / enviar atrás
- [x] Deshacer / rehacer (50 pasos, Ctrl+Z / Ctrl+Mayús+Z), flechas 1 % (Mayús 5 %), Supr quita, Esc suelta
- [x] Los recuadros se guardan en fracciones de la hoja (receta `libre`): sirve para la vista previa, la lámina a calidad nativa y otro tamaño u orientación de hoja; los collages libres del CRM se abren tal cual

### Ajustes del visor y del informe (pedido de Carlos, 21-nov-2026) — ✅
- [x] «Cargar imágenes» con el efecto del CRM (abanico de tarjetas que se abre al pasar y al arrastrar, flechas, lista de archivos con su tipo y barra de avance) y, nuevo, los archivos **caen** en la zona al soltarlos
- [x] Botón «Ver informe» legible al pasar el mouse en modo oscuro (regla global de enlaces que pintaba los botones-enlace; corregido en todo el CRM)
- [x] Ficha de modalidad (ECO, RX…) con la **gota líquida** del CRM; también en Certificados y Vademécum
- [x] Plantillas rápidas del informe: Normal en verde y Patológica en ámbar con su conteo; la vista previa es el **documento del informe** (como el PDF) con los datos del estudio y «Aplicar plantilla»

### pacs-4a · Envíos y ZIP — ✅ hecho (21-nov-2026)
- [x] **Enviar al paciente** desde el visor, el informe (firmado), la lista (menú y vista rápida) y la historia: correo y WhatsApp del paciente **siempre precargados** (pedido de Carlos; el CRM los dejaba vacíos desde la lista)
- [x] **Todos los estudios firmados del mismo día** del paciente, ya marcados, en **un solo correo** (pedido de Carlos), cada uno con su PDF (el mismo que se descarga)
- [x] **Collages adjuntos tal cual se guardaron** (calidad nativa, byte a byte); si todo pasa de 20 MB, van por el enlace de verificación del correo
- [x] Canal Correo / WhatsApp / Ambos; WhatsApp con el enlace de verificación (API WATI o se abre WhatsApp con el mensaje listo), sin datos clínicos
- [x] Asunto y mensaje de la plantilla `pacs_informe_email_subject/_template` (variables {nombre}, {apellido}, {numero_estudio}, {tipo_estudio}, {modalidad}, {centro}), editables; plural automático con varios estudios
- [x] Aviso si ya se había enviado; cada envío queda en `pacs.entregas` y el estudio pasa a «entregado» con su fecha
- [x] **Envío por lote** desde la selección: se agrupa por paciente (un correo por paciente con todos sus informes), se ve quién no tiene correo y los no firmados se omiten; avance y resumen
- [x] **ZIP** con los PDF de los informes firmados de la selección (máx. 50), con bitácora
- [x] «Al firmar, enviar» en la barra del informe: al firmar se abre el envío con todo cargado

### pacs-4b · Retención y recordatorios — ✅ hecho (21-nov-2026)
- [x] Retención (claves `pacs_purga_*`): vista previa **en vivo** (cuántos entrarían, por año y los más viejos), contar desde la firma o el estudio, cancelados / sin informe / proteger el último, lote; estudios a la **papelera** (`deleted_at`, se restauran); nunca urgentes abiertos ni en proceso
- [x] «Mover un lote ahora» (pide `puede_eliminar_pacs`) y automática una vez al día al abrir PACS (`purga_auto`, día marcado de forma atómica)
- [x] Recordatorio diario de estudios sin informe (`cron-recordatorios-pacs.php`) al correo del administrador, urgentes primero; en la tarea programada `/api/cron/agenda`; apagado hasta el corte (`ecognia_envios_automaticos`); «Enviar uno ahora (prueba)»
- [x] Modal «Retención, recordatorios e IA» en el menú ⋯ de la lista (`puede_cfg_pacs`)

### pacs-4c · Asistente de IA del informe — ✅ hecho (21-nov-2026)
- [x] **Sugerir con IA** (`pacs-ai.php` modo sugerir): borrador de las 4 secciones con el tipo de estudio, modalidad, región, indicación, edad, sexo y lo ya escrito; se revisa en un modal y se usa por sección o «Usar todo» (avisa si reemplaza lo escrito)
- [x] **Chat con IA** (modo chat; cambió en «IA, ronda 2», al final): conversación guardada por estudio (`pacs.ia_mensajes`), búsqueda web cuando aporta, ideas rápidas, «Nueva conversación» (a la papelera), cada respuesta se pasa a una sección (agregar o reemplazar; completa o solo lo seleccionado) o se copia
- [x] Proveedor, clave y modelo de Configuraciones › IA y APIs (`ia_proveedor`, `anthropic_api_key`, `gemini_api_key`, `claude_modelo`, `gemini_modelo`; los mismos de Evaluación médica). Claude con el SDK oficial (salida JSON con esquema), Gemini por REST
- [x] Interruptor `pacs_ia_activa` y tope diario `pacs_ia_limite_diario` por médico (contado en la bitácora: cerrar sesión no lo reinicia), con «N de 20 consultas hoy»; `verificar_ia` = «Verificar conexión» en la pestaña Asistente IA
- [x] Errores del proveedor traducidos (saldo, cuota, saturado, clave) como `pacsTraducirErrorIA`
- [ ] `listar_modelos_ia` y `guardar_config_ia` (clave y modelo): van con **Configuraciones › IA y APIs** (se comparten con Evaluación médica y Eco)
- [ ] Herramientas de Eco (`datos-pacs.php`): con el Asistente IA (Eco), al final según `docs/plan-asistente-ia.md`

### Diseño
- [ ] Celular · [ ] Tablet · [ ] Escritorio · [ ] Claro · [ ] Oscuro

## Diseño normalizado al kit
Pestañas `PestanasGoo`, tabla `.ck-lista` + `.ck-filas`, pulso `ck-pulse`, modales y paneles del kit; acento del módulo.

## Errores del CRM corregidos (pedido de Carlos: analizar y corregir, no replicar)
- **IA (privacidad)**: la IA nunca recibe el nombre, la cédula ni las imágenes del paciente; solo edad, sexo y datos del estudio.
- **IA (formato)**: el CRM pedía «solo JSON» por instrucción y fallaba a veces con Claude; ahora la salida va con esquema JSON. El chat limita el historial enviado a los últimos 40 mensajes.
- **IA (limpiar chat)**: el CRM borraba la conversación sin vuelta atrás; ahora va a la papelera y queda en la bitácora.
- **Reabrir** volvía a «completado» todo estudio sin informe, aunque nunca tuvo imágenes: ahora vuelve a informado / completado / solicitado según lo que tiene.
- **Número del estudio**: podía repetirse con dos personas a la vez; ahora se reserva con candado (`estudio/numero.ts`, también para los de la Agenda).
- **Búsqueda** armada con el texto en el SQL: ahora con parámetros, sin tildes ni mayúsculas, y encuentra por pasaporte.
- **Informes vencidos** en Estadísticas y CSV usaban 6 meses fijos: ahora `pacs_vigencia_meses`.
- **CSV** mostraba el estado interno (`en_proceso`) y el del informe (`final`): ahora sus nombres.
- **Crear** no comprobaba que el radiólogo existiera y estuviera activo; y «urgente» dependía de la pantalla: ahora prioridad urgente/STAT lo marca en el servidor.
- **Aviso de urgente**: el HTML del correo no escapaba el nombre del paciente ni el tipo.
- **Cancelar** no guardaba el motivo: ahora queda en observaciones y en la bitácora.
- **Lista móvil**: el flujo de trabajo y las fichas de modalidad se salían de la pantalla.
- **Eliminar imagen** borraba el archivo del disco sin vuelta atrás: ahora queda en la papelera (`deleted_at`).
- **Subidas a la vez**: el conteo de imágenes y el orden podían pisarse; ahora con candado por estudio.
- **Imágenes de un estudio cancelado**: el visor ofrecía eliminar; ahora no se cambian hasta reabrirlo.
- **Medidas de la imagen** (ancho × alto) se leen de la cabecera al subir, también para GIF y WEBP.
- **Collage pixelado**: el CRM armaba la lámina a 200/300 ppp y, si el PNG pasaba de ~7 MB (límite viejo del PHP), bajaba
  la resolución hasta la de la vista previa. Ahora: calidad nativa, reducción por pasos, envío como archivo (hasta 60 MB; si
  el PNG pasa de 55 MB, JPG al 95 %, nunca menos resolución). Probado: rejilla de 2 px de una imagen de 3000 px, nítida.
- **Mosaico desproporcionado** (7 imágenes, todas las esquinas): estiraba los espacios para llenar la tira. Ahora árbol de cortes.
- **Cuadrícula de 6 en horizontal** salía 2 × 3: ahora columnas ≥ filas en horizontal (y al revés en vertical).
- **Marco de mosaico** recortaba siempre la principal: ahora respeta «Completas».
- **Informe guardado dos veces a la vez** (autoguardado + Ctrl+S, o dos pestañas): podía crear dos informes del mismo estudio o saltar versiones. Ahora candado por estudio y aviso si otra pestaña lo guardó después de abrirlo (no lo pisa).
- **Firmante y plantilla** no se validaban del todo: ahora el firmante debe ser un médico activo y la plantilla existir.
- **Insertar cuadro** pedía filas y columnas con `prompt()` del navegador: ahora panel con ancho, posición, bordes y encabezado (recuerda lo último).
- **Tamaño de letra** en el editor: mostraba un valor que no era el real; ahora 11 pt por defecto, como el PDF.
- **Re-editar** un informe de un estudio cancelado: ahora se pide reabrir el estudio primero.
- **QR del PDF**: el CRM, si faltaba el paquete del QR, lo pedía a un servicio externo (api.qrserver.com) con el enlace del paciente; ahora siempre se genera dentro del documento.
- **Orden de plantillas**: era global por modalidad (arrastrar la tarjeta 3 contra la 40 no tenía efecto en el informe, que filtra por tipo). Ahora se ordena dentro del tipo de estudio.
- **Arrastrar con el mouse** para ordenar y clasificar no servía en tablet ni celular: ahora Subir/Bajar y un selector de categoría por estudio.
- **Editor de plantilla** en un modal con 4 editores apretados: ahora página con la hoja del PDF y barra fija; la vista previa ya no depende de mPDF.
- **Correo del paciente** vacío al enviar desde la lista: ahora siempre precargado (y el teléfono).
- **Collage adjunto** salía como PDF re-rasterizado: ahora va el archivo original, a su resolución.
- **Envío por lote** mandaba un correo por estudio: ahora uno por paciente con todos sus informes.
- **Categorías**: el CRM no impedía repetir un nombre con otras mayúsculas; ahora sí.
- **Verificación**: la IP del límite ya no sale de cabeceras que escribe el visitante (usa la de la conexión); las imágenes y el PDF se entregan por la API comprobando que el archivo sea de ese estudio.

## Diferencias aceptadas
- Plantillas: enviar a la papelera marca `deleted_at` en `pacs.plantillas_informe` (no copia a `papelera_pacs_plantillas`); la restauración va con el módulo Papelera.
- El tamaño de letra del editor es una lista en pt (8–36) en vez del campo escribible del CRM; el menú contextual propio de cuadros del CRM (clic derecho) se reemplaza por el menú de la librería al pulsar una celda (mismas opciones).
- Eliminar marca `deleted_at` (regla del proyecto) en vez de copiar a `papelera_pacs`; se restaura desde Papelera (módulo propio).
- Las miniaturas salen por la API con sesión; las imágenes que siguen en el CRM se verán aquí tras la copia de archivos (`docs/pendientes-produccion.md`).

## Notas para soporte
- **Estructura** (una subcarpeta por sección, ≤ 300 líneas por archivo):
  - Shared `packages/shared/src/pacs/` (catalogo.ts: modalidades, estados, prioridades, vigencias; tipos.ts).
  - API `apps/api/src/modulos/pacs/`: `comun.ts` (permisos, bitácora, vigencia), `acciones.ts` (registro GET/POST que despacha la ruta
    `app/api/pacs/[accion]/route.ts`), `catalogos.ts`, `lista/` (filtros, filas, lista, pulso, estadísticas, csv, historia),
    `estudio/` (leer, crear, numero, urgente, estados), `imagenes/` (ver). Las rondas siguientes agregan `imagenes/`, `informe/`,
    `plantillas/`, `envios/`, `retencion/`, `ia/` y sus acciones en `acciones.ts`.
  - Web `apps/web/src/modulos/pacs/`: `api.ts`, `acciones.ts`, `comun/piezas.tsx`, `lista/`, `historia/`, `nuevo/`, CSS por sección.
- Migraciones reservadas para PACS: 040–049 (pacs-1 no necesitó ninguna).

## Diseño de la hoja (doc-4a, Carlos, 19-dic-2026)
- [x] El PDF sale con el diseño de Plantillas › Diseño de la hoja si «Usar el diseño nuevo» está encendido al firmar; el
      documento guarda ese diseño (`diseno_id`, migración 130) y lo firmado antes sale con la hoja de siempre. Prueba e2e 22.

## Lo firmado queda fijo (pacs-m1, Carlos, 19-dic-2026, «Si aprobados»)
- [x] **Lado** del estudio (derecho, izquierdo, bilateral o no aplica; migración 132): se elige al crear y en «Datos del
      estudio»; sale en la lista, la vista rápida, la hoja de contacto del collage y la ficha del PDF. Al firmar, si el texto
      del informe solo nombra el otro lado, se avisa antes («Firmar de todos modos» / «Revisar el informe»).
- [x] **Bloqueo tras la firma:** con el informe firmado no se suben ni borran imágenes, no se guardan collages y no cambia
      el lado (la API responde 409 y la pantalla lo explica). Para cambiarlos se re-edita el informe.
- [x] **Cada versión firmada guarda sus imágenes y su QR** (`informes_versiones.archivos` y `qr_token`). El QR de una
      versión vieja responde «Versión reemplazada» y el del informe en corrección, «Informe en corrección». El correo solo
      adjunta los collages de la versión vigente y la verificación solo muestra esas imágenes.
- [x] **El PDF enviado lleva la marca del informe firmado** (`ecognia-pacs:<QR>` en sus propiedades); el servidor la revisa
      y guarda en la bitácora la huella SHA-256 de cada PDF y los collages adjuntos.
- [x] **«Informado» y «Entregado» exigen el informe firmado.** «Entregado» a mano pide a quién se entregó y deja su entrega
      en la Actividad.
- [x] Abrir un estudio y pedir los datos del PDF quedan en la bitácora (una vez cada 10 minutos por persona y estudio).
- [x] Tras el re-auditor: la API también exige confirmar el lado (409 `lado_discrepa` sin `lado_confirmado`; la bitácora
      dice que el médico lo confirmó), «Entregado» no se repite, cada estudio de un envío deja su línea en la bitácora y el
      rechazo del PDF también, y cambiar el lado con collages guardados avisa que hay que volver a guardarlos.
- Pruebas: `packages/shared/test/pacs-m1-lado.test.ts`, `apps/api/test/pacs-m1-pdf.test.ts`, e2e 24.
- Límite conocido: los informes firmados antes de la migración 132 no guardan sus imágenes por versión (se toman todas) y
  su versión 1 no tiene QR propio (el QR impreso apunta a la última versión).

## Envío completo de imágenes (pacs-e1, Carlos, 19-dic-2026, «Si aprobados»)
- «Enviar al paciente» › **Imágenes que acompañan el informe** (`Alternar`): **Collages** (todos los de la versión
  firmada, marcados), **Todas las imágenes** (los JPG/PNG/WebP originales, a calidad nativa) o **Solo el informe**. Cada
  archivo con su miniatura y su casilla; «Quitar todas / Marcar todas». Lo que se marca al abrir viene de Configuración ›
  PACS › Correo al paciente (`pacs_envio_imagenes`, por defecto Collages).
- Peso a la vista antes de enviar. **Tope único: 20 MB por correo** (PDF + imágenes). Si pasa, el botón Enviar espera a
  que se quiten imágenes o se active «Mandarlas por el enlace seguro» (el paciente las descarga del enlace del correo);
  la API mide de nuevo y responde 413 si no se eligió. Nada se recorta en silencio (I11).
- Con más de 10 archivos se ofrece un solo `.zip`. Nombres legibles: `<número del estudio>_img-03.png`,
  `_collage-01.png`. El DICOM nunca va adjunto. WhatsApp manda solo el enlace.
- Solo se aceptan archivos de la versión firmada vigente (un id ajeno da 409); en los informes firmados antes de pacs-m1,
  los subidos hasta la firma (PAC-15). El adjunto del informe tiene que ser un PDF de verdad (`%PDF-` … `%%EOF`, PAC-12).
- Bitácora (`pacs_envio_email`): modo, ids enviados (y si fue en .zip) y omitidos con su motivo (no elegida, enlace, no
  está en disco).
- WhatsApp sin API: se abre wa.me con el mensaje y luego se pregunta «¿Lo enviaste por WhatsApp?». Solo con «Sí, lo envié»
  se registra la entrega (acción `whatsapp_enviado`, permiso `puede_informar_pacs`, PAC-17).
- Tras la re-auditoría: el portal del QR muestra lo mismo que el correo en los informes viejos (PAC-18); si las imágenes
  van por el enlace, el correo se lo dice al paciente (PAC-19); si una imagen elegida no está en el servidor, el envío se
  detiene con 409 en vez de salir sin ella (PAC-20); «Sí, lo envié» solo vale si se abrió WhatsApp a ese teléfono en las
  últimas 24 h y no duplica la entrega (PAC-21).
- Envío por lote: el mismo `Alternar` de 3; si lo de un paciente pasa del tope, va por el enlace y el resumen lo dice.
- Subidas: Next solo pasaba los primeros 10 MB y la imagen llegaba vacía. Ahora `middlewareClientMaxBodySize` es 60 MB y
  `middleware.ts` pone el tope real: 15 MB por petición y 60 MB para el collage.
- Pruebas: `packages/shared/test/pacs-e1-envio.test.ts`, `apps/api/test/pacs-e1-envio.test.ts`,
  `e2e/flujos/25-pacs-envio-imagenes.spec.ts` (3 collages, 12 imágenes, 413, enlace, id ajeno, PDF falso, WhatsApp confirmado).

## Tailwind · parte A (twm-pacs-a, Carlos, 19-dic-2026, «Aprobar lo recomendado»)

- Bandeja, estudio, visor, envío y portal pasan a Tailwind y piezas del kit. Se borran `pacs-pulso.css`,
  `pacs-tabla.css`, `estudio/estudio.css`, `estudio/visor/visor.css`, `estudio/zona-drop.css` y `envio/envio.css`;
  `pacs.css` queda solo con las reglas que usa la parte B (informe, plantillas, historia), que se van en twm-pacs-b.
- Decisiones 1–9 aprobadas: el pulso pasa a `FranjaResumen` (4 cifras + gráfica plegable); la modalidad es texto neutro
  con un punto de color, «Por informar» va en tono aviso y el avatar es neutro; la fila queda en estado + «Urgente», con
  las acciones «Vista rápida» y ⋯; el estudio lleva migas, cabecera del kit y una sola acción principal (sin «Volver»);
  el visor usa los tokens `--color-visor-*`, herramientas de 48 px en táctil y el deslizador de `components/ui`; las
  piezas compartidas para la parte B quedan en `comun/` (`Bloques.tsx`, `clases.ts`); en el portal, «En proceso» va en
  tono aviso; el ticket queda fuera de esta ronda. Cero `style={{}}`, salvo la transformación de la imagen del visor.
- Tokens y utilidades propias en `estilos/tokens-pacs.css` (colores por modalidad, visor, zona de subida, filas).
- «Exportar CSV del filtro» sale una sola vez: el botón «Exportar CSV» de la barra de la lista (ya no está en el menú ⋯).
- Arreglado: el indicador «enviando» del pie del envío ahora usa `Spinner` (SIS-9) y «Exportar CSV» ya no sale repetido.
- `auditar-kit` marca ⚠ «Oscuro» en PACS: son los colores de papel de las hojas de la parte B (informe, plantillas,
  collage), que siguen como estaban. Se resuelve en twm-pacs-b.
- Para la parte B: varios ajustes de espaciado tocan piezas del kit y no PACS (los `Chip` y el `Interruptor` a 48 px en
  táctil, `gap-2` en `.ck-fila__acts`); en PACS se puso `pointer-coarse:min-h-12` en los chips de modalidad.
- Arreglo del kit en esta ronda: el menú ⋯ (`kit/Menu.tsx`) se cierra al elegir una opción que es enlace (antes quedaba
  abierto sobre la pantalla nueva, en todo el CRM). Pendiente del kit: `PestanasGoo` a 240 px parte las etiquetas y sus
  flechas se ven sin responder.

## Tailwind · parte B (twm-pacs-b, Carlos, 21-dic-2026, «Aprobar lo recomendado»)

- Informe, editor Quill, nuevo estudio, plantillas (tarjetas, tabla, clasificar, editor), historia de imágenes,
  asistente de IA, retención y collage (con el Layout libre) pasan a Tailwind y piezas del kit. Se borran 12 hojas:
  `pacs.css`, `editor/editor.css`, `informe/informe.css`, `nuevo/nuevo.css`, `plantillas/plantillas.css`,
  `plantillas-2.css`, `seg.css`, `historia/historia.css`, `ia/ia.css`, `retencion/retencion.css`,
  `estudio/collage/collage.css` y `libre/libre.css`. CSS viejo 14 625 → 13 978 líneas.
- Ajustes 1–9 aprobados: el informe es una sola caja por sección (número + título) sin marco gris alrededor de la hoja;
  cabecera común (migas + `CabeceraEstudio`) en informe, nuevo estudio y editor de plantilla; los selects pasan a
  `Seleccion` del kit; barra fija común `comun/BarraAcciones.tsx` (estado a la izquierda, una acción principal y ⋯ en
  celular); «Urgente» solo aparece con prioridad normal; plantillas con `PestanasGoo`, `Alternar` y `Vacio`, y
  «Clasificar» en el menú ⋯; la historia usa `TarjetasCifra` y un «Sin imágenes» compacto; collage y Layout libre solo
  con Tailwind; la animación de subida dura 280 ms y hay 8 px entre ícono y texto.
- Utilidades propias en `estilos/tokens-pacs-informe.css` (piel de Quill, alturas y zoom de la hoja),
  `tokens-pacs-plantillas.css` (tarjeta, arrastre, categorías) y `tokens-pacs-collage.css` (rejilla, hoja, guías).
- Arreglo de paso: las hojas de Quill se cargan en la capa `base` (`estilos/quill.css`); sin capa le ganaban a las
  utilidades y la barra del editor quedaba gris oscuro en el tema oscuro (también en Notas y Médico-legales).
- `auditar-kit`: PACS al 100 % (sin el ⚠ «Oscuro»). e2e de PACS (22, 24 y 25) en verde.

## inf-1 · Campos y hoja única: la base (Carlos, 21-dic-2026, plan `docs/plan-informe-pacs.md`)

- `packages/shared/src/pacs/unidades.ts`: unidades por magnitud (mm, cm, ml, cc, cm/s, m/s, s, ms, %, °, lpm),
  conversión dentro de la misma magnitud (mm ↔ cm) y volumen de elipsoide (× 0,523, en ml).
- `campos.ts`: los 5 tipos de campo (lista con opción por defecto y «escribir otro», número con unidades permitidas y
  rango, medida 3D con volumen, texto corto y dato del estudio) validados con Zod; texto visible, llenado, fuera de
  rango y cambio de unidad que convierte lo escrito.
- `hoja.ts`: campos dentro del HTML (`<span data-campo>`), resumen por sección (pendientes, obligatorios vacíos, fuera
  de rango), datos del estudio y la hoja única ↔ 4 secciones (`unirHoja` / `separarHoja`) sin perder nada.
- API: `htmlSeguro` deja pasar solo campos con JSON válido; **al firmar, los campos pasan a texto normal** y la versión
  firmada queda fija. Sin migración: el informe sigue guardado en sus 4 secciones.
- Pruebas: `packages/shared/test/pacs-campos.test.ts` (14) y `apps/api/test/inf-1-campos-html.test.ts` (3).
- Sigue **inf-2**: la hoja única en la pantalla del informe (TipTap, títulos fijos, barra completa, índice y Tab).

## inf-2 · La hoja única en la pantalla del informe (Carlos, 21-dic-2026)

- `apps/web/src/modulos/pacs/hoja/`: una sola hoja (TipTap) con **Técnica empleada**, Hallazgos, Impresión diagnóstica y
  Recomendaciones. Los títulos son fijos: no se escriben, no se borran ni se mueven (esquema estricto + filtro de
  cambios); seleccionar todo y borrar vacía el texto y deja los títulos.
- **«Técnica empleada»**, sin «radiológica»: el módulo abarca todas las imágenes médicas (sonografía, resonancia…)
  (Carlos, 21-dic-2026). El nombre vive en `SECCIONES_INFORME` (shared) y sale igual en la pantalla y en el PDF.
- Campos dentro del texto: ámbar si faltan, subrayado si están llenos, ondulado rojo fuera de rango, gris los datos
  del estudio (se llenan solos: paciente, edad, sexo, lado, fecha, indicación, solicitante, estudio, modalidad). Al
  elegirlos (clic o **Tab**) se abre su ventanita: lista, número con **mm ↔ cm** (convierte lo escrito), medida 3D con
  volumen, texto. **Enter** guarda y pasa al siguiente pendiente; **Esc** vuelve al texto; **Shift+Tab** el anterior.
- Índice a la izquierda (xl) o fila deslizable arriba (celular): cada sección con lo que falta o ✓, avance de campos.
- Barra como Word: deshacer/rehacer, fuente, tamaño, A+/A−, negrita, cursiva, subrayado, tachado, superíndice,
  subíndice, mayúsculas/minúsculas (Tipo oración, minúsculas, MAYÚSCULAS, Cada Palabra, aLTERNAR; **Shift+F3**), color de
  letra, resaltado, alineación, viñetas, numeración, sangría, interlineado 1 / 1,15 / 1,5 / 2 y espacio antes/después,
  cita, copiar formato (doble clic: varias veces), borrar formato, cuadro (filas, columnas, combinar), símbolos (± ° × µ
  ≤ ≥ → …), ＋ Campo, ＋ Dato, buscar y reemplazar (**Ctrl+F**), pantalla completa y contador de palabras.
- Compatibilidad: lo guardado por Quill (listas `data-list`, clases `ql-*`) se abre sin perder formato
  (`hoja/compat.ts`); se sigue guardando en las 4 secciones, así que guardado, versiones, firma, PDF, IA y plantillas
  no cambian. La API acepta `font-family` (sin comillas ni url).
- Firmado o cancelado: la hoja queda de solo lectura y los campos se ven como texto.
- Prueba: `e2e/flujos/26-pacs-hoja.spec.ts` (informe anterior, títulos fijos, Tab/Enter con mm ↔ cm, guardar).
- Pendiente: el editor de plantillas aún usa Quill (**inf-3** lo pasa a esta hoja y borra el CSS de Quill); frases «/» y
  aviso de campos pendientes al firmar en **inf-4**.
- Carlos aprobó cómo se ve (21-dic-2026, «Apruebo como se ve»).

## inf-3 · Plantillas con la misma hoja y constructor de campos (Carlos, 22-dic-2026)

- El editor de plantillas usa la **misma hoja** que el informe (`EditorHoja modo="plantilla"`): títulos fijos, la barra
  como Word y los campos; lo que se ve en la plantilla es lo que sale en el informe.
- **＋ Campo** inserta un campo del tipo elegido (lista, número con unidad, medida 3D, texto) con un id libre y abre su
  **constructor**: tipo, nombre (se ve en el índice y en el aviso antes de firmar), opciones y la de por defecto,
  «Escribir otro…», unidad inicial y unidades permitidas (mm/cm…), decimales, rango de referencia, volumen, ayuda y
  obligatorio. Cada cambio se valida con el mismo esquema de la API (`campoSchema`); si no cuadra, se dice qué.
  «Quitar campo» lo borra. **＋ Dato** pone un dato del estudio que se llena solo al redactar.
- Al aplicar la plantilla en un informe, los campos se llenan con Tab; fuera del rango se marcan en rojo.
- Se quitó el editor Quill de PACS (`editor/EditorPacs.tsx`, `Paneles.tsx`, `cuadro.ts`) y su CSS
  (`tokens-pacs-informe.css` queda solo con el HTML guardado mostrado fuera de la hoja). Notas y Médico-legales siguen
  con su Quill.
- shared: `TIPOS_CAMPO`, `campoDeTipo`, `cambiarTipo` (conserva id, nombre, ayuda y obligatorio) e `idCampo`.
- Pruebas: `packages/shared/test/pacs-constructor.test.ts` (4) y `e2e/flujos/27-pacs-plantilla-campos.spec.ts`.
- Queda para **inf-3b** (necesita migración, se le propone a Carlos): variantes normal / patológica ligadas, versiones
  de la plantilla con «Restaurar» y estadísticas de uso. Duplicar y activar/desactivar ya existían.
- Carlos aprobó cómo se ve el constructor (22-dic-2026, «Apruebo como se ve»).

## inf-4 · Frases rápidas «/» y aviso antes de firmar (Carlos, 22-dic-2026)

- **Frases rápidas** (`pacs.frases`, migración 133): atajo sin espacios, título, modalidad (o todas), sección (o
  cualquiera), activa y el texto con sus campos. Se administran en **Plantillas › Frases rápidas**
  (`/pacs/plantillas/frases`, pide `puede_editar_pacs`): crear, editar (la misma barra y el mismo constructor de campos
  que la hoja), activar/desactivar y borrar (lógico). El atajo no se repite en la misma modalidad y sección.
- En el informe y en el editor de plantillas, **«/» y el atajo** abren la lista con las frases de la modalidad del estudio
  y de la sección del cursor (las más específicas primero; sin tildes ni mayúsculas). ↑ ↓ eligen, Enter o Tab ponen, Esc
  cierra. La frase reemplaza «/atajo», sus campos reciben un id libre, los datos del estudio se llenan solos y el cursor
  queda en el primer campo por llenar.
- **Aviso antes de firmar** (E4): lista los campos vacíos (primero los obligatorios) y los que se salen del rango, con su
  sección. «Ir al campo» vuelve a la sección; «Firmar de todos modos» firma y los vacíos salen como «___». Las secciones
  obligatorias (Hallazgos, Impresión) siguen sin poder firmarse vacías. Al firmar, los campos pasan a texto (inf-1).
- shared: `pacs/frases.ts` (`fraseSchema`, `frasesPara`, `consultaBarra`) y `pacs/aviso.ts` (`avisoFirma`).
- Pruebas: `pacs-frases.test.ts` (3), `pacs-aviso.test.ts` (2) y `e2e/flujos/28-pacs-frases.spec.ts`.
- Carlos aprobó cómo se ve (22-dic-2026, «Apruebo como se ve»).

## inf-3b · Variantes ligadas, versiones y uso de las plantillas (Carlos, 22-dic-2026)

- **Variante ligada** (`pareja_id`, migración 134): en el editor, «Variante patológica ligada» (o normal) elige una
  plantilla de la misma modalidad y la otra clasificación (primero las del mismo tipo). Se liga en los dos sentidos y
  cambiar la clasificación la suelta. En el informe, con una plantilla aplicada que tiene pareja, «Pasar a patológica /
  normal» cambia el texto por el de la variante y **conserva lo llenado** en los campos (mismo id, o mismo nombre y tipo;
  lo que no cabe —otra unidad, una opción que no existe— queda como en la variante).
- **Versiones** (`pacs.plantillas_versiones`): antes de cada cambio de texto, nombre o clasificación se guarda cómo
  estaba, con quién y cuándo. «Versiones» en el editor las lista; «Ver» abre el documento con datos ficticios y
  «Restaurar» vuelve a esa versión guardando antes la actual (nada se pierde). Bitácora `pacs_plantilla_restaurar`.
- **Uso**: cuántos informes aplicaron la plantilla, cuántos ya firmados y la última vez (de `pacs.informes.plantilla_id`).
  Sale en la cabecera del editor, en las tarjetas y en la tabla («12 usos · variante ligada»).
- Duplicar, activar/desactivar y la vista previa con datos ficticios ya existían.
- shared: `conservarCampos` (`pacs/variantes.ts`), `VersionPlantillaPacs`, `pareja`, `usos`, `firmados`, `ultimoUso`.
- Pruebas: `pacs-variantes.test.ts` (3) y `e2e/flujos/29-pacs-plantillas-variantes.spec.ts`.
- Carlos aprobó cómo se ve (22-dic-2026, «Apruebo como se ve»).

## ia-inf-1 · Proveedores, instrucciones de experto y banco de casos (Carlos, 22-dic-2026)

- **Configuraciones › Inteligencia › IA y APIs** (nueva, solo superadministrador; el área deja de estar «en espera»):
  - proveedor del asistente: Claude (de fábrica), ChatGPT o Gemini;
  - por proveedor, la clave (secreta: nunca vuelve a la pantalla, vacío = se conserva) y el modelo, con sugerencias;
  - «Probar la conexión» con lo guardado y «Dónde se usa» (PACS, Evaluación médica, Gasto Express, cada uno con su
    estado y un enlace a su sección). «Asistente IA» (Eco) sigue pendiente.
- **ChatGPT** (`pacs/ia/openai.ts`, Chat Completions con JSON estricto). Solo el asistente del informe: Evaluación y
  Gasto Express leen documentos con Claude o Gemini (`configIaDocumentos` usa el que tenga clave).
- **Instrucciones de experto** fijas y primero (se guardan en caché): especialista en imágenes médicas, 4 secciones,
  clasificaciones solo si los datos alcanzan, el lado respetado y **nunca números inventados**. Lo que falta llega como
  marca (`[[medida: Lóbulo derecho | mm]]`, `[[opcion: …]]`, `[[medida3d: …]]`, `[[texto: …]]`) y pasa a **campo de la
  hoja** en ámbar (`camposDeIa`). Ya no dicen «radiológico».
- Claude: búsqueda web `web_search_20260318` y, si no logra cumplir el formato, pide intentar de nuevo.
- **Banco de casos** (`pacs/ia-banco-casos.ts`): 30 casos ficticios, 15 tipos de estudio × normal y con hallazgo, con
  `calificarIa` (secciones, medidas no dadas, «radiológico», markdown, lado y lo propio de cada caso). La medición
  automática contra el banco llega en ia-inf-4.
- Pruebas: `pacs-ia.test.ts` (7) y `e2e/flujos/30-ia-apis.spec.ts`.
- Carlos aprobó cómo se ve (22-dic-2026, «Apruebo como se ve»).

## ia-inf-2 · Panel del asistente con «Ver cambios» (Carlos, 22-dic-2026)

- El panel «Asistente de IA» del informe tiene tres modos (`Alternar`):
  - **Redactar**: qué estudio y cómo salió (opcional) → borrador de las 4 secciones;
  - **Con hallazgo**: el hallazgo con sus medidas y su lado (obligatorio) → hallazgos, impresión y recomendaciones;
  - **Revisar** (`ia_revisar`, `pacs/ia/revisar.ts`): observaciones de lado, medidas, seguimiento, contradicciones y
    ortografía, cada una con el cambio exacto si se puede (`buscar` → `reemplazar`, validado contra lo escrito).
- **Ver cambios** (`VerCambios.tsx`, antes «Sugerencia»): nada entra solo. Por sección, «Cambios» (lo quitado tachado en
  rojo, lo agregado subrayado en verde; `diffTexto`, palabra por palabra) o «Propuesta» (con los campos en ámbar), y
  «Insertar» por sección o «Insertar en el informe». Las secciones sin cambios no salen; cuenta los campos por llenar.
- **Revisión** (`Revision.tsx`): «Aplicar» cambia solo ese fragmento en la hoja (`aplicarCambioIa`, nunca dentro de una
  etiqueta); si el texto ya cambió avisa y lleva a la sección. Las observaciones sin cambio exacto: «Ir a la sección».
- La ficha que recibe la IA ahora incluye el lado del estudio. «Revisar» cuenta en el tope diario (`pacs_ia_revisar`).
- Pruebas: `pacs-ia-diff.test.ts` (5) y `e2e/flujos/31-pacs-asistente-ia.spec.ts` (proveedor simulado).
- Carlos aprobó cómo se ve (22-dic-2026, «Apruebo como se ve»).

## ia-inf-3 · «Lo que recuerdo» y biblioteca con citas (Carlos, 22-dic-2026)

- **Lo que sabe la IA** (botón «Lo que recuerdo» del panel; `MemoriaIa.tsx`), con `Alternar`:
  - **Lo que recuerdo** (`pacs.ia_memoria`, migración 135): preferencias tuyas y de la clínica (estilo, unidades, frase
    habitual, clasificación, otro), máx. 300 caracteres y 60 por dueño. Las de la clínica solo las cambia quien tiene
    `puede_cfg_pacs`. Agregar, editar y olvidar.
  - **Aprender de este informe** (`ia_aprender`, gasta una consulta): la IA propone hasta 4 preferencias generales que ve
    en lo escrito (nunca datos del paciente) y **cada una se guarda solo con «Recordar»** (decisión E7).
  - **Biblioteca**: resúmenes curados con su fuente (ACR TI-RADS 2017, BI-RADS 5.ª ed., O-RADS US 2022, LI-RADS 2018,
    SRU 2003, SVS/AVF 2011, KDOQI 2006, Fleischner 2017, Bosniak 2019; `pacs/ia-biblioteca.ts`), con buscador.
- **Cada pedido** (Redactar, Con hallazgo, Revisar y chat) lleva, después de las instrucciones fijas en caché, la memoria
  (las del médico mandan sobre las de la clínica) y hasta 3 guías, la plantilla del mismo tipo y 2 frases propias,
  numeradas [F1]… (`ia/biblioteca.ts`, búsqueda por palabras sin IA). «Ver cambios» muestra «Consultó: …» con las
  fuentes usadas; en el chat [F1] pasa a «(fuente)». Dentro del informe no se citan.
- Pruebas: `pacs-ia-biblioteca.test.ts` (2) y `e2e/flujos/32-pacs-memoria-ia.spec.ts`.
- Carlos aprobó cómo se ve (22-dic-2026, «Apruebo como se ve»).

## ia-inf-4 · Casos parecidos y medición contra el banco (Carlos, 22-dic-2026)

- **Casos parecidos** (decisión E8): cada pedido suma hasta 2 informes firmados de la clínica del mismo tipo y modalidad,
  de otros pacientes, como ejemplo de estilo («no copies sus hallazgos ni sus medidas»). Antes de salir del servidor
  pasan por `anonimizarIa` (nombre, apellidos, cédula, pasaporte, teléfonos y fechas). Salen como fuente «Informe firmado
  de la clínica (anónimo)».
- **Medir con el banco de casos** (Configuraciones › Inteligencia › IA y APIs, `MedicionBanco.tsx`; `ia_medir` e
  `ia_mediciones`, `pacs/ia/medir.ts`, tabla `pacs.ia_mediciones`, migración 137): pasa los 30 casos ficticios por el
  proveedor y el modelo guardados, con las mismas instrucciones y guías (sin memoria ni casos de la clínica, para que sea
  comparable), de a 3 en segundo plano, y califica con `calificarIa`. Muestra aprobados, el porcentaje, los casos que
  fallaron con su motivo y las 5 mediciones anteriores. Solo superadministrador; no gasta las consultas del día.
- Pruebas: `pacs-ia-casos.test.ts` (2) y `e2e/flujos/33-ia-medicion-banco.spec.ts` (proveedor simulado).
- Carlos aprobó cómo se ve (22-dic-2026, «Apruebo como se ve»).

## map-0 · Maquetas del mapa vascular unificado (22-dic-2026)

- `docs/maquetas/mapa-vascular.html` (datos ficticios, dibujos propios): pantalla del recorrido por etapas en escritorio
  y tablet, un dibujo por región (miembros inferiores, cuello, miembros superiores, abdomen) con capas Arterial / Venoso
  / Ambos, y la pieza «Mapa vascular» en la hoja impresa (color y blanco y negro).
- Carlos aprobó lo recomendado (22-dic-2026): M1 vasos en neutro, M2 un lado completo y luego el otro, M3 venoso
  primero, M4 la capa apagada tenue.

## map-1 · Base del mapa vascular (22-dic-2026)

- **Catálogo único** (`packages/shared/src/pacs/mapa-catalogo.ts`): 4 regiones, 17 etapas y los segmentos de cada una,
  con sistema (arterial o venoso), par o único y el corte de reflujo de cada vena (1 s femoropoplíteas, 0,5 s el resto).
- **Recorrido** (`mapa-datos.ts`, `recorridoMapa`): solo las etapas de los sistemas del estudio; por lado (M2) con su
  conclusión; abdomen etapa por etapa. `avancePaso` cuenta lo marcado y lo dado por normal.
- **Datos** (`datosMapaZ`): un hallazgo por segmento y lado, con medidas (reflujo, diámetro, altura, VPS, VDF, onda,
  placa, flujo) y el grado que eligió el médico; la API rechaza un vaso de otra región, de un sistema que el estudio no
  incluye, sin lado o con un hallazgo que no corresponde.
- **Cálculos** (`mapa-calculos.ts`), cada uno con su criterio citado: reflujo y perforante (SVS/AVF 2011), estenosis
  periférica por cociente de VPS, carótida interna por la SRU 2003 (con aviso si cociente o VDF no apoyan) e índice
  tobillo-brazo. El sistema propone; el médico decide.
- **Tabla `pacs.mapas`** (migración 138): una fila por versión, `cobro` orden/pendiente, `congelado`. Acciones
  `mapa` (GET), `mapa_crear`, `mapa_guardar` y `mapa_version` (`pacs/mapa/mapa.ts`), con el permiso de informar.
  Se habilita si el ítem del estudio, el de su orden o una línea de la factura de la orden es un «Mapeo vascular»; sin
  él, «Agregar mapeo» pide confirmar y queda **pendiente de cobro** (D3). Al firmar el informe el mapa se congela;
  corregirlo crea la versión siguiente con su motivo (I4).
- **Ítems:** sección «Mapa vascular» (`SeccionMapeo.tsx`, columna `finanzas.items.mapeo_region`): «Es un mapeo
  vascular» con la región; el ítem no crea su propia cita.
- Queda para map-2: la pestaña «Mapa vascular» del estudio, el dibujo, «Pasar al informe», la pieza en la hoja y el
  pendiente de cobro en Caja y Agenda (sin entregar hasta cobrarlo).
- Pruebas: `pacs-mapa.test.ts` (11) y `e2e/flujos/34-pacs-mapa-base.spec.ts`.

## map-2a · Mapa de miembros inferiores en pantalla (22-dic-2026)

- **Ruta `/pacs/:id/mapa`** (`apps/web/src/modulos/pacs/mapa/`), con el permiso de ver PACS; se edita con el de
  informar, con el estudio abierto y el mapa sin firmar.
- **Empezar:** con el servicio en la orden o la factura, «Empezar el mapa»; sin él, «Agregar mapeo» con confirmación
  (pendiente de cobro). Se elige venoso y arterial, solo venoso o solo arterial.
- **Recorrido:** las etapas del lado con su avance (M2/M3); los vasos de proximal a distal. Cada vaso abre su tarjeta:
  - el estado con un toque;
  - solo las medidas de ese estado;
  - lo que propone el sistema con su criterio, y «Tu grado» si el médico no está de acuerdo.
- **Otros pasos:**
  - las perforantes se agregan una por una, con su altura;
  - el ITB es opcional;
  - la conclusión de cada lado tiene «Usar el resumen».
- **Atajos y guardado:** «Resto de la etapa normal», atajos N, ↑/↓ y D/I, y autoguardado a los 1,2 s que avisa si
  otra pestaña cambió el mapa.
- **Dibujo** (`Dibujo.tsx`, `dibujo-mi.ts`), según M1 y M4: vasos en neutro, hallazgos en color, capas Arterial / Venoso /
  Ambos con la apagada tenue, y leyenda solo con lo que aparece. Tocar un vaso lo elige. En tablet y celular va arriba.
- **«Pasar al informe»** (`pacs/mapa-informe.ts`) escribe el bloque «Mapa vascular» en los hallazgos (por lado y etapa)
  y en la impresión diagnóstica:
  - las medidas van como campos llenos de la hoja;
  - lo no marcado sale como normal;
  - volver a pasarlo reemplaza solo ese bloque;
  - guarda con `guardar_informe` en borrador (mismas reglas y aviso de otra pestaña).
- **Ficha del estudio:** sección «Mapa vascular» (`estudio/MapaResumen.tsx`) con «Empezar el mapa», «Agregar mapeo» o
  «Abrir el mapa».
- **Congelado:** con el informe firmado el mapa es de solo lectura; al corregir el informe, «Corregir el mapa» crea la
  versión siguiente con su motivo.
- Pruebas: `pacs-mapa-informe.test.ts` (4) y `e2e/flujos/35-pacs-mapa-mi.spec.ts`.

## map-5 · Abdomen y cierre del mapa (22-dic-2026)
- Decisiones de Carlos: criterios de las guías vigentes y paso propio «Diámetros».
- Diámetros (`datos.diam`, cm, AP y transverso; se usa el mayor): aorta proximal, media y distal (ectasia 2,5–2,9 cm,
  aneurisma ≥ 3,0 cm, SVS 2018) e ilíacas comunes (aneurisma ≥ 1,85 cm). Etapa `ab-dia`, paso único después de las ilíacas.
- Renal (`abd: 'renal'`): ≥ 60 % con VPS > 200 cm/s y cociente renal/aorta > 3,5 (`vps_ao`); IR intrarrenal > 0,80 (`ir`).
  Mesentéricas (Moneta): tronco celíaco VPS ≥ 200, mesentérica superior VPS ≥ 275 → ≥ 70 %.
- Porta: sugiere hipertensión portal con calibre > 13 mm, velocidad < 16 cm/s o flujo hepatófugo (`flujo_alterado` ahora
  también en venoso, solo en vasos con `flujo`); el sentido se dice hepatópeto/hepatófugo. Hepáticas piden la onda.
  Gonadal: ≥ 6 mm con reflujo sugiere congestión pélvica.
- Navegación del abdomen: un botón por etapa (avance de todos sus lados) y el lado (Únicos, Derecho, Izquierdo) en la
  tarjeta. Dibujo con trazos propios por lado (`trazosPor`) y órganos de fondo; la tabla de la hoja dice el lado.
- Shared `pacs/mapa-abdomen.ts`; pantalla `mapa/Diametros.tsx` y `dibujo-ab.ts`. Pruebas `pacs-mapa-abdomen.test.ts` y e2e 39.
- Cierre con auditores. Contratos: no se abre otra versión del mapa con el informe firmado, el autoguardado deja al día
  la consulta, límites compartidos (`LIMITES_HALLAZGO`) con el error en español, y guardar no cambia los sistemas.
  Botones y espaciado: «Quitar perforante» pide confirmar, estados del vaso de 48 px en táctil, 8 px entre vasos y los
  grupos de Fístula con 8 dentro y 24 entre grupos. Fístula: venas aptas sin arteria medida dicen «Falta medir la arteria».
  Queda para Carlos: el radio de las cajas internas de PACS (T4, igual que la tarjeta).

## map-4 · Miembros superiores y mapeo para fístula (22-dic-2026)
- Decisiones de Carlos: paso propio «Fístula» por lado y criterios KDOQI 2019.
- «Empezar» ofrece «Mapeo para fístula de hemodiálisis» en miembros superiores (marcado si el servicio lo dice);
  `datos.fistula` agrega la etapa `ms-fav` antes de la conclusión de cada lado.
- Puntos: cefálica (muñeca, antebrazo, codo, brazo), basílica (antebrazo, brazo), radial en la muñeca y braquial en el
  codo; las venas llevan diámetro, con torniquete y profundidad. Brazo dominante, hiperemia reactiva y Allen.
- Cumple: vena ≥ 2,5 mm (o ≥ 2,0 mm con torniquete) a ≤ 6 mm de la piel; arteria ≥ 2,0 mm. Acceso propuesto, el más
  distal: radiocefálica → braquiocefálica → braquiobasílica (la basílica se transpone: su profundidad no la descarta) →
  sin vena adecuada. El médico decide (P0). Shared `pacs/mapa-fistula.ts`; pantalla `mapa/Fistula.tsx` y
  `dibujo-ms.ts`; tabla en la hoja (`pdf/mapa.ts`). Pruebas `pacs-mapa-fistula.test.ts` y e2e 38.

## map-3 · Mapa del cuello (22-dic-2026)

- **Región:** con el servicio en la orden se empieza en su región. Sin él, «Empezar» deja elegir **Miembros inferiores**
  o **Cuello**. En el cuello empieza en «Solo arterial»; la yugular se suma eligiendo «Venoso y arterial».
- **Recorrido por lado** (M2):
  1. Carotídeo: común, bulbo, interna y externa.
  2. Grosor íntima-media (opcional).
  3. Vertebral y subclavia.
  4. Yugular: interna y subclavia, solo si se explora lo venoso.
  5. Conclusión.
- **Carótida interna, consenso de la SRU (2003):** con estenosis o placa pide VPS, VDF y la VPS de la carótida común.
  - Propone menos del 50 %, 50–69 %, 70 % o más, u oclusión.
  - Si el cociente ACI/ACC o la VDF no coinciden con el grado de la VPS, lo avisa para que el médico lo revise.
  - La casi oclusión no se propone: la marca el médico en «Tu grado».
- **Vertebral:** estado «Flujo alterado» y «Sentido del flujo».
  - Retrógrado propone robo de la subclavia completo; bidireccional, robo parcial; ausente, sin flujo en la vertebral.
  - En el dibujo es un trazo verde de raya y punto.
- **Grosor íntima-media** de la carótida común, en mm: hasta 0,9 normal, más de 0,9 aumentado (ESH/ESC 2018) y 1,5 o
  más en rango de placa (Mannheim 2012). Entra al informe como campo y a la conclusión solo si está alterado.
- **Dibujo:** el de la maqueta aprobada en map-0, con la vertebral punteada porque corre por detrás.
  - `mapa/figuras.ts` junta la figura de cada región. La pantalla y la hoja impresa usan la misma.
  - Las regiones sin figura salen solo en el texto.
- **Informe:**
  - textos normales propios de cada etapa del cuello;
  - VDF, VPS de la común y sentido del flujo como campos;
  - el grado reemplaza al estado («Estenosis del 70 % o más», no «Estenosis, … estenosis del 70 %»), también en las
    piernas.
- **Hoja impresa:**
  - en la tabla, VDF, el flujo y la fila «Carótida común · GIM»;
  - debajo, la línea de criterios propia de la región.
- **Pruebas:** `pacs-mapa-cuello.test.ts` (8) y `e2e/flujos/37-pacs-mapa-cuello.spec.ts`.

## map-2b · El mapa en la hoja impresa y su cobro (22-dic-2026)

- **Hoja impresa y correo** (`pacs/pdf/mapa.ts`): después de «Hallazgos» va la sección numerada **«Mapa vascular»**:
  - el dibujo en vector (nítido a cualquier tamaño);
  - la tabla Lado · Segmento · Hallazgo (`filasMapa` en `pacs/mapa-informe.ts`);
  - la leyenda solo con lo que aparece, y la línea de criterios (SVS/AVF y cociente de VPS).

  Cada marca tiene su trazo (guion y grosor), así se lee en blanco y negro. Colores fijos de impreso. El correo, el
  portal y el QR llevan el mismo PDF. Esta ronda dibuja miembros inferiores; las demás regiones salen solo en el texto.
- **Cobro del mapeo agregado** (D3; Carlos eligió «Por facturar», 22-dic-2026), en `api/.../pacs/mapa/cobro.ts`:
  - «Agregar mapeo» deja su orden clínica `sin_factura` «Por facturar» con el ítem «Mapeo vascular» de la región
    (migración 139: `pacs.mapas.orden_id`);
  - sin ese ítem en Ítems no se puede agregar, y lo avisa.
- **Caja › Por facturar:** la fila trae el número del estudio. **«Facturar el mapeo»** abre la factura nueva con el
  paciente y la línea ya puestos (`/ventas/nueva?paciente=…&item=…`). Al emitirla, la línea adopta la orden del mapeo
  (la más vieja del paciente con ese ítem). Una línea de mapeo nunca abre un estudio ni una orden propios.
- **Agenda:** el panel de la cita marca el estudio con «Mapeo vascular por facturar».
- **Retención:** el informe se firma igual. Mientras la orden del mapeo no deje entregar, quedan retenidos el envío por
  correo y WhatsApp, el PDF final (sale como vista previa, sin firma, sello ni QR), el QR público y el portal. Funciona
  con fin-13 encendido; apagado, todo cuenta como legado.
- **Pantalla:** la insignia del mapa y de la ficha muestra el estado real del cobro (`CobroMapa.tsx`): por facturar,
  debe, pagado…
- Pruebas: `pacs-mapa-informe.test.ts` (5), `apps/api/test/map-2b-cobro.test.ts` (4) y
  `e2e/flujos/36-pacs-mapa-cobro-hoja.spec.ts`. El flujo con fin-13 encendido (retenido → facturar → pagado → se
  entrega) se probó a mano en la base de prueba.

## pl-pacs1 · Estilo por pieza (22-dic-2026)

- Plantillas › Diseño de la hoja, tarjeta **«Estilo de la pieza»**: se elige la pieza en la lista o tocándola en la vista
  previa (queda marcada con un borde punteado). Campos: fondo, color de la letra y de los títulos (muestras de papel y
  tinta + «Personalizado»), borde (sin borde, fino o doble, grosor 0,2–2 mm y color), radio 0–6 mm, relleno de los 4
  lados 0–15 mm, franja propia (arriba, izquierda o abajo; grosor 0,5–4 mm y color), tamaño 70–160 %, peso y
  alineación. «Quitar el estilo de la pieza» lo deja como siempre.
- Poco contraste (letra o títulos por debajo de 4,5:1 con el fondo): aviso en el panel y confirmación al guardar.
- «Color de los títulos» solo sale si la pieza tiene títulos en la vista previa. Con un fondo elegido, la ficha del
  paciente (`.ev-ficha`, `.ficha`) deja ver ese fondo. Los números se escriben enteros y se acotan al salir del campo.
- Motor común: `plantillaDocSchema.estilos` (shared `documento-estilos.ts`, Zod estricto: solo colores hex y números en
  rango). El dibujante pone la clase `doc-est` solo en las piezas con estilo, así que lo no tocado sale byte a byte igual
  (`packages/shared/test/pl-pacs1-estilos.test.ts`). En PACS, evaluación y médico-legales `zonasDiseno` conserva la caja
  de la pieza con estilo.
- Prueba: `e2e/flujos/40-diseno-estilo-pieza.spec.ts`. Lo que sigue (paletas guardadas, «Copiar estilo»,
  «Restablecer» y encender `pacs_diseno_nuevo`) es pl-pacs3.

## pacs-m2 · Hallazgo crítico y adenda (22-dic-2026)

Decisiones de Carlos (22-dic-2026): **«Acuse registrado, 60 min»** y **«Adenda firmada aparte»**.
- **Hallazgo crítico (F1):**
  - En el informe, la sección «Hallazgo crítico» lleva un interruptor y el hallazgo en una línea (3–300). Es
    obligatorio al firmar con el interruptor encendido, y la confirmación de firma lo repite.
  - Al firmar nace un aviso pendiente en `pacs.criticos`, uno por estudio. Si se vuelve a firmar, se actualiza el
    hallazgo sin reiniciar el reloj.
  - Después de firmar se vuelve a `/pacs/:id?avisar=1`, que abre «Avisar hallazgo crítico»: el médico del directorio
    (el del estudio, o se elige), con Llamar, WhatsApp con el mensaje listo y Enviar correo. Debajo, «Registrar aviso»:
    a quién, el medio (teléfono, WhatsApp, correo, en persona) y una nota.
  - Solo el registro cierra el circuito. Se registra una sola vez (409), y si el estudio no tenía médico solicitante,
    se le une el elegido.
  - Mientras está pendiente aparece en:
    - el aviso rojo del estudio, con los minutos y si ya se avisó al administrador;
    - la insignia del encabezado y de la bandeja;
    - el filtro «Críticos sin avisar» (`?critico=1`);
    - la campana, que se pone roja al pasar los 60 minutos.
  - El cron de la agenda (cada 30 min, si los envíos automáticos están encendidos) escribe una sola vez a
    `smtp_admin_email`, sin nombres de pacientes, y marca `escalado_en`.
  - Bitácora: el informe firmado con «HALLAZGO CRÍTICO», `pacs_critico_avisado` y `pacs_critico_correo`. Pueden avisar
    quienes editan o informan PACS.
- **Adenda (F5):**
  - Con el informe firmado, el estudio muestra «Adendas» y «Agregar adenda» (permiso de informar): el texto (3–4000) y
    el médico que la firma (de entrada, el que interpreta).
  - Va en `pacs.adendas`, unida a la versión del informe; una corrección empieza sin adendas. No se edita.
  - Sale debajo del informe en el PDF, con su fecha y la firma del médico (sin firma si el PDF retiene firmas). La
    página del QR muestra la fecha y el médico, nunca el texto.
  - Al firmarla, la web pregunta si se reenvía el informe al paciente. Bitácora: `pacs_adenda`.
  - Para un error del informe sigue «Re-editar informe firmado».
- Pruebas: `packages/shared/test/pacs-m2-critico.test.ts` y `e2e/flujos/43-pacs-critico-adenda.spec.ts`.

## pl-pacs3 · Paletas y «Restablecer» (22-dic-2026)

Decisiones de Carlos (22-dic-2026): las paletas son **«para todo el centro»**, y `pacs_diseno_nuevo` **lo enciende él**.
- En el panel «Estilo de la pieza», al final y junto a «Quitar el estilo de la pieza», el grupo **«Paletas y copiar»**
  (en todas las hojas):
  - «Paleta guardada»: «Aplicar a esta pieza», que reemplaza el estilo de la pieza elegida.
  - «Guardar como paleta» pide un nombre. Con un nombre que ya existe, la paleta se reemplaza.
  - «Borrar paleta» pide confirmación. Las piezas que ya la usan no cambian.
  - «Copiar el estilo de otra pieza» solo aparece si otra pieza de la hoja tiene estilo.
  - «Quitar todos los estilos» pide confirmación y deja el orden y los bloques. Sigue «Quitar el estilo de la pieza».
- Tabla `documentos.paletas` (migración 141): nombre único entre las vivas, `deleted_at`. Acciones `documentos/paletas`,
  `paleta_guardar` y `paleta_borrar`, cada una en la bitácora. Las usa quien pueda editar el diseño de alguna hoja con panel de estilo (recetas, PACS, imágenes,
  evaluación, médico-legales). Guardar con el nombre de una paleta dañada a mano la repara.
- Pruebas: `packages/shared/test/pl-pacs3-paletas.test.ts` y `e2e/flujos/42-diseno-paletas.spec.ts`.

## pl-pacs2 · Hoja de imágenes (22-dic-2026)

Decisiones de Carlos (22-dic-2026): los valores del collage son **«valores de inicio»**, y la hoja se diseña **«igual que
el informe»**.
- Plantillas › Diseño de la hoja › **Imágenes** (tipo `imagenes_pacs`, permiso `puede_cfg_pacs`, migración 140):
  - **De siempre es solo el collage** (Carlos, 22-dic-2026: «sin membrete ni datos del paciente, ya que la misma imagen
    posee eso»). El membrete, el título, la ficha y el pie se agregan si se quieren, desde «Insertar bloque». Todas las
    piezas llevan estilo por pieza (pl-pacs1). La vista previa usa un collage de ejemplo.
  - «Insertar bloque» con una pieza seleccionada agrega el bloque después de ella, sin reemplazarla.
  - La hoja sale horizontal o vertical según el collage. El collage ocupa lo que dejan las piezas puestas y sus márgenes.
  - «Usar el diseño nuevo» (`pacs_imagenes_diseno_nuevo`) nace apagado.
- Tarjeta **«Collages nuevos»**: separación, margen y borde (con su color), fondo, y rótulos de cada imagen (número, lado
  del estudio y fecha) con el tamaño y el color de la letra.
  - Con el diseño encendido, `pacs/estudio` trae `collage_inicio` y el editor del collage arranca con esos valores.
  - «Restablecer» del editor vuelve a esos mismos valores.
  - Los collages guardados no cambian.
- Editor del collage: dos interruptores nuevos, «Rótulo con el lado del estudio» y «Rótulo con la fecha». El rótulo va
  en una píldora en la esquina de cada imagen, y su fondo se aclara u oscurece según el color de la letra.
- El botón «PDF del collage» (antes «PDF con membrete») usa `pdf_ctx.diseno_imagenes`. Sin diseño encendido sale el
  de siempre, solo el collage (Carlos, 22-dic-2026: «Solo la imagen»).
- El rótulo lleva solo la fecha, sin la hora. El interruptor del lado aparece solo si el estudio tiene lado.
- Los valores del collage solo se aceptan en `imagenes_pacs`. Al publicar o encender el diseño se refresca el estudio.
- El espacio del collage se calcula con las piezas puestas y el tamaño de cada una, para no pasarse a otra hoja.
- Pruebas: `apps/web/test/pl-pacs2-collage.test.ts` y `e2e/flujos/41-diseno-hoja-imagenes.spec.ts`.

## Informe médico (Carlos, 22-dic-2026: «Que diga informe médico»)

- «Informe radiológico» pasa a **«informe médico»** en todo lo visible: asunto y cuerpo del correo, WhatsApp, PDF,
  pantallas, verificación pública y la ficha del paciente («Sin estudios de imagen registrados»). «Asistente
  radiológico (IA)» pasa a «Asistente del informe (IA)». La migración 136 cambia el asunto y el cuerpo guardados solo si
  siguen siendo los de fábrica.

## Puente con los equipos · pacs-d1 (Carlos, 22-dic-2026: «Procede»)

Plan `docs/plan-pacs-equipos.md` (D1–D8 y N1–N4 aprobados como se recomendaron). Es la base: todavía no llega ninguna
imagen hasta que exista el puente (pacs-d2).

- **Migración 143:** `pacs.puentes` (clave solo como hash, vence, revocable), `pacs.equipos` (AE Title único),
  `pacs.sin_asignar` (bandeja con su motivo), `pacs.puente_eventos`; en `pacs.estudios` `study_instance_uid`,
  `equipo_id` y `origen` (manual | equipo); en `pacs.archivos` `sop_instance_uid` único, serie, instancia, `es_cine` y
  `equipo_id`.
- **API del puente** `/api/pacs/puente/:accion`, pública a propósito, con `Authorization: Bearer <clave del puente>`:
  - `GET lista-trabajo`: estudios «Solicitado» o «En proceso» de los últimos 7 días, con paciente y sin informe
    firmado. PatientID = ID de Ecognia (D2), AccessionNumber = número del estudio, nombre en formato DICOM sin tildes.
    Queda una consulta por hora y por puente en la bitácora.
  - `POST recibir` (multipart `imagen` PNG o JPG + `datos` JSON): se une al estudio **solo** si coinciden el número y
    el ID del paciente, el equipo está dado de alta y el estudio no está cancelado ni firmado (`decidirUnion` en
    shared). Lo demás va a «Imágenes sin asignar» con su motivo. Un `SOPInstanceUID` repetido responde «repetida».
    La primera imagen pasa el estudio a «En proceso» y marca `origen = 'equipo'`. Cada imagen queda en la bitácora.
  - `POST estado`: latido con versión, cola y errores.
  - Límites por IP; una clave mala, vencida o revocada da 401 y un aviso en la bitácora (uno por hora e IP).
- **Configuración › PACS › «Puente con los equipos»** (permiso `puede_cfg_pacs`): crear la clave (se ve una sola vez,
  vence en 12 meses), ver si el puente está en línea (5 minutos sin latido = fuera de línea), su cola y su último error,
  y **Revocar**. Muestra cuántas imágenes hay sin asignar y cuántos equipos están dados de alta.
- **Pruebas:** `packages/shared/test/pacs-d1-puente.test.ts` (regla de unión y formatos DICOM) y
  `apps/api/test/pacs-d1-recibir.test.ts` (unir, bandeja, repetida, firmado a la vez). Equipo simulado:
  `tools/puente-pacs/simular-envio.mjs`.
- **Sigue:** pacs-d2 (el puente: Orthanc, Worklists, script e instalador; necesita la lista de equipos) y pacs-d3
  (alta de equipos, bandeja, «Llegó del equipo» en el estudio, clips).
## El puente y el alta de equipos · pacs-d2 (Carlos, 22-dic-2026)

Carlos: «debería tener una configuración para que cualquier equipo pueda conectarse»; hoy usa un SonoScape E2 y a
futuro un GE o un SonoScape P40 Elite. El puente no depende de la marca: todo equipo se configura igual (IP del mini PC,
puerto 4242, AE `ECOGNIA`, para Storage y Worklist) y en Ecognia se da de alta su AE Title.

- **`tools/puente-pacs/`:** `docker-compose.yml` (Orthanc 26.11.1 con el plugin Worklists + Node 22), `orthanc.json`
  (acepta Echo, Store y Find de cualquier equipo de la red; web solo en el propio mini PC), `puente.mjs` (copia la lista
  de trabajo cada 15 s, manda cada imagen de un estudio estable como PNG con reintentos y estado en disco, latido cada
  60 s), `logica.mjs` (funciones puras), `instalar.ps1` (Windows + Docker Desktop, abre el 4242 en el firewall) y
  `LEEME.md` (instalación, configuración de cualquier equipo y notas de SonoScape según sus manuales).
- Lo pendiente de días anteriores se presenta en la lista con fecha de hoy, porque muchos equipos solo piden «hoy».
- **Configuración › PACS › «Equipos de imágenes»** (`puede_cfg_pacs`): alta, cambio y baja de equipos (nombre,
  modalidad, AE Title único, IP, usa Worklist, activo). Los AE Title que mandaron imágenes sin alta salen arriba con
  «Dar de alta». API `equipos_listar`, `equipo_guardar`, `equipo_borrar`; migración 144 (índices).
- **Pruebas:** `apps/api/test/pacs-d2-puente.test.ts` (lista → Orthanc, diferencias, «hoy», datos de la imagen, reintentos,
  alta de equipos y permisos).
- **Sigue:** pacs-d3 (bandeja «Imágenes sin asignar» con asignar a mano y reprocesar al dar de alta, «Llegó del equipo»,
  clips MP4) y pacs-d4 (piloto con el E2).

## Bandeja, imágenes del equipo y vinculación · pacs-d3 (Carlos, 22-dic-2026)

Con el ejemplo de otro sistema que Carlos mostró (bandeja por estudio, código de vinculación, «Imágenes del sonógrafo»).

- **PACS › ⋯ › «Imágenes sin asignar»** (`/pacs/sin-asignar`, `puede_editar_pacs`): lo que no se unió solo, agrupado por
  estudio del equipo (StudyInstanceUID) con nombre e ID del equipo, número, fecha, modalidad, equipo, motivo, miniaturas
  (archivo privado por la API) y el estudio propuesto. **Asignar a estudio** (busca abiertos por número, paciente o
  cédula; nunca a uno firmado o cancelado; anota si el ID del equipo era otro) y **Descartar** con motivo (el archivo se
  conserva). API `sin_asignar`, `sin_asignar_archivo`, `sin_asignar_estudios`, `sin_asignar_asignar`, `sin_asignar_descartar`.
- **Al dar de alta o reactivar un equipo** se vuelven a probar sus imágenes «equipo desconocido» con la misma regla.
- **Sin número (Carlos: «Solo si no hay Worklist»):** si el equipo no manda AccessionNumber pero el ID del paciente es
  un número de estudio (completo, o sus dígitos con la modalidad y el año: `00003` → `ECO-2026-000003`) de un estudio
  abierto, se une y el estudio queda **«Confirmar paciente»**: aviso en el estudio con lo que mandó el equipo, y el
  informe no se firma hasta confirmar (409 `confirmar_paciente`). Acción `confirmar_paciente` (editar o informar), en la
  bitácora. Migración **145**.
- **En el estudio:** «Llegaron del equipo» (cuántas y de qué equipo) y una marca en las miniaturas que llegaron solas.
- **Vincular con código:** Configuración › PACS › Puente › «Vincular con código» da un código de 8 caracteres que vale
  10 minutos y una vez; el instalador lo pide y el puente (`PUENTE_CODIGO`) lo canjea en `POST /api/pacs/puente/vincular`
  por su clave, que guarda en su volumen. «Crear clave a mano» sigue disponible.
- **Pruebas:** `apps/api/test/pacs-d3-puente.test.ts`.
- **Sigue:** el piloto con el E2 (pacs-d4).
- **Medidas del ecógrafo · pacs-d3c (Carlos, tarjeta: «Medidas del ecógrafo al informe»):** el puente lee cada DICOM SR
  (`medidasDeSR`: nodos NUM con nombre, código LOINC, valor, unidad UCUM y grupo; si se repite, la media del equipo) y lo
  manda a `POST /api/pacs/puente/medidas`. Ecognia lo guarda en `pacs.medidas_equipo` (migración **147**) con las mismas
  reglas de unión que las imágenes (`destinoDe`); si no se une queda sin estudio y se une al asignar sus imágenes en la
  bandeja. En el informe, el lateral «Medidas del equipo» lista las medidas y «Llenar campos» (`llenarConMedidas`)
  llena los campos numéricos vacíos cuyo nombre coincide (DBP, LF, CC, CA, LCC, PFE, DOF, LH, SG o el nombre del SR),
  convertidos a la unidad del campo; no pisa lo escrito. Pruebas `apps/api/test/pacs-d3c-medidas.test.ts`.
- **Aviso del puente · pacs-d3d (Carlos: «seguimos», la otra opción de la tarjeta):** `GET puente_salud`
  (`alertasPuente` de shared) da los avisos para quien tiene `puede_editar_pacs` o `puede_cfg_pacs`: un puente activo sin
  latido en 10 minutos (el que nunca se conectó no avisa), cola con error («atascado») y cuántas imágenes hay sin
  asignar. La lista de PACS los muestra arriba (`lista/AvisoPuente.tsx`, cada minuto). Pruebas `pacs-d3d-salud.test.ts`.
- **Capturar desde el equipo · pacs-d5a (Carlos: «sigue con otra fase»):** para equipos sin DICOM (o sin puente), una
  capturadora USB (HDMI/VGA → USB) en la salida de video del equipo; el navegador la ve como cámara. En el estudio,
  «Cargar imágenes › Capturar desde el equipo» (`estudio/captura/`) la muestra en vivo, recuerda la entrada elegida,
  guarda el cuadro en PNG («Tomar imagen» o la barra espaciadora) y graba clips MP4 de hasta 60 s (`MediaRecorder`, solo
  donde el navegador hace MP4: Chrome o Edge al día) con su primer cuadro. La subida (`subir`) acepta `video` (MP4, 200
  MB) y lo guarda en `video_ruta` como los clips del puente. Pruebas `pacs-d5a-captura.test.ts`.
- **Clips en video · pacs-d3b (Carlos: «sigue»):** el puente (`tools/puente-pacs/Dockerfile`, Node 22 + ffmpeg) pide a
  Orthanc cada cuadro del clip en PNG y arma un MP4 H.264 (`yuv420p`, `+faststart`, hasta 900 cuadros, a los cuadros por
  segundo del DICOM). Lo manda en `recibir` como `video` junto al primer cuadro; Ecognia acepta MP4 solo ahí (200 MB) y lo
  guarda en `pacs.archivos.video_ruta` (también en la bandeja y al asignar). Migración **146**. El visor reproduce el clip
  (archivo privado por `archivo?modo=video`, como blob) y la miniatura lleva ▶. Si ffmpeg falla, llega solo el primer
  cuadro. Pruebas `apps/api/test/pacs-d3b-clips.test.ts`.

- **Configuración › PACS pasó a Tailwind** (Carlos, 22-dic-2026: «Pasarla a Tailwind ahora»): `Pacs.tsx`, `PacsFirma.tsx`
  (firma y sello, con la hoja de muestra en tokens `--color-papel-*` y `--color-sello-*` de `tokens-pacs.css`) y
  `PacsPartes.tsx`, sin `style={{}}` ni colores fijos. Las reglas `cfg-px-*` salieron de `pacs.css` (CSS 13 978 → 13 923
  líneas). Vigentes, en el resumen, con `MiniMedidor`; los estudios por año de la retención, con `ListaBarras`.
- **Guía del puente · pacs-d4 (Carlos 23-dic-2026, tras el piloto con el SonoScape E2):** `/pacs/guia-puente`
  (`puede_cfg_pacs`, enlace «Guía paso a paso» en Configuración › PACS › Puente). Nueve pasos para Windows o Mac
  (`Alternar`): requisitos, Docker Desktop (todos los usuarios + WSL 2), red Privada y sin suspensión, código de
  vinculación (abre el modal desde la guía), instalador (`instalar.ps1` / `instalar.sh`, descarga
  `/descargas/puente-pacs.zip`), estado del puente en vivo, menú DICOM del equipo (AE Title propio, Storage y Worklist,
  Verify), alta del equipo y prueba de punta a punta; al final «Si algo falla». Cada paso se marca «Listo» (se recuerda en
  el navegador) e «Imprimir» la guarda en PDF.

## Parte B · interfaz por módulo M0–M7 (26-dic-2026, hilo «Pasar PACS por las 8 fases»)

Aprobación permanente de Carlos (25-dic). **El visor (`estudio/visor/`) no se tocó**: lo lleva Carlos desde su otra
cuenta; lo que le falta está al final. Sin migraciones.

- **M0 (partida):** 9 rutas a 1440/390 en claro y oscuro, sin desbordes, sin errores de consola ni peticiones fallidas.
  Peso y carga: `/pacs` 532 KB (listo 3,2 s), `/pacs/1` 963 KB (5,2 s, casi todo el visor), `/pacs/plantillas` 462 KB.
- **M1 (kit):** cero clases `ck-*` fuera del visor. `Pagina`, `CabeceraPagina`, `EnVivoFijo` (nuevo en el kit), `Lista`,
  `Tabla`/`Fila`/`Celda` (la `Celda` gana `libre` y `principal`), `Tarjeta` (acepta `ref`), `Buscador`, `CajaBusqueda`,
  `Chip`, `Seleccion`, `CampoNumero`, `BotonIcono`, `Anillo` (cobertura de plantillas) y `BarraFija`. Las columnas de las
  tablas van por variable (`--cols-pacs`, `--cols-pl`). CSS viejo: 4030 → 4022 líneas.
- **M2 (cifras):** «frente al mes pasado» compara el mismo tramo del mes anterior (antes el mes entero); completado y
  entregado con colores propios (no repiten el de otro estado); la tendencia muestra su vacío.
- **M3 (formularios):** el editor de plantilla y el nuevo estudio preguntan «¿Descartar los cambios?» al salir con datos
  escritos (pieza `useSalirSinGuardar`), sin doble guardado; el correo del envío se valida con la regla de shared.
- **M4 (carga):** sin saltos medibles (> 0,0005) en lista, plantillas y mapa.
- **M5 (textos):** tuteo; «Corregir informe firmado», «Enviar a la papelera», «Eliminar collage/categoría/frase»,
  «Diseño libre», «Ver PDF», «Enviar informe», «Abrir visor», «Volver a PACS», «Descargar PDF/ZIP», plurales reales en vez
  de «(s)» y avisos concretos en lugar de «Listo».
- **M6 (pruebas):** 167 pruebas unitarias de PACS y 9 de punta a punta en verde; nueva `63-pacs-salir-sin-guardar`.
  El probador de botones pulsó todo (≈ 270 controles, sin el visor) y encontró 4 fallos, ya arreglados: el editor de
  plantilla se rompía al entrar desde el menú ⋯ o «Nueva plantilla» (TipTap daba un editor sin `storage` un instante);
  «Descargar el instalador» navegaba al inicio (`BotonEnlace` con `download` ahora es un enlace normal); el doble clic en
  «Guardar borrador» mandaba dos guardados; mandar a la papelera desde el detalle volvía a pedir el estudio borrado (404).
- **M7 (cierre):** espaciado de las tarjetas de plantillas (relleno parejo 24/16, botones a 8 px), casilla «Listo» de la
  guía a 48 px en táctil, filtros con relleno 24 en escritorio y clases fuera de la escala corregidas. Capturas de cierre
  en `/mnt/project-files/pacs-cierre/`: sin desbordes, sin errores de consola ni peticiones fallidas. Peso igual que en M0
  (`/pacs` 538 KB, `/pacs/1` 967 KB, `/pacs/plantillas` 468 KB). El salto que marca `capturas.cjs` en el mapa a 390 px
  (0,07–0,22, variable) sale de la captura de página completa: medido sin ella da 0.

**Quedan fuera (del kit, cambian todos los módulos):** el `Interruptor` mide 24 px de alto en táctil y la casilla de cada
fila de `Tabla` (`Marca`) es angosta; en `/pacs/nuevo` a 390 px «Paciente nuevo» puede quedar bajo la barra inferior
hasta desplazar.

**Visor (`estudio/visor/`), 26-dic tarde, Carlos: «Hazlo procede»:** ya estaba en Tailwind con sus tokens `visor-*` (fondo
negro fijo) y sin clases `ck-*` salvo la búsqueda de capas abiertas, que ahora usa `hayCapaAbierta()` del kit. Textos:
«Eliminar imagen», «Imagen enviada a la papelera», medir dice «toca o haz clic» (táctil) y la lista de comparar usa
plurales reales. Comparar no pide dos veces y su carga es un spinner. Espaciado: cabecera con 16 px a los lados (alineada
con brillo, contraste y zoom), etiquetas de los deslizadores con ancho fijo y 16 px al pie. Clic en todas las
herramientas a 1440 y 390 táctil: acercar, alejar, ajustar, 1:1, restablecer, invertir, medir, anterior/siguiente,
flechas (quietas con un modal abierto), miniaturas, comparar, abrir el original y eliminar; herramientas de 48 px en
táctil y sin desborde. El peso de `/pacs/1` no es del visor (376 líneas): es la carga común y lo que se precarga de otros
módulos. La medida en línea del zoom (`Escenario.tsx`) sigue siendo la excepción aprobada (decisión 9).

**Presupuesto de peso:** `main` quedó en 299,96 KB de 300. Las pantallas de PACS ahora usan piezas del kit (más entradas
de precarga en el índice), así que `MINUTOS_CRITICO` pasó a `shared/src/pacs/plazo.ts`: la campana ya no arrastra los
esquemas de zod del aviso crítico a la carga inicial (−0,4 KB).

## IA, ronda 1 · Base segura (Carlos, 31-dic-2026; en producción solo con su sí)
- **Nombres tapados:** todo lo que va a la IA (informe, indicación, mensaje, historial, memoria, plantillas) sale por
  `preguntarPacs` (`pacs/ia/llamar.ts`). `taparClinico` (`ia/tapar-clinico.ts`) tapa al paciente del estudio, a otras personas, correos,
  cédulas, teléfonos y fechas, y deja lo clínico («paredes», «Murphy», «Bosniak»). Si la base no contesta, no sale nada. Ecognia repone los datos
  al volver. «Aprender de este informe» descarta lo que traiga un dato tapado.
- **Límite conocido:** el nombre de un tercero que no sea común, no esté registrado como paciente y vaya sin «Sr.», «Dr.» ni
  apellido conocido puede pasar. Las imágenes no se mandan.
- **Tope:** `ia_tope_pacs` (US$30 de fábrica), además de las consultas por médico al día. La medición con el banco también gasta de él;
  «Probar la conexión», no.
- **Chat:** las instrucciones van fijas y solas en `system`; la ficha y la biblioteca, con el último mensaje (se aprovecha la caché).

## IA, ronda 2 · Chat de PACS (Carlos, 1-ene-2027; en producción solo con su sí)
- **Un solo panel** al lado de la hoja (`ia/AsistenteIa.tsx`): `Alternar` Redactar · Revisar · Chat. En pantallas de menos de 1280 px va
  arriba de la hoja.
- **La respuesta se va escribiendo** (`ia_chat_vivo`, NDJSON). «Parar» conserva lo escrito, lo marca incompleto y cuenta su gasto. Si
  la persona cierra la página, la respuesta termina y queda guardada. Se puede pedir otra vez la última o cambiar la pregunta.
- **Los nombres tapados** no se ven nunca a medias: la marca se retiene hasta que llega completa.
- **Varias conversaciones por estudio** (`pacs.ia_conversaciones`), con su título y su papelera.
- **Ideas de arranque** según el tipo de estudio y lo que ya está escrito, sin gastar consultas (`shared/pacs/ia-chat.ts`).
- **Al informe:** «Agregar a …» propone la sección más probable y, como «Reemplazar», enseña antes cómo quedaría. Nada entra sin verlo. Una
  respuesta incompleta (parada o que llegó al largo máximo) lo dice, también antes de pasarla.
- **Útil / No útil** en cada respuesta; al marcarla se ofrece recordar cómo la prefiere («Lo que recuerdo»). Nada se recuerda sin elegirlo.
- **Dictar** usa el reconocimiento de voz de Eco: el audio no sale de la computadora.
- **Una falla se queda en el chat**, con «Intentar de nuevo» y «Cambiar la pregunta»; la pregunta no se pierde. Si se cortó la conexión,
  `ia_pedido` dice si aquella pregunta sigue en camino, ya se guardó o nunca llegó, y solo en ese último caso se manda otra vez.
- **Dos personas en la misma conversación:** editar o repetir no borra lo que otra escribió después (409 «hay_nuevos»); si otra la borra
  mientras se responde, la respuesta queda en una conversación nueva.
- La IA sigue sin recibir imágenes. Falta probarla con la clave real. Pruebas: `pacs-ia-chat.test.ts`, `pacs-ia-vivo.test.ts` y flujo 81.
