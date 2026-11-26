# Etapa 0 · Inventario para la auditoría

> Plan: `docs/plan-auditoria-agentes.md`, etapa 0. Auditor: auditor-paridad (solo lectura), 26-nov-2026.
> Repo: `Ecovita-crm` en `4e30cfd`. Referencia PHP: `carcopilator` en `68c6309` (10-nov-2026; ver H14). Sin datos de pacientes.

## Resumen
- **119 rutas de API** (`apps/api/src/app/api`). `revisar-rutas`: todas protegidas o públicas a propósito. `limite-lineas`: ningún archivo pasa de 300.
- **23 módulos con pantalla** en `registro.ts`, más las públicas de `main.tsx` (`/login`, `/tv`, `/validar/*`, recuperar/restablecer, 2FA, `/empresa`, `/pacientes/carnet`).
- **53 migraciones PostgreSQL** (`sql/pg/001…053`) en los esquemas `seguridad`, `sistema`, `clinico`, `agenda`, `documentos`, `ocupacional`, `pacs`, `inventario`, `compras`, `ventas`, `finanzas` y `contabilidad`.
- Casi todas las API usan `/<modulo>/[accion]`: la ruta pide el permiso de entrada y cada acción revisa el suyo.
- **Siguen abriendo el CRM** botones de Pacientes, Médicos, Historia clínica, Certificados y Evaluación/Notas que apuntan a módulos ya migrados (H1–H5): choca con la condición obligatoria de CLAUDE.md.

## Prioridad sugerida (etapas 2–4)
| Prioridad | Módulos |
|---|---|
| P1 (uso diario) | Agenda · Pacientes · Historia clínica · Ventas/Caja (y POS) |
| P2 (clínico frecuente) | Médicos · Evaluación médica · Notas de evolución · Recetas y Órdenes · Certificados |
| P3 (operación y finanzas) | PACS · Inventario · Ítems · Tesorería · Compras · Contabilidad · Gasto Express · Contactos · Certificación e-CF · Médico-legales |
| P4 (menos uso o configuración) | Empresas · Reporte de salud · Tareas · Vademécum · Plantillas · Configuraciones · Usuarios · Mi perfil · Login |
| P5 (interno) | Kit · Migración · Dashboard |

## Inventario por módulo
| Módulo | Rutas web | API | Permiso de entrada | Tablas PG (migraciones) | Ficha | Abre el CRM |
|---|---|---|---|---|---|---|
| Agenda 🟨 | `/agenda`, `/tv` | `/api/agenda/:accion` (≈41), `/api/tv`, `/api/cron/agenda`, `/api/publico/cita` | `puede_ver_citas` | `agenda.*`, `sistema.horarios_atencion/feriados`, `inventario.consumos_cita` (009, 015, 016, 038) | `agenda.md` | Solo la imagen de la receta adjunta (H10) |
| Pacientes ✅ | `/pacientes`, `/nuevo`, `/:id`, `/:id/editar`, `/carnet` | `/api/pacientes` + 16 subrutas | `puede_ver_pacientes` | `clinico.pacientes` (004, 029) | `pacientes.md` | **Sí, ~25 enlaces** (H1) |
| Historia clínica 🟨 | `/historia-clinica`, `/:id` | `/api/historia/:accion` (≈29) | `puede_ver_historia_clinica` | `clinico.historias_clinicas`, `hc_*` (010, 014, 019) | `historia_clinica.md` | **Sí** (H4, H6) |
| Ventas y Caja | `/ventas`, `/caja`, `/nueva`, `/:id`, `/validar/factura` | `/api/ventas/:accion` (≈22), `/api/publico/factura` | `puede_ver_facturas` | `ventas.*`, `finanzas.ncf_*`, `impuestos`, `ecf_envios` (040–052) | `finanzas.md` | No |
| Médicos ✅ | `/medicos`, `/:id` | `/api/medicos` + 16 subrutas (`conAuth(null)`) | por acción | `clinico.medicos`, `especialidades`, `medico_horarios` | `medicos.md` | **Sí** (H2, H3) |
| Evaluación médica 🟨 | `/evaluacion_medica`, `/nueva`, `/:id`, `/:id/editar` | `/api/evaluaciones/:accion` (≈29) | `puede_ver_evaluaciones` | `clinico.evaluaciones*` (021–028) | `evaluacion_medica.md` | Papelera (H8), adjuntos viejos (H9), código muerto (H7) |
| Notas de evolución ✅ | `/notas-evolucion`… | `/api/notas/:accion` (≈13) | `puede_ver_evaluaciones` | `clinico.notas_evolucion*` (033) | `notas_evolucion.md` | Estudios viejos (H9) |
| Recetas y Órdenes 🟨 | `/recetas`, `/ordenes` | `/api/docmed/:accion` (≈22) | `puede_ver_indicaciones` | `documentos.recetas*`, `indicacion*` (011, 017, 020) | `recetas-ordenes.md` | No |
| Certificados 🟨 | `/certificados`, `/plantillas`, `/:id` | `/api/certificados/:accion` (≈30) | `puede_ver_certificados` | `documentos.certificado*` (024, 036) | `certificados.md` | **Sí** (H5) |
| PACS 🟨 | `/pacs`… | `/api/pacs/:accion` (≈46) | `puede_ver_pacs` | `pacs.*` (012) | `pacs.md` | Papelera (H8) |
| Inventario 🟨 | `/inventario` | `/api/inventario/:accion` (≈39) | `puede_ver_inventario` | `inventario.*`, `compras.ordenes*` (008, 034–038) | `inventario.md` | No |
| Ítems 🟨 | `/item`, `/masivos`, `/nuevo`, `/:id/editar` | `/api/items/:accion` (≈29) | `puede_ver_items` | `finanzas.items`, `item_*` | `item.md` | No |
| Tesorería | `/tesoreria`… | `/api/tesoreria/:accion` (≈25) | `puede_ver_contabilidad` | `contabilidad.bancos*`, `caja_chica*`, `conciliaciones`, `finanzas.tasas_cambio` (049, 050) | `finanzas.md` | No |
| Compras | `/compras` | `/api/compras/:accion` (≈8) | `puede_ver_contabilidad` | `compras.facturas`, `pagos` (048) | `finanzas.md` | No |
| Contabilidad | `/contabilidad` | `/api/contabilidad/:accion` (≈33) | `puede_ver_contabilidad` | `contabilidad.*` (006) | `finanzas.md` | No |
| Gasto Express | `/gasto-express` | `/api/gasto-express/:accion` (≈8) | `puede_usar_gasto_express` | `contabilidad.gastos`, `gasto_reglas` | `finanzas.md` | No |
| Contactos | `/contactos` | `/api/contactos/:accion` (`conAuth(null)`) | por acción | `finanzas.contactos` (037, 042) | `finanzas.md` | No |
| Certificación e-CF | `/certificacion-ecf` | `/api/ecf`, `/api/padron`, `/api/cron/padron` | `puede_cfg_contabilidad` | `finanzas.ecf_*`, `padron_*` (045, 052, 053) | `finanzas.md` | No |
| Médico-legales 🟨 | `/medico-legales`… | `/api/medico-legales/:accion` (≈26) | `puede_ver_documentos_legales` | `documentos.medico_legal*` | `medico-legales.md` | No |
| Empresas ✅ | `/empresas`, `/:id` | `/api/empresas` + subrutas | `puede_ver_empresas` (editar: superadmin) | `ocupacional.empresas`… (030) | `empresas.md` | No |
| Reporte de salud ✅ | `/reporte-salud` | `/api/reporte-salud/:accion` (≈14) | `puede_ver_reporte_salud` | `ocupacional.reportes_salud`, `rs_seguimiento` (031, 032) | `reporte_salud.md` | No |
| Tareas 🟨 | `/tareas` | `/api/tareas/:accion` (≈13; el PHP tiene 19) | `puede_ver_tareas` | `agenda.tareas` | `tareas.md` | No |
| Vademécum 🟨 | `/vademecum` | `/api/vademecum/:accion` (≈10) | `puede_ver_vademecum` | `documentos.medicamentos` (017) | `vademecum.md` | No |
| Plantillas 🟨 | `/plantillas` | `/api/plantillas/:accion` | por pestaña | `documentos.indicacion_plantillas` (020) | `plantillas.md` | No |
| Configuraciones 🟨 | `/configuracion`, `/:area` | `/api/configuracion/:accion` (≈39), `/api/preferencias` | `puede_configurar_sistema` + `puede_cfg_*` | `sistema.configuracion`… | `configuracion.md` | A propósito, secciones pendientes (H11) |
| Usuarios / Mi perfil / Login | `/gestionar-usuarios`, `/perfil`, `/login`… | `/api/usuarios`, `/api/perfil`, `/api/auth/*`, `/api/empresa` | superadmin / propio / público | `seguridad.*` (002, 013, 018) | `usuarios.md`, `perfil.md`, `login.md` | No |
| Kit · Migración · Dashboard | `/kit`, `/migracion`, `/` | `/api/migracion*`, `/api/marco` | superadmin / sesión | `sistema.migracion_corridas` (005) | `kit.md` | — |

Sin pantalla todavía (abren `PaginaPendiente`): Papelera, Ver logs, Reportes, Panel financiero, Ayuda, Privacidad y Eco.

## Hallazgos evidentes
| # | Sev. | Hallazgo | Evidencia | Arreglo propuesto | Estado |
|---|---|---|---|---|---|
| H1 | Alta | Pacientes abre el CRM para módulos ya migrados (agendar, evaluación, PACS, indicaciones, PDF de certificado, empresa, PDF de la HC). `Btn`/`Act` manda al CRM todo lo que no empieza con «/» | `pacientes/api.ts:48-49`; `ficha/piezas.tsx:48-56,76-77`; `ficha/Hero.tsx:75,85`; `ficha/Resumen.tsx:88,120,131,147-150`; `ficha/Listas.tsx`; `ficha/LineaVida.tsx:24-30`; `VistaRapida.tsx:74-75`; `form/AccionesRapidas.tsx:11,13` | Rutas internas (`/agenda?paciente_id=`, `/evaluacion_medica/nueva?paciente_id=`, `/pacs/:id`, `/certificados/:id`, `/empresas/:id`…) con `Link` | **arreglado** (ronda B): todo a rutas internas y PDF de Ecognia; solo queda la papelera general (H8). Probado: la ficha no tiene enlaces .php |
| H2 | Alta | Médicos abre Agenda y evaluaciones en el CRM | `medicos/api.ts:60-63`; `ficha/Agenda.tsx:18,31`; `ficha/Hoy.tsx:41,60,79`; `ficha/Hero.tsx:17`; `PulsoMedicos.tsx:38-44` | `/agenda`, `/agenda?cita=`, `/evaluacion_medica…` | **arreglado** (ronda B): Agenda y Evaluación internas; queda la firma (H3) |
| H3 | Media | Firma, sello y foto del médico se suben en el CRM con Médicos marcado ✅ | `medicos/api.ts:64`; `ficha/Firma.tsx:36`; `medicos.md:27` | Migrar la subida (privada) o marcar 🟨 | pendiente |
| H4 | Alta | Historia clínica › Documentos abre PACS y el PDF de evaluación en el CRM | `historia/api.ts:85-86`; `expediente/TabDocumentos.tsx:80,82` | `/pacs/:id` y PDF de Ecognia; corregir comentario y ficha | **arreglado** (ronda B): PACS interno y PDF de evaluación de Ecognia; las notas ya no abren pestaña nueva |
| H5 | Media | Certificados: «Ver/Nueva evaluación» abren el CRM | `certificados/useAcc.ts:15-16` | `nav('/evaluacion_medica/…')` | **arreglado** (ronda B) |
| H6 | Baja | Rutas internas de la Agenda abiertas en otra pestaña | `historia/PaginaHistoria.tsx:90,101`; `expediente/PaginaExpediente.tsx:89`; `expediente/Hero.tsx:73`; `medicos/ficha/Hoy.tsx:79` | `navigate()` / `Link` | **arreglado** (ronda B): `navegar`/`Link` en la misma pestaña |
| H7 | Baja | Código muerto con URLs del CRM | `evaluaciones/api.ts:44,47` | Borrar | **arreglado** (ronda B): borrados `crm.pdf` y `crm.lista` |
| H8 | Baja | «Ver papelera» abre `papelera.php` (Papelera sin migrar) | `evaluaciones/api.ts:46`; `pacs/api.ts:56`; `pacientes/api.ts:50` | Anotar como dependencia o papelera por módulo | pendiente |
| H9 | Media | Adjuntos viejos de Evaluación y Notas se abren en el CRM; la ficha de Notas dice que no | `evaluaciones/form/Adjuntos.tsx:60`; `notas/episodio/Estudios.tsx:30` | Copiar al almacenamiento privado y servir con sesión; corregir ficha | pendiente |
| H10 | Media (etapa 4) | Imagen de receta adjunta a la cita servida pública desde el CRM | `agenda/Detalle.tsx:119` | Servir por la API con sesión | pendiente |
| H11 | Baja | Configuraciones abre el CRM para secciones sin migrar (a propósito) | `configuracion/Paneles.tsx:37,52`; `PaginaCentro.tsx:37` | Quitarlos sección por sección | pendiente |
| H12 | Media | `docs/auditoria-kit.md` desactualizado (22-nov): faltan los módulos de Finanzas y Configuración | `docs/auditoria-kit.md` | `npm run auditar-kit` y revisar ⚠ | pendiente |
| H13 | Baja | README de módulos no cuadra con las fichas (Agenda, Ítems, Contabilidad, Gasto Express; faltan filas de Ventas, Compras, Tesorería, Contactos, Certificación) | `docs/modulos/README.md`; `agenda.md:108-118` | Actualizar | pendiente |
| H14 | Baja | Copia local del CRM PHP del 10-nov | `carcopilator` `68c6309` | `git pull` + `tools/extraer-*.mjs` antes de la etapa 2 | pendiente |
| H15 | Baja (etapa 5) | Tablas viejas junto a las nuevas (`finanzas.caja_sesiones`/`facturas*` vs `ventas.*`; `documentos.vademecum`) | `sql/pg/007`, `047`, `017` | Documentar o retirar tras el corte | pendiente |
| H16 | Info (etapa 4) | Rutas `conAuth(null)` con permiso adentro (medicos, contactos, ecf, padron, empresa, duplicados, preferencias, plantillas GET, gasto-express GET) | `medicos/route.ts:13,22`; `contactos/[accion]/route.ts:18,27`… | Revisar acción por acción (IDOR incluido) | pendiente |
| H17 | Info | Permisos finos del PHP (`puede_ver_caja`, `puede_gestionar_ncf`, `puede_caja`) no usados en Ventas | `MAPA-CRM.md`; `ventas/caja.ts:32,80` | Decidir con Carlos (etapas 4 y 7) | pendiente · Carlos |
