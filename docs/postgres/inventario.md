# Inventario y mapa MySQL → PostgreSQL

> Hecho a partir de la **estructura** de `db_ab9605_ecomed` (MySQL 8.0.42, 13-11-2026): 128 tablas + 7 vistas, 2 073
> columnas, 98 llaves foráneas, todas InnoDB, ~11 MB. Sin datos: el archivo que se subió traía datos y solo se usó su
> estructura (la copia con datos se borró de la sesión). Plan y reglas en [plan.md](plan.md).

**Resumen:** 82 se migran · 33 se fusionan (papeleras, catálogos duplicados, logs) · 1 se normaliza (`permisos`) ·
5 no se migran (sesiones y tokens) · 4 se descartan (tablas viejas) · 3 por revisar (imágenes antiguas) · 7 vistas se
recrean solo si se usan.

| Tabla MySQL | Columnas | Destino PostgreSQL | Acción | Nota |
|---|---|---|---|---|
| `citas` | 41 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `citas_estudios` | 12 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `citas_lista_espera` | 14 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `citas_pagos` | 7 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `citas_recordatorios_enviados` | 5 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `historial_citas` | 8 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `recordatorios_enviados` | 8 | `agenda.*` | migrar | historial_citas pasa a la auditoría |
| `papelera_citas` | 28 | `agenda.citas` | fusionar | filas con deleted_at |
| `papelera_citas_estudios` | 11 | `agenda.citas` | fusionar | filas con deleted_at |
| `agenda_tareas` | 21 | `agenda.tareas` | migrar |  |
| `eco_turnos` | 14 | `agenda.turnos_pantalla` | migrar | pantalla de turnos |
| `medicos_especialidades` | 6 | `clinico.especialidades` | migrar |  |
| `evaluacion_estudios_archivos` | 13 | `clinico.evaluacion_archivos` | migrar |  |
| `evaluaciones_medicas` | 173 | `clinico.evaluaciones` | migrar | 173 columnas: datos fijos en columnas, secciones del formulario en jsonb |
| `hc_adendas` | 6 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_alergias` | 10 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_antecedentes_familiares` | 11 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_antecedentes_personales` | 28 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_consultas` | 30 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_signos_vitales` | 14 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_tratamientos` | 18 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `hc_vacunas` | 10 | `clinico.hc_*` | migrar | mismo nombre sin prefijo de tabla vieja |
| `historia_clinica` | 21 | `clinico.historias_clinicas` | migrar |  |
| `medicos_horarios` | 6 | `clinico.medico_horarios` | migrar |  |
| `medicos` | 24 | `clinico.medicos` | migrar |  |
| `papelera_medicos` | 26 | `clinico.medicos` | fusionar | filas con deleted_at |
| `notas_evolucion` | 28 | `clinico.notas_evolucion*` | migrar |  |
| `notas_evolucion_adjuntos` | 11 | `clinico.notas_evolucion*` | migrar |  |
| `pacientes` | 28 | `clinico.pacientes` | migrar |  |
| `papelera_pacientes` | 29 | `clinico.pacientes` | fusionar | filas con deleted_at |
| `contab_activos_fijos` | 17 | `contabilidad.activos_fijos` | migrar |  |
| `contab_alertas` | 8 | `contabilidad.alertas` | migrar |  |
| `contab_asientos` | 16 | `contabilidad.asientos` | migrar |  |
| `contab_asientos_detalle` | 8 | `contabilidad.asientos_detalle` | migrar |  |
| `contab_banco_movimientos` | 12 | `contabilidad.banco_movimientos` | migrar |  |
| `contab_bancos` | 11 | `contabilidad.bancos` | migrar |  |
| `contab_caja_chica` | 10 | `contabilidad.caja_chica` | migrar |  |
| `contab_caja_chica_movimientos` | 12 | `contabilidad.caja_chica_movimientos` | migrar |  |
| `contab_centros_costo` | 7 | `contabilidad.centros_costo` | migrar |  |
| `contab_conceptos` | 9 | `contabilidad.conceptos` | migrar |  |
| `contab_cuentas` | 15 | `contabilidad.cuentas` | migrar |  |
| `contab_diarios` | 8 | `contabilidad.diarios` | migrar |  |
| `contab_gasto_reglas` | 8 | `contabilidad.gasto_reglas` | migrar |  |
| `contab_gastos` | 27 | `contabilidad.gastos` | migrar |  |
| `contab_periodos_contables` | 17 | `contabilidad.periodos_contables` | migrar |  |
| `contab_periodos_fiscales` | 17 | `contabilidad.periodos_fiscales` | migrar |  |
| `contab_periodos_historial` | 8 | `contabilidad.periodos_historial` | migrar |  |
| `contab_tipos_pago` | 8 | `contabilidad.tipos_pago` | migrar |  |
| `papelera_certificados` | 36 | `documentos.certificados` | fusionar | filas con deleted_at |
| `certificados_envios` | 8 | `documentos.certificados*` | migrar | historial pasa a la auditoría |
| `certificados_historial` | 7 | `documentos.certificados*` | migrar | historial pasa a la auditoría |
| `certificados_medicos` | 40 | `documentos.certificados*` | migrar | historial pasa a la auditoría |
| `indicaciones_medicas` | 20 | `documentos.documentos_medicos` | fusionar | un solo motor: receta, orden de estudio/laboratorio, referimiento; número y QR históricos intactos |
| `papelera_indicaciones` | 25 | `documentos.documentos_medicos` | fusionar | filas con deleted_at |
| `papelera_recetas` | 8 | `documentos.documentos_medicos` | fusionar | filas con deleted_at |
| `recetas_medicas` | 25 | `documentos.documentos_medicos` | fusionar | un solo motor: receta, orden de estudio/laboratorio, referimiento; número y QR históricos intactos |
| `indicacion_envios` | 8 | `documentos.envios` | fusionar | envíos por correo/WhatsApp |
| `recetas_log` | 7 | `documentos.envios` | fusionar | envíos por correo/WhatsApp |
| `medicamentos` | 19 | `documentos.medicamentos` | fusionar | dos catálogos de medicamentos → uno (se deduplica por nombre + concentración) |
| `vademecum` | 16 | `documentos.medicamentos` | fusionar | dos catálogos de medicamentos → uno (se deduplica por nombre + concentración) |
| `legal_documents_eventos` | 6 | `documentos.medico_legales*` | migrar |  |
| `legal_documents_signed` | 35 | `documentos.medico_legales*` | migrar |  |
| `certificados_plantillas` | 8 | `documentos.plantillas` | fusionar | plantillas por tipo de documento |
| `indicacion_plantillas` | 12 | `documentos.plantillas` | fusionar | plantillas por tipo de documento |
| `legal_document_templates` | 15 | `documentos.plantillas` | fusionar | plantillas por tipo de documento |
| `indicacion_medicamentos` | 16 | `documentos.receta_items` | fusionar |  |
| `recetas_medicamentos` | 16 | `documentos.receta_items` | fusionar |  |
| `caja_sesiones` | 15 | `finanzas.*` | migrar | base para Facturación e-CF |
| `facturacion_pendiente` | 10 | `finanzas.*` | migrar | base para Facturación e-CF |
| `facturas` | 37 | `finanzas.*` | migrar | base para Facturación e-CF |
| `facturas_items` | 14 | `finanzas.*` | migrar | base para Facturación e-CF |
| `facturas_pagos` | 11 | `finanzas.*` | migrar | base para Facturación e-CF |
| `ncf_secuencias` | 12 | `finanzas.*` | migrar | base para Facturación e-CF |
| `ncf_tipos` | 6 | `finanzas.*` | migrar | base para Facturación e-CF |
| `items` | 30 | `finanzas.items*` | migrar | catálogo de estudios y servicios |
| `items_categorias` | 6 | `finanzas.items*` | migrar | catálogo de estudios y servicios |
| `items_subcategorias` | 6 | `finanzas.items*` | migrar | catálogo de estudios y servicios |
| `items_unidades` | 5 | `finanzas.items*` | migrar | catálogo de estudios y servicios |
| `inventario_articulos` | 30 | `inventario.articulos` | migrar |  |
| `inventario_documentos` | 16 | `inventario.documentos` | migrar |  |
| `inventario_movimientos` | 22 | `inventario.movimientos` | migrar |  |
| `empresas` | 20 | `ocupacional.*` | migrar | salud ocupacional |
| `empresas_correos_log` | 11 | `ocupacional.*` | migrar | salud ocupacional |
| `plantillas_correo_empresa` | 11 | `ocupacional.*` | migrar | salud ocupacional |
| `pacs_archivos` | 15 | `pacs.*` | migrar |  |
| `pacs_entregas` | 6 | `pacs.*` | migrar |  |
| `pacs_estudios` | 30 | `pacs.*` | migrar |  |
| `pacs_ia_mensajes` | 7 | `pacs.*` | migrar |  |
| `pacs_informes` | 17 | `pacs.*` | migrar |  |
| `pacs_informes_versiones` | 14 | `pacs.*` | migrar |  |
| `pacs_plantillas_categorias` | 6 | `pacs.*` | migrar |  |
| `pacs_plantillas_informe` | 15 | `pacs.*` | migrar |  |
| `pacs_tipo_categoria` | 3 | `pacs.*` | migrar |  |
| `papelera_pacs` | 43 | `pacs.*` | fusionar | filas con deleted_at |
| `papelera_pacs_archivos` | 15 | `pacs.*` | fusionar | filas con deleted_at |
| `papelera_pacs_plantillas` | 16 | `pacs.*` | fusionar | filas con deleted_at |
| `estudios_imagenes` | 21 | `pacs.estudios_antiguos` | revisar | módulo de imágenes anterior a PACS: se migra si tiene datos |
| `imagenes_categorias` | 6 | `pacs.estudios_antiguos` | revisar | módulo de imágenes anterior a PACS: se migra si tiene datos |
| `imagenes_tipos_estudio` | 6 | `pacs.estudios_antiguos` | revisar | módulo de imágenes anterior a PACS: se migra si tiene datos |
| `cambios_password` | 7 | `seguridad.cambios_password` | migrar | historial para no repetir contraseñas |
| `dispositivos_confianza` | 7 | `seguridad.dispositivos_confianza` | migrar |  |
| `login_attempts` | 4 | `seguridad.intentos_acceso` | fusionar | un solo registro de intentos (acceso y verificación de documentos) |
| `login_intentos_fallidos` | 7 | `seguridad.intentos_acceso` | fusionar | un solo registro de intentos (acceso y verificación de documentos) |
| `validacion_intentos` | 4 | `seguridad.intentos_acceso` | fusionar | un solo registro de intentos (acceso y verificación de documentos) |
| `roles_permisos` | 6 | `seguridad.rol_permisos` | migrar | permisos por defecto de cada rol |
| `permisos` | 140 | `seguridad.usuario_permisos` | normalizar | 140 columnas (una por permiso) → una fila por usuario y permiso |
| `usuario_preferencias` | 3 | `seguridad.usuario_preferencias` | migrar | jsonb |
| `admin_users` | 37 | `seguridad.usuarios` | migrar | 37 columnas → usuarios + preferencias de seguridad |
| `papelera_usuarios` | 20 | `seguridad.usuarios` | fusionar | filas con deleted_at |
| `activity_logs` | 11 | `sistema.auditoria` | fusionar | una sola auditoría jsonb (antes/después) |
| `logs_eliminados` | 18 | `sistema.auditoria` | fusionar | una sola auditoría jsonb (antes/después) |
| `configuracion_clinica` | 9 | `sistema.configuracion` | migrar | clave/valor tipado |
| `asistente_eventos` | 7 | `sistema.eco_eventos` | fusionar | asistente Eco |
| `eco_saludos` | 3 | `sistema.eco_eventos` | fusionar | asistente Eco |
| `dias_festivos` | 10 | `sistema.feriados` | fusionar | dos tablas de feriados → una |
| `feriados` | 5 | `sistema.feriados` | fusionar | dos tablas de feriados → una |
| `horarios_atencion` | 8 | `sistema.horarios_atencion` | migrar |  |
| `notificaciones_log` | 10 | `sistema.notificaciones` | fusionar |  |
| `notificaciones_usuarios` | 9 | `sistema.notificaciones` | fusionar |  |
| `auth_tokens` | 8 | `—` | no migrar | sesiones y tokens: en el corte todos vuelven a entrar |
| `doctors` | 4 | `—` | descartar | tablas de la web antigua (reviews está dañada: columnas duplicadas) |
| `estadisticas_logs` | 7 | `—` | descartar | resumen calculado; se obtiene de la auditoría |
| `jwt_sesiones` | 9 | `—` | no migrar | sesiones y tokens: en el corte todos vuelven a entrar |
| `jwt_sesiones_nombres` | 4 | `—` | no migrar | sesiones y tokens: en el corte todos vuelven a entrar |
| `password_reset_tokens` | 5 | `—` | no migrar | sesiones y tokens: en el corte todos vuelven a entrar |
| `reviews` | 10 | `—` | descartar | tablas de la web antigua (reviews está dañada: columnas duplicadas) |
| `sesiones_activas` | 11 | `—` | no migrar | sesiones y tokens: en el corte todos vuelven a entrar |
| `usuarios` | 8 | `—` | descartar | tabla vieja anterior a admin_users (se confirma que no tenga uso) |
