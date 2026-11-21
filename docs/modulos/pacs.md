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

## Errores del CRM corregidos (pedido de Carlos: analizar y corregir, no replicar)
- **Reabrir** volvía a «completado» todo estudio sin informe, aunque nunca tuvo imágenes: ahora vuelve a informado / completado / solicitado según lo que tiene.
- **Número del estudio**: podía repetirse con dos personas a la vez; ahora se reserva con candado (`estudio/numero.ts`, también para los de la Agenda).
- **Búsqueda** armada con el texto en el SQL: ahora con parámetros, sin tildes ni mayúsculas, y encuentra por pasaporte.
- **Informes vencidos** en Estadísticas y CSV usaban 6 meses fijos: ahora `pacs_vigencia_meses`.
- **CSV** mostraba el estado interno (`en_proceso`) y el del informe (`final`): ahora sus nombres.
- **Crear** no comprobaba que el radiólogo existiera y estuviera activo; y «urgente» dependía de la pantalla: ahora prioridad urgente/STAT lo marca en el servidor.
- **Aviso de urgente**: el HTML del correo no escapaba el nombre del paciente ni el tipo.
- **Cancelar** no guardaba el motivo: ahora queda en observaciones y en la bitácora.
- **Lista móvil**: el flujo de trabajo y las fichas de modalidad se salían de la pantalla.

## Diferencias aceptadas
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
