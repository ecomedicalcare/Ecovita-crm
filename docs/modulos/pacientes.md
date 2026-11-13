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
- [ ] `buscar_ajax` / `buscar_paciente_ajax` — búsqueda rápida (modales de otros módulos) *(pacientes-2)*
- [ ] `crear_paciente` / `crear_paciente_ajax` — alta (código PAC-AAAA-NNNNN, duplicados, foto) — `puede_crear_pacientes` *(pacientes-2)*
- [ ] `editar_paciente` / `completar_datos` — `puede_editar_pacientes` *(pacientes-2)*
- [ ] Ficha completa (`pacientes.php?modo=ver`) y `guardar_etiquetas` *(pacientes-3)*
- [ ] `vincular_cita` *(pacientes-3)*

### PDF y documentos
- [ ] Carnet (`pacientes-carnet.php`) *(pacientes-4; mientras tanto abre el CRM)*
- [ ] PDF masivo (`pacientes-pdf-masivo.php`) *(pacientes-4; mientras tanto abre el CRM)*

### Diseño
- [x] Lista con el kit: tabla → tarjetas (`ck-tablecard`), `ck-tools`/`ck-bulk`, chips, panel lateral, vista en tarjetas que se recuerda
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro *(lista, pacientes-1)*

## Diferencias aceptadas
- Lo que aún no está migrado (nuevo, editar, expediente, HC, evaluación, agendar, carnet, ZIP de HC y la papelera general) abre la pantalla del CRM en otra pestaña hasta su ronda.
- La sección «Análisis» se puede plegar (se recuerda).
