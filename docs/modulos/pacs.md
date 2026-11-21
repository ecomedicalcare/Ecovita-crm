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
| **pacs-2** | Ver estudio: subir y eliminar imágenes (archivos privados), visor (zoom, 1:1, brillo/contraste, invertir, medir, comparar, pantalla completa), referencia con autoguardado, control del estudio, actividad, collage (editor y guardados), visor en otra ventana |
| **pacs-3** | Informe: editor con cuadros, plantillas rápidas y «guardar como plantilla», borrador con autoguardado, firmar, re-editar, versiones firmadas, vista previa, PDF igual al mPDF, QR y verificación pública; administrador de plantillas y categorías |
| **pacs-4** | Enviar informe (correo y WhatsApp), envío en lote, entregas, ZIP, retención/purga, IA (sugerir, chat, configuración, límite diario), recordatorios programados, herramientas de Eco |

## Lista de paridad

### pacs-1 · Lista, nuevo estudio y estados
- [ ] Encabezado: título, contador de IA de hoy (pacs-4), «Nuevo estudio», menú ⋯ (Estadísticas, Plantillas, Configuración)
- [ ] Pulso: hoy, últimos 7 días (mini semana), 30 días por modalidad, flujo de trabajo, vigencia de informes, radiólogos
- [ ] Pestañas por estado con conteo (todos, solicitado, en proceso, completado, informado, entregado, cancelado)
- [ ] Filtros: buscar (nombre, cédula, número, tipo), modalidad, radiólogo, urgente, desde/hasta, vigencia (vigente, por vencer, vencido, sin informe), limpiar
- [ ] Vista «Por paciente» (un paciente por fila con su historial) y «Por estudio»; por defecto según Configuraciones (`pacs_lista_vista`)
- [ ] Tabla: paciente, estudio, solicitado, realizado por, informe (firmante, vigencia), estado, acciones; paginación
- [ ] Selección que se conserva al paginar: PDF/ZIP, enviar, CSV y eliminar los seleccionados
- [ ] Menú por fila: ver, informe, imprimir, enviar, cambiar estado, cancelar, eliminar
- [ ] Panel lateral «Historia de imágenes» del paciente (línea de tiempo con todos sus estudios)
- [ ] Estadísticas (antes «Dashboard»)
- [ ] CSV con los filtros actuales (en la bitácora)
- [ ] Nuevo estudio: 1 paciente (buscador, paciente preseleccionado desde Pacientes, alta rápida), 2 estudio (modalidad en fichas, catálogo de ítems, «Otro (escribir)», región, solicitante, radiólogo), 3 prioridad y notas; resumen en vivo
- [ ] Flujo: solicitado → en proceso → completado → informado → entregado, con fechas
- [ ] Cancelar (con motivo), reabrir, eliminar (papelera con `deleted_at`)
- [ ] Acciones: `pulso`, `get_lista` (y `vista=paciente`), `exportar_csv`, `dashboard_pacs_stats`, `get_linea_tiempo`, `get_estudios_previos`, `get_estudio`, `get_paciente`, `get_medicos`, `get_catalogo_estudios`, `crear_estudio`, `actualizar_estado`, `cancelar_estudio`, `reabrir_estudio`, `eliminar_estudio`, `get_actividad`

### pacs-2 · Ver estudio
- [ ] `subir_imagen` (JPG, PNG, GIF, WEBP, PDF; 25 MB c/u), `eliminar_imagen`, `guardar_collage`, `guardar_referencia`, `registrar_entrega`
- [ ] Visor con herramientas y comparación (`?cmp=`), atajos de teclado, miniaturas, PDF en el visor
- [ ] Control del estudio (lista de verificación, peso total, vencimiento de imágenes)
- [ ] Archivos **privados** (nunca en una ruta pública), descarga con permiso

### pacs-3 · Informe
- [ ] `guardar_informe` (borrador / final, versión), `reabrir_informe`, `get_historial_versiones`, `get_plantillas`
- [ ] PDF (`pacs-pdf.php`): membrete, firma y sello (`pacs_pdf_firma`, `pacs_pdf_sello_mm`, `pacs_pdf_sello_tipo`), QR
- [ ] Verificación pública (`verificar-pacs.php`) con límite de intentos y documento enmascarado
- [ ] Plantillas: `guardar_plantilla`, `eliminar_plantilla`, `reactivar_plantilla`, `enviar_plantilla_papelera`, `reordenar_plantillas`, `get_lista_plantillas`, `clasificar_estudio`, categorías (crear, renombrar, eliminar)

### pacs-4 · Envíos, retención e IA
- [ ] `enviar_informe`, `enviar_informe_lote` (correo con PDF, plantilla `pacs_informe_email_*`), WhatsApp, `generar_zip_pacs`
- [ ] Retención: `purga_vista_previa`, `purga_ejecutar`, `purga_auto` (claves `pacs_purga_*`)
- [ ] IA: sugerir borrador, chat, `listar_modelos_ia`, `verificar_ia`, `guardar_config_ia`, límite diario
- [ ] Recordatorios (`cron-recordatorios-pacs.php`) y herramientas de Eco (`datos-pacs.php`)

### Diseño
- [ ] Celular · [ ] Tablet · [ ] Escritorio · [ ] Claro · [ ] Oscuro

## Diseño normalizado al kit
Pestañas `PestanasGoo`, tabla `.ck-lista` + `.ck-filas`, pulso `ck-pulse`, modales y paneles del kit; acento del módulo.

## Diferencias aceptadas
_(se llenan en cada ronda)_

## Notas para soporte
_(se llenan en cada ronda)_
