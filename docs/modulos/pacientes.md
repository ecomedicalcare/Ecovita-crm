# Pacientes (`pacientes`)

## Origen en el CRM PHP
- **Pantallas:** `pacientes.php`, `pacientes-carnet.php`, `pacientes-pdf-masivo.php`, `includes/modal-nuevo-paciente.php`
- **Acciones:** `pacientes-actions.php` · ayudas `includes/pacientes_helpers.php`, `includes/pacientes_duplicados.php`
- **JS:** `assets/js/pacientes_lista.js`, `pacientes_ver.js`, `pacientes-form.js`, `pacientes-extra.js`, `pacientes-v2.js`, `pacientes_comun.js`
- **CSS:** `assets/css/components/pacientes*.css`
- **Tabla principal:** `pacientes` (además lee citas, historia clínica, certificados, PACS, facturas… para la ficha)
- **Permisos:** `puede_ver_pacientes`, `puede_crear_pacientes`, `puede_editar_pacientes`, `puede_eliminar_pacientes`

## Destino en Ecovita
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/pacientes.ts` (filtros, fila, stats, vista rápida, etiquetas, papelera) |
| Servicio | `apps/api/src/modulos/pacientes/` — `filtros.ts` (WHERE, chips, completitud), `lista.ts`, `stats.ts` (pulso, análisis, opciones), `acciones.ts` (desactivar, papelera en transacción), `rapido.ts` (vista rápida y CSV) |
| Endpoints | `apps/api/src/app/api/pacientes/` — `GET /` · `stats` · `pulso` · `opciones` · `exportar` · `[id]/rapido` · `POST [id]/desactivar` · `POST papelera` |
| Pantalla | `apps/web/src/modulos/pacientes/` — `PaginaPacientes`, `Pulso`, `Analisis` (Chart.js), `Filtros`, `ListaPacientes`, `FilaPaciente`, `VistaRapida` |
| Carnet y ZIP (pacientes-4) | Tipos `packages/shared/src/pacientes-impresion.ts` · servicio `apps/api/src/modulos/pacientes/impresion/` (`centro`, `carnet`, `hc-datos`, `hc`, `hc-catalogos`) · `GET /api/pacientes/carnet?ids=` · `POST /api/pacientes/hc-masivo` · web `modulos/pacientes/carnet/` (página fuera del marco) y `modulos/pacientes/hc-zip/` (PDF, ZIP y ventana de avance) |
| Estilos | `apps/web/src/kit/estilos/ecovita/pacientes*.css` (acento de la paleta de Personalizar) · `pacientes-carnet.css` |

## Lista de paridad

### Acciones (`pacientes-actions.php`)
- [x] `listar` — búsqueda (nombre, cédula, teléfono, correo, código, expediente; atajo «/»), 8 filtros inteligentes con su conteo, sexo, edad, seguro (incl. «sin seguro»), empresa, alta desde/hasta, fechas rápidas, 6 órdenes, 10 por página, filtros activos y «Limpiar» — `puede_ver_pacientes` *(pacientes-1)*
- [x] `stats` — pulso (activos, diferencia contra el mes pasado, curva, último ingreso), salud de expedientes (completitud, con HC, incompletos), «Requieren atención» y análisis (altas 12 s / 6 m / 12 m con acumulado, pirámide edad-sexo, cobertura de seguro) *(pacientes-1)*
- [x] `pulso` — revisión cada 20 s: aviso «Nuevo paciente» y refresco *(pacientes-1)*
- [x] `detalle` (vista rápida) — completitud y lo que falta, alergias, saldo, próxima cita, conteos por módulo y atajos *(pacientes-1)*
- [x] `desactivar_paciente` — `puede_eliminar_pacientes` *(pacientes-1)*
- [x] `mover_papelera` / `mover_papelera_multiple` — con motivo, copia completa de paciente + HC en `papelera_pacientes`, en una transacción — `puede_eliminar_pacientes` *(pacientes-1)*
- [x] `exportar_csv` — filtro actual, «;», BOM, sin fórmulas *(pacientes-1)*
- [x] Selección por fila / página, exportar HC (ZIP) de los seleccionados o del filtro *(pacientes-1; el ZIP, desde pacientes-4)*
- [x] Etiquetas en la fila (VIP, embarazada, diabético…) *(pacientes-1; editarlas en pacientes-3)*
- [x] `buscar_ajax` / `buscar_paciente_ajax` — `GET /api/pacientes/buscar` y pestaña «Buscar existente» del modal *(pacientes-2)*
- [x] `verificar_duplicado` — aviso en vivo (documento bloquea; nombre + fecha / teléfono / nombre avisan) con «Usar este paciente» y «No es la misma persona» *(pacientes-2)*
- [x] `crear_paciente_ajax` — modal «Nuevo paciente» y «¿Qué deseas hacer ahora?» — `puede_crear_pacientes` *(pacientes-2)*
- [x] `crear_paciente` — formulario completo «carnet en vivo» en `/pacientes/nuevo` (`?cita=ID` vincula la cita): edad en vivo, cédula con guiones y dígito verificador, Sin documento, menor de edad con tutor, progreso, Ctrl + Enter. Código PAC-AAAA-NNNNN calculado con bloqueo (dos altas a la vez no repiten código) *(pacientes-2)*
- [x] `editar_paciente` — `/pacientes/:id/editar`; los datos clínicos van a su historia clínica — `puede_editar_pacientes` *(pacientes-2)*
- [x] `completar_datos` y `guardar_etiquetas` — API lista (`POST /api/pacientes/:id/completar` y `/etiquetas`); la pantalla va en la ficha *(pacientes-2 / 3)*
- [x] `vincular_cita` — `POST /api/pacientes/vincular-cita` (`puede_editar_citas`) *(pacientes-2)*
- [x] `detalle` / ficha (`pacientes.php?modo=ver`) en `/pacientes/:id` (`?tab=`) — `GET /api/pacientes/:id/ficha` *(pacientes-3)*:
  cabecera (alergias críticas, avatar con completitud, pastillas, etiquetas editables, contacto, tutor, acciones, 4 estadísticas),
  «Completa el expediente» (completar_datos, se oculta por sesión) y las pestañas Resumen (completitud, próxima cita, última
  evaluación, tendencia de signos vitales, último certificado, empresa, tratamientos, acciones), Línea de vida (cinta, filtros,
  lista por mes), Citas, Historia clínica, Evaluaciones, Notas de evolución (`puede_ver_evaluaciones`), Certificados (barra de
  vigencia, copiar enlace QR), Indicaciones (`puede_ver_indicaciones`), PACS Imágenes, Facturación y Doc. legales
  (`puede_ver_documentos_legales`), con conteos y avisos. Todos los «Abrir expediente» llevan aquí.

### PDF y documentos
- [x] Carnet (`pacientes-carnet.php`) → `/pacientes/carnet?ids=…` *(pacientes-4)*: tarjeta CR80 (85,6 × 54 mm) frente y dorso, color por sexo, foto o iniciales, código, documento, nacimiento y edad, seguro, sangre, menor de edad, 2 etiquetas, QR al expediente, dorso con centro, tutor o contacto, firma y fecha; `&print=1` imprime solo. Se abre en otra pestaña, fuera del marco. **Nuevo:** varios carnets a la vez desde la selección de la lista (botón «Carnets»).
- [x] PDF masivo (`pacientes-pdf-masivo.php`) → «Exportar HC» (seleccionados) y «HC (ZIP)» (filtro actual), hasta 100, con `puede_ver_historia_clinica` *(pacientes-4)*: un PDF por paciente con HC, `_manifiesto.txt` (exportados, sin HC, errores) y `_errores.txt`, y registro `exportar_zip` en la bitácora. `POST /api/pacientes/hc-masivo` lee los datos en lote; el PDF (pdfmake) y el ZIP (fflate) se arman en el navegador con barra de avance y se pueden cancelar.

### Diseño
- [x] Lista con el kit: tabla → tarjetas (`ck-tablecard`), `ck-tools`/`ck-bulk`, chips, panel lateral, vista en tarjetas que se recuerda
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro *(lista, pacientes-1)*

## Diferencias aceptadas
- Ficha: las pestañas son `PestanasGoo` del kit (regla de diseño unificado), no las «elásticas» propias del CRM.
- Ficha: eliminar una evaluación o un documento legal se hace en su módulo mientras esos módulos sigan en el CRM (sus acciones son de ellos). Los documentos de cada pestaña (PDF, editar, nueva nota…) abren su módulo en el CRM.
- La foto del paciente se sube desde el expediente del CRM mientras convivan (falta decidir dónde se guardan los archivos; igual que la foto de perfil de Usuarios).
- En el alta, los datos clínicos generales (sangre, seguro, ocupación) se piden al crear la historia clínica: en el CRM el formulario los mostraba pero no los guardaba si aún no había HC.
- Lo que aún no está migrado (HC, evaluación, agendar, certificados, facturación y la papelera general) abre la pantalla del CRM en otra pestaña hasta su ronda.
- La sección «Análisis» se puede plegar (se recuerda).

### Correcciones de pacientes-4 (no se replican los errores del CRM)
- **ZIP de HC:** el CRM leía columnas que no existen (`nombre_alergia`, `hipertension`… en otra tabla): las alergias y antecedentes salían vacíos. Incluía borradores y consultas borradas, y la búsqueda del filtro solo miraba nombre y cédula. Ahora cada PDF tiene **el mismo contenido que el PDF de la historia clínica** (`hc-exportar-pdf.php`): identificación, alertas, antecedentes, medicación activa, lista de problemas, vacunas y solo las consultas **cerradas** con signos, diagnóstico, medicamentos y adendas; nunca notas privadas. El filtro del ZIP es **el mismo de la lista** (búsqueda, chip, sexo, edad, seguro, empresa, fechas y orden).
- **Rendimiento:** el CRM hacía 7 consultas por paciente y dejaba la pestaña en blanco hasta terminar. Ahora es una consulta por tabla para todo el lote, con avance visible.
- **Carnet:** si fallaba la librería del CDN, el CRM enviaba la dirección del expediente a un servicio externo de QR (fuga de datos). Ahora el QR se genera en el propio navegador. El QR abre la ficha del CRM nuevo.

