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
| Estilos | `apps/web/src/kit/estilos/ecovita/pacientes.css` (acento `#0d9488`) |

## Lista de paridad

### Acciones (`pacientes-actions.php`)
- [x] `listar` — búsqueda (nombre, cédula, teléfono, correo, código, expediente; atajo «/»), 8 filtros inteligentes con su conteo, sexo, edad, seguro (incl. «sin seguro»), empresa, alta desde/hasta, fechas rápidas, 6 órdenes, 10 por página, filtros activos y «Limpiar» — `puede_ver_pacientes` *(pacientes-1)*
- [x] `stats` — pulso (activos, diferencia contra el mes pasado, curva, último ingreso), salud de expedientes (completitud, con HC, incompletos), «Requieren atención» y análisis (altas 12 s / 6 m / 12 m con acumulado, pirámide edad-sexo, cobertura de seguro) *(pacientes-1)*
- [x] `pulso` — revisión cada 20 s: aviso «Nuevo paciente» y refresco *(pacientes-1)*
- [x] `detalle` (vista rápida) — completitud y lo que falta, alergias, saldo, próxima cita, conteos por módulo y atajos *(pacientes-1)*
- [x] `desactivar_paciente` — `puede_eliminar_pacientes` *(pacientes-1)*
- [x] `mover_papelera` / `mover_papelera_multiple` — con motivo, copia completa de paciente + HC en `papelera_pacientes`, en una transacción — `puede_eliminar_pacientes` *(pacientes-1)*
- [x] `exportar_csv` — filtro actual, «;», BOM, sin fórmulas *(pacientes-1)*
- [x] Selección por fila / página, exportar HC (ZIP) de los seleccionados o del filtro *(pacientes-1; el ZIP lo arma el CRM hasta pacientes-4)*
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
- [ ] Carnet (`pacientes-carnet.php`) *(pacientes-4; mientras tanto abre el CRM)*
- [ ] PDF masivo (`pacientes-pdf-masivo.php`) *(pacientes-4; mientras tanto abre el CRM)*

### Diseño
- [x] Lista con el kit: tabla → tarjetas (`ck-tablecard`), `ck-tools`/`ck-bulk`, chips, panel lateral, vista en tarjetas que se recuerda
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro *(lista, pacientes-1)*

## Diferencias aceptadas
- Ficha: las pestañas son `PestanasGoo` del kit (regla de diseño unificado), no las «elásticas» propias del CRM.
- Ficha: eliminar una evaluación o un documento legal se hace en su módulo mientras esos módulos sigan en el CRM (sus acciones son de ellos). Los documentos de cada pestaña (PDF, editar, nueva nota…) abren su módulo en el CRM.
- La foto del paciente se sube desde el expediente del CRM mientras convivan (falta decidir dónde se guardan los archivos; igual que la foto de perfil de Usuarios).
- En el alta, los datos clínicos generales (sangre, seguro, ocupación) se piden al crear la historia clínica: en el CRM el formulario los mostraba pero no los guardaba si aún no había HC.
- Lo que aún no está migrado (nuevo, editar, expediente, HC, evaluación, agendar, carnet, ZIP de HC y la papelera general) abre la pantalla del CRM en otra pestaña hasta su ronda.
- La sección «Análisis» se puede plegar (se recuerda).
