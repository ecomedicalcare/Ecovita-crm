# Auditoría · Etapa 0 — Inventario de Ecognia

**Fecha:** 26-nov-2026 · **Plan:** `docs/plan-auditoria-agentes.md` · **Agente:** auditor-paridad (solo lectura)
**Fuentes:** `apps/web/src/modulos/registro.ts`, `apps/web/src/main.tsx`, `apps/api/src/app/api/**/route.ts`, `apps/api/src/modulos/*`,
`sql/pg/001…053`, `docs/modulos/README.md` y fichas, `MAPA-CRM.md` y `includes/permisos_catalogo.php` del CRM (commit `68c6309`, 10-nov-2026).

Notas generales
- `npm run revisar-rutas`: ✓ las 119 rutas de la API están protegidas o son públicas a propósito (auth, `publico/*`, `cron/*`, `health`, `tv` con clave).
- Las rutas `/api/<mod>/[accion]` tienen un permiso de entrada y cada acción revisa su permiso fino adentro (`exigir`/`puede`). «n» es aproximado.
- `conAuth(null)` = solo pide sesión y el permiso lo revisa cada acción. Se marca ⚠ cuando además no coincide con el PHP.
- `docs/auditoria-kit.md`: ningún módulo en ✗.

## Inventario por módulo

| Módulo (clave) | Rutas web | Permiso (registro) | Endpoints API (n) | Sin permiso o distinto al PHP | Tablas PG | Estado | Abre el CRM |
|---|---|---|---|---|---|---|---|
| Dashboard | `/` | — | `marco` (2) | — | conteos de casi todos los esquemas | ⬜ (solo saludo) | — |
| Login | `/login`, `/verificar-2fa`, `/recuperar-contrasena`, `/restablecer-contrasena`, `/verificar-correo`, `/cambiar-contrasena`, `/empresa` | pública / sesión | `auth/*` (12), `empresa/[accion]` (3) | `empresa`: `conAuth(null)` + `exigirPrincipal` ✓ | `seguridad.*`, `sistema.configuracion` | 🟨 falta Google | — |
| Mi perfil | `/perfil`, `/perfil/:id` | — / superadmin | `perfil/*` (10) | — | `seguridad.sesiones`, `dispositivos_confianza`, `sistema.auditoria` | ✅ | — |
| Usuarios | `/gestionar-usuarios` | superadmin | `usuarios/*` (≈18) | papelera GET `conAuth(null)` + rol ✓ | `seguridad.usuarios`, `usuario_permisos`, `rol_permisos` | ✅ (falta foto) | — |
| Pacientes | `/pacientes`, `/nuevo`, `/:id`, `/:id/editar`, `/carnet` | `puede_ver/crear/editar_pacientes` | `pacientes/*` (19) | papelera = solo mover | `clinico.pacientes`, `hc_*`, `agenda.citas`, `documentos.*`, `pacs.estudios`, `ventas.documentos` | ✅ | **Sí** (ver hallazgo 1) |
| Empresas | `/empresas`, `/empresas/:id` | `puede_ver_empresas` | `empresas/*` (13) | crear/editar/eliminar solo superadmin (igual al PHP) | `ocupacional.*` | ✅ | — |
| Médicos | `/medicos`, `/medicos/:id` | — (API) | `medicos/*` (20) `conAuth(null)` | ⚠ no usa `puede_crear_medicos`, `puede_ver_papelera_medicos`, `puede_restaurar_medicos` | `clinico.medicos`, `medico_horarios`, `especialidades` | ✅ | **Sí** (hallazgo 3) |
| Historia clínica | `/historia-clinica`, `/:id` | `puede_ver_historia_clinica` | `historia/[accion]` (≈29) | — | `clinico.historias_clinicas`, `hc_*` | 🟨 | **Sí** (hallazgo 2) |
| Agenda | `/agenda`, `/tv` | `puede_ver_citas` | `agenda/[accion]` (≈41), `tv`, `cron/agenda`, `publico/cita` | ⚠ restaurar cita usa `puede_eliminar_citas` | `agenda.*`, `contabilidad.*` | 🟨 | — |
| Tareas | `/tareas` | `puede_ver_tareas` | (≈13) | — | `agenda.tareas` | 🟨 | — |
| Evaluación médica | `/evaluacion_medica` (+ nueva, :id, editar) | `puede_ver/crear_evaluaciones` | (≈33), `publico/evaluacion` | — | `clinico.evaluaciones*` | 🟨 | **Sí** (papelera, adjuntos CRM) |
| Notas de evolución | `/notas-evolucion` (+ nueva, :id) | `puede_ver/crear_evaluaciones` | (≈14) | — | `clinico.notas_evolucion*` | ✅ | **Sí** (estudio de origen CRM) |
| Certificados | `/certificados` (+ plantillas, :id), `/validar/certificado` | `puede_ver/editar_certificados` | (≈33) | `puede_eliminar_perm_certificados` sin usar | `documentos.certificados*` | 🟨 | **Sí** (hallazgo 4) |
| Recetas y Órdenes | `/recetas`, `/ordenes`, `/validar/indicacion` | `puede_ver_indicaciones` | `docmed` (≈23) | — | `documentos.indicaciones*` | 🟨 | — |
| Vademécum | `/vademecum` | `puede_ver_vademecum` | (≈10) | — | `documentos.medicamentos` | 🟨 | — |
| Médico-legales | `/medico-legales` (+ plantillas, firmar, :id) | `puede_ver/crear_documentos_legales` | (≈26) | — | `documentos.medico_legales*` | 🟨 | — |
| Plantillas | `/plantillas` | — (por pestaña) | (2) | — | `documentos.*_plantillas` | 🟨 | — |
| Reporte de salud | `/reporte-salud` | `puede_ver_reporte_salud` | (≈14) | — | `ocupacional.reportes_salud` | ✅ | — |
| PACS | `/pacs` (+ nuevo, plantillas, :id, informe) | `puede_ver/crear/editar_pacs` | (≈46) | ⚠ no usa `puede_subir_pacs`, `puede_restaurar_pacs` | `pacs.*` | 🟨 salvo papelera | **Sí** (papelera) |
| Ítems | `/item` (+ masivos, nuevo, editar) | `puede_ver/crear/editar_items` | (≈29) | — | `finanzas.items*` | 🟨 | — |
| Inventario | `/inventario` | `puede_ver_inventario` | (≈36) | — | `inventario.*`, `compras.ordenes` | 🟨 | — |
| Ventas / Caja | `/ventas`, `/caja`, `/nueva`, `/:id`, `/validar/factura` | `puede_ver/crear_facturas` | (≈21) | — | `ventas.*`, `finanzas.ncf_*` | 🔁 rehecho | — |
| Contactos | `/contactos` | facturas, inventario o contabilidad | (5) | ✓ | `finanzas.contactos` | hecho | — |
| Tesorería | `/tesoreria` (+ conciliación) | `puede_ver_contabilidad` | (≈25) | — | `contabilidad.bancos*`, `caja_chica*` | hecho | — |
| Compras | `/compras` | `puede_ver_contabilidad` | (≈9) | — | `compras.*` | hecho | — |
| Gasto Express | `/gasto-express` | `puede_usar_gasto_express` | (≈10) | ✓ | `contabilidad.gastos` | **README dice ⬜; hecho** | — |
| Contabilidad | `/contabilidad` | `puede_ver_contabilidad` | (≈38) | — | `contabilidad.*` | **README dice ⬜; hecha** | — |
| Certificación e-CF | `/certificacion-ecf` | `puede_cfg_contabilidad` | `ecf` (≈10), `padron` (4) | ⚠ padrón `buscar` revisa `puede_ver_existencias` (no existe) | `finanzas.ecf_*`, `padron_*` | hecho | — |
| Configuración | `/configuracion` (+ áreas) | `puede_ver_configuracion` | (≈39) | — | `sistema.*` | terminada salvo Inteligencia | solo secciones en espera |
| Migración / Kit | `/migracion`, `/kit` | superadmin | (4) | ✓ | — | interno | — |

## Módulos del PHP sin equivalente en Ecognia
- Panel financiero (`finanzas`), Reportes (`reportes`), Ver logs (`ver_logs`, falta la papelera de logs), **Papelera** (23 archivos,
  32 acciones; varios módulos todavía mandan a `papelera.php`), Dashboard real, Eco, Centro de ayuda, Privacidad y términos,
  Compatibilidad PHP (→ Diagnóstico), crons (solo agenda, PACS y padrón).
- «Soon» en el PHP sin código: Laboratorio, Hospitalización, ARS, CxC y CxP (cubiertos en parte por Contactos y Compras).

## Mapa de qué auditar (prioridad)
1. Agenda · 2. Pacientes · 3. Historia clínica · 4. Ventas / Caja / e-CF · 5. Evaluación + Notas · 6. Médicos ·
7. PACS, Certificados, Recetas y Órdenes, Médico-legales · 8. Contabilidad, Tesorería, Compras, Gasto Express, Contactos ·
9. Inventario, Ítems, Tareas, Vademécum, Plantillas, Reporte de salud, Empresas · 10. Configuración, Usuarios, Perfil, Login.

## Hallazgos

| # | Severidad | Evidencia (archivo:línea) | Arreglo propuesto | Estado |
|---|---|---|---|---|
| 1 | Alta | `pacientes/ficha/Listas.tsx:17,35,43,71,80,92,101`; `Resumen.tsx:88,120,131,147-150`; `LineaVida.tsx:24-30`; `Hero.tsx:75,85`; `pacientes/piezas.tsx:76-77`; `form/AccionesRapidas.tsx:11`; `pacientes/api.ts:48-49` | Pacientes (✅) abre `agenda.php`, `evaluacion-medica*.php`, `pacs*.php`, `indicaciones*.php`, `certificados-pdf.php`, `empresas.php`, `hc-exportar-pdf.php`: cambiarlos por las rutas de Ecognia | pendiente |
| 2 | Alta | `historia/api.ts:85-86` (en `expediente/TabDocumentos.tsx:80,82`) | «Abrir en PACS» → `/pacs/:id`; PDF de evaluación → el de Ecognia | pendiente |
| 3 | Alta | `medicos/api.ts:60-64` (en `ficha/Agenda.tsx`, `Hoy.tsx`, `Hero.tsx`, `PulsoMedicos.tsx`, `Firma.tsx`) | Médicos (✅): `/agenda`, `/evaluacion_medica/…`; firma con la API `medicos/[id]/sello` | pendiente |
| 4 | Media | `certificados/useAcc.ts:16` | Abrir `/evaluacion_medica/:id` o `/evaluacion_medica/nueva?paciente_id=` | pendiente |
| 5 | Media | `apps/api/src/modulos/agenda/guardar.ts:176` vs `carcopilator/Papelera_Citas.php:95` | Restaurar cita debe exigir `puede_restaurar_citas` como el PHP | pendiente |
| 6 | Media | `apps/api/src/modulos/fiscal/padron.ts:93` (`'puede_ver_existencias' as never`) | Cambiar a `puede_ver_inventario` y quitar el `as never` | pendiente |
| 7 | Media | `evaluaciones/form/Adjuntos.tsx:60`; `notas/episodio/Estudios.tsx:30` | Adjuntos clínicos de origen CRM se abren con la sesión del PHP: copiarlos al almacenamiento privado y servirlos con `conAuth` | pendiente |
| 8 | Media | `pacs/api.ts:56`, `evaluaciones/api.ts:46`, `pacientes/api.ts:50` | Siguen mandando a `papelera.php`: priorizar la Papelera | pendiente |
| 9 | Baja | `evaluaciones/api.ts:44,47` (`crm.pdf`, `crm.lista` sin uso) | Borrar código muerto | pendiente |
| 10 | Baja | `apps/api/src/app/api/medicos/**/route.ts` (16 con `conAuth(null)`) | Correcto por diseño pero frágil: que `revisar-rutas` avise si falta un `exigir` | pendiente |
| 11 | Baja | Permisos del PHP sin uso en la API: `puede_subir_pacs`, `puede_restaurar_pacs`, `puede_crear_medicos`, `puede_restaurar_medicos`, `puede_ver_papelera_medicos`, `puede_restaurar_pacientes`, `puede_exportar_excel`, `puede_ver_finanzas` | Etapa 4; `puede_subir_pacs` debería exigirse al subir imágenes | pendiente |
| 12 | Baja | `sql/pg`: `finanzas.facturas`, `factura_items`, `factura_pagos`, `finanzas.caja_sesiones`, `facturacion_pendiente`, `agenda.cita_pagos`, `contabilidad.activos_fijos`, `sistema.eco_eventos` sin uso fuera de la migración | Etapa 5: pasarlas a `ventas.*` o marcarlas como históricas | pendiente |
| 13 | Baja | `docs/modulos/README.md:16,31,32,34` | Desactualizado (Contabilidad, Gasto Express, Agenda TV, Configuración; faltan Ventas, Compras, Tesorería, Contactos, Certificación e-CF) | pendiente |
| 14 | Baja | carcopilator en `68c6309` (10-nov) | `git pull` y `tools/extraer-*.mjs` antes de la etapa 2 | pendiente |
