/**
 * Qué se va con cada tipo al borrarlo para siempre (pap-4). Regla: solo se borra lo que es PARTE del elemento (sus imágenes,
 * sus medicamentos…). Lo que apunta a él y no es suyo lo FRENA: se dice qué es y no se borra nada. Así, aunque mañana una
 * tabla nueva apunte aquí, por defecto frena en vez de perderse. «tabla» = cualquiera de sus llaves; «tabla.columna» = solo esa.
 */
export const PARTES: Record<string, readonly string[]> = {
  cita: ['agenda.cita_consentimientos', 'agenda.cita_estudios', 'agenda.cita_recordatorios', 'agenda.historial_citas',
    'agenda.recordatorios_enviados', 'agenda.sala_llamados', 'agenda.sala_turnos'],
  estudio_pacs: ['pacs.archivos', 'pacs.informes', 'pacs.informes_versiones', 'pacs.entregas', 'pacs.adendas', 'pacs.criticos', 'pacs.ia_conversaciones',
    'pacs.ia_mensajes', 'pacs.mapas', 'pacs.medidas_equipo', 'pacs.visor_sesiones', 'pacs.sin_asignar.asignada_estudio_id', 'pacs.sin_asignar.asignada_archivo_id'],
  evaluacion: ['clinico.evaluacion_archivos', 'clinico.evaluacion_historial'],
  consulta: ['clinico.hc_adendas', 'clinico.hc_signos_vitales', 'clinico.hc_tratamientos.consulta_id'],
  historia: ['clinico.hc_alergias', 'clinico.hc_vacunas', 'clinico.hc_antecedentes_personales', 'clinico.hc_antecedentes_familiares', 'clinico.hc_tratamientos'],
  alergia: [], vacuna: [], antecedente_personal: [], antecedente_familiar: [], adenda: [],
  indicacion: ['documentos.indicacion_envios', 'documentos.indicacion_medicamentos', 'documentos.indicacion_versiones'],
  medico_legal: ['documentos.medico_legal_eventos'],
  empresa: ['ocupacional.tarifario'],
  certificado: ['documentos.certificado_envios', 'documentos.certificado_historial'],
  paciente: ['clinico.paciente_seguros'],
  nota: ['clinico.notas_evolucion_adendas', 'clinico.notas_evolucion_adjuntos'],
  item: ['finanzas.ars_tarifas', 'ocupacional.tarifario'],
  articulo: ['inventario.lotes'],
  ars: ['finanzas.ars_tarifas', 'clinico.medico_ars'],
  // Lo propio de la cuenta (permisos, sesiones, preferencias). Lo demás que hizo la frena
  usuario: ['seguridad.usuario_preferencias', 'seguridad.dispositivos_confianza', 'seguridad.sesiones', 'seguridad.sesion_nombres', 'seguridad.sesion_dos_pasos', 'seguridad.tokens',
    'seguridad.usuario_panel.usuario_id', 'seguridad.cambios_password', 'seguridad.llaves_acceso', 'seguridad.usuario_permisos', 'sistema.avisos_envios',
    'sistema.avisos_suscripciones', 'sistema.avisos_push', 'sistema.eco_avisos', 'sistema.eco_recorridos', 'sistema.eco_recuerdos', 'sistema.eco_saludos'],
  contacto: [],
};

/** Avisos, tareas y copias que siguen existiendo sin él: solo se les quita el enlace. */
export const SUELTAS: ReadonlySet<string> = new Set([
  'agenda.tareas.cita_id', 'agenda.tareas.paciente_id', 'agenda.lista_espera.cita_id', 'sistema.notificaciones_log.cita_id',
  'pacs.antiguo_estudios.cita_id', 'pacs.antiguo_estudios.paciente_id', 'finanzas.contactos.paciente_id', 'finanzas.contactos.empresa_id',
]);

/** Enlaces que la base no declara como llave foránea pero existen (columnas *_id sin llave). */
export const SIN_LLAVE: readonly { hijo: string; col: string; padre: string }[] = [
  { hijo: 'agenda.sala_llamados', col: 'cita_id', padre: 'agenda.citas' },
  { hijo: 'agenda.sala_turnos', col: 'cita_id', padre: 'agenda.citas' },
  { hijo: 'inventario.consumos_cita', col: 'cita_id', padre: 'agenda.citas' },
  { hijo: 'clinico.notas_evolucion', col: 'cita_id', padre: 'agenda.citas' },
  { hijo: 'clinico.notas_evolucion', col: 'consulta_id', padre: 'clinico.hc_consultas' },
  { hijo: 'documentos.plantillas', col: 'empresa_id', padre: 'ocupacional.empresas' },
  { hijo: 'finanzas.contactos', col: 'empresa_id', padre: 'ocupacional.empresas' },
  { hijo: 'finanzas.contactos', col: 'paciente_id', padre: 'clinico.pacientes' },
  { hijo: 'ventas.documentos', col: 'cita_id', padre: 'agenda.citas' },
  { hijo: 'ventas.documentos', col: 'paciente_id', padre: 'clinico.pacientes' },
  { hijo: 'ventas.lineas', col: 'item_id', padre: 'finanzas.items' },
];

/** Cómo se le dice a la persona lo que lo frena (sin nombres de tablas). */
const NOMBRES: Record<string, string> = {
  'agenda.citas': 'citas', 'agenda.cita_estudios': 'citas', 'agenda.cita_pagos': 'pagos', 'agenda.lista_espera': 'lista de espera', 'clinico.evaluaciones': 'evaluaciones', 'clinico.evaluacion_archivos': 'adjuntos de evaluaciones', 'clinico.hc_consultas': 'consultas',
  'clinico.historias_clinicas': 'historia clínica', 'clinico.notas_evolucion': 'notas de evolución', 'clinico.ordenes': 'órdenes', 'clinico.pacientes': 'pacientes',
  'clinico.paciente_seguros': 'seguros de pacientes', 'documentos.certificados': 'certificados', 'documentos.indicaciones': 'recetas u órdenes', 'documentos.recetas': 'recetas',
  'documentos.medico_legales': 'documentos médico-legales', 'documentos.plantillas': 'plantillas', 'documentos.visitas': 'constancias de visita', 'pacs.estudios': 'estudios de PACS',
  'pacs.sin_asignar': 'imágenes por asignar', 'ventas.documentos': 'facturas o cotizaciones', 'ventas.lineas': 'facturas o cotizaciones', 'finanzas.facturas': 'facturas',
  'finanzas.ars': 'seguros', 'finanzas.ars_reclamos': 'reclamos a la ARS', 'finanzas.ars_lotes': 'lotes de la ARS', 'finanzas.facturacion_pendiente': 'facturación pendiente',
  'inventario.articulos': 'artículos', 'inventario.movimientos': 'movimientos de inventario', 'inventario.documentos': 'documentos de inventario', 'inventario.insumos_estudio': 'insumos de estudios',
  'inventario.consumos_cita': 'insumos usados', 'compras.ordenes': 'órdenes de compra', 'compras.orden_lineas': 'órdenes de compra', 'compras.facturas': 'facturas de compra',
  'ocupacional.empleados': 'empleados', 'ocupacional.jornadas': 'jornadas', 'ocupacional.jornada_empleados': 'jornadas', 'ocupacional.importaciones': 'importaciones de empleados',
  'nomina.honorario_reglas': 'reglas de honorarios',
};
export const nombreDe = (tabla: string) => NOMBRES[tabla] ?? 'otros registros';
