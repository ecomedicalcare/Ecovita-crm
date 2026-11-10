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
| Tipos y Zod | `packages/shared/src/pacientes.ts` |
| Modelo | `apps/api/src/models/Paciente.ts` |
| Servicio | `apps/api/src/modulos/pacientes/servicio.ts` |
| Endpoints | `apps/api/src/app/api/pacientes/route.ts` |
| Pantalla | `apps/web/src/modulos/pacientes/` |

## Lista de paridad

### Acciones (`pacientes-actions.php`)
- [x] `listar` — lista de activos con búsqueda y paginación — `puede_ver_pacientes` *(piloto; falta igualar columnas, orden y chips del PHP)*
- [ ] `buscar_ajax` / `buscar_paciente_ajax` — búsqueda rápida (modales de otros módulos)
- [ ] `detalle` — ficha del paciente
- [ ] `crear_paciente` / `crear_paciente_ajax` — alta (código PAC-AAAA-NNNNN, duplicados, foto) — `puede_crear_pacientes`
- [ ] `editar_paciente` / `completar_datos` — `puede_editar_pacientes`
- [ ] `guardar_etiquetas`
- [ ] `desactivar_paciente`
- [ ] `mover_papelera` / `mover_papelera_multiple` — `puede_eliminar_pacientes`
- [ ] `exportar_csv`
- [ ] `stats` — contadores de la cabecera
- [ ] `vincular_cita`
- [ ] `pulso`

### PDF y documentos
- [ ] Carnet (`pacientes-carnet.php`)
- [ ] PDF masivo (`pacientes-pdf-masivo.php`)

### Diseño
- [ ] Igual al PHP (pestañas, chips, tabla, modal de nuevo paciente) con el kit
- [x] Celular · [ ] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro *(solo la lista piloto)*

## Diferencias aceptadas
Ninguna por ahora. La lista piloto es una versión simplificada y debe igualarse al PHP en su ronda.
