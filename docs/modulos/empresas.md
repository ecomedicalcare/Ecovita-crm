# Empresas · Salud ocupacional (`empresas`)

## Origen en el CRM PHP
- **Pantalla:** `empresas.php` (lista y ficha `?modo=ver&id=`) · **acciones:** `empresas-actions.php` · contacto de RR. HH.
  `includes/empresas-contacto.php` · correo: `empresa-correo-actions.php`, `assets/js/empresa-correo.js`,
  `includes/empresa-correo-helpers.php` · **CSS:** `assets/css/components/empresas.css`, `empresa-correo.css`
- **Tablas:** `empresas`, `pacientes` (empresa_id), `evaluaciones_medicas`, `empresas_correos_log`, `plantillas_correo_empresa`
- **Permisos:** `puede_ver_empresas`; crear/editar/eliminar piden `puede_crear_empresas`, `puede_editar_empresas` y
  `puede_eliminar_empresas`, que **no existen en el catálogo** del CRM: en la práctica solo el superadmin. Igual en Ecognia.

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/empresas.ts` |
| Servicio | `apps/api/src/modulos/empresas/` — `acceso.ts`, `lista.ts` (filtro, orden, pulso), `ficha.ts`, `guardar.ts` |
| Endpoints | `GET/POST /api/empresas` · `GET/PUT /api/empresas/:id` (`?editar=1` = get_empresa) · `POST /api/empresas/:id/activo` · `POST /api/empresas/eliminar` |
| Pantalla | `apps/web/src/modulos/empresas/` — `PaginaEmpresas`, `Pulso`, `Tarjeta`, `FormEmpresa`, `acciones`, `ficha/PaginaFichaEmp` |
| Estilos | `apps/web/src/kit/estilos/ecovita/empresas.css` (portado del CRM; hover solo con mouse; acento de Personalizar) |
| Migración | `sql/pg/030-empresas-papelera.sql` (motivo de la papelera) |

## Lista de paridad
### empresas-1 (hecha)
- [x] Pulso: registradas, activas/inactivas/sin correo (filtran al tocarlas), empleados vinculados, barras de 12 semanas,
  90 días y finalizadas, top 5 más evaluadas en 90 días.
- [x] Filtros en la dirección: búsqueda (nombre, comercial, RNC sin guiones; atajo «/»), sector, estado, correo, orden
  (nombre, más evaluaciones, más empleados, recientes), «Limpiar»; 12 por página con la paginación del kit.
- [x] Tarjetas: logo o iniciales con color estable, sector, RNC, inactiva, vinculados, evaluaciones, cobertura (anillo),
  contacto, correo o «Sin correo», última evaluación, interruptor Activa, ver, editar, enviar y menú ⋯.
- [x] Menú ⋯: ver ficha, ver sus evaluaciones (`/evaluacion_medica?empresa=`), reporte de salud, enviar, editar,
  activar/desactivar, mover a la papelera.
- [x] `crear_empresa` / `editar_empresa` / `get_empresa`: modal con datos generales, contacto de la empresa y de RR. HH.,
  dirección y notas; correos válidos (varios con coma) y RNC con aviso de repetido. Ctrl + Enter guarda.
- [x] `toggle_activo_empresa` (pide confirmación al desactivar).
- [x] `eliminar_empresa` (con motivo), `eliminar_masivo_empresas` (selección) y `eliminar_todo_empresas` (todo el filtro,
  todas las páginas, con el mismo WHERE de la lista); bitácora en cada una.
- [x] Ficha: cabecera con indicadores (vinculados, evaluaciones con finalizadas/borradores, cobertura, última), datos y
  RR. HH. (correos y teléfonos con enlace), empleados vinculados con buscador (ahora con **cargo y área**), últimas 30
  evaluaciones (abren la evaluación en Ecognia) y los correos enviados a la empresa.
- [x] «Enviar evaluaciones»: el envío a empresas de Evaluación médica (evaluacion-3) con el filtro de esa empresa.
- [x] Celular / tablet / escritorio · claro / oscuro (sin desborde a 240 y 375 px).

### Pendiente (próximas rondas)
- [ ] **empresas-2:** «Enviar a la empresa» completo del CRM (plantillas de correo de empresa, adjuntar el Reporte de
  salud además de las evaluaciones) y la papelera de empresas (restaurar) cuando se migre la papelera general.
- [ ] **reporte-salud-1:** Reporte de salud (`reporte-salud.php`, `reporte-salud-pdf.php`); mientras tanto el botón abre el
  del CRM en otra pestaña (diferencia aceptada, como en las demás rondas).
- [ ] Subir el logo de la empresa (hoy se muestra el del CRM con `urlCrm`).

## Corregido respecto al CRM
- La búsqueda por RNC ignora guiones y espacios; la búsqueda por nombre ignora tildes.
- El motivo de la papelera se guarda en la empresa (`motivo_borrado`), no solo en la bitácora.
- Desactivar pide confirmación (el CRM lo hacía con un solo clic).
