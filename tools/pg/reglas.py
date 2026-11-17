"""Reglas de la migración MySQL → PostgreSQL de pg-1b (las usa tools/pg/generar.py).

Cada referencia se comprobó contra los JOIN del CRM (carcopilator): p. ej. `medico_id` apunta a admin_users en
certificados, indicaciones, recetas, evaluaciones y notas (se renombra a medico_usuario_id para que no confunda), y a
medicos en citas, historia clínica y PACS. Lo que el CRM usa con referencia variable se copia sin traducir (CRUDAS).
"""

# Tablas hechas en pg-1a (destino de llaves)
PREVIOS = {
    'admin_users': 'seguridad.usuarios', 'usuarios': 'seguridad.usuarios', 'medicos': 'clinico.medicos',
    'pacientes': 'clinico.pacientes', 'empresas': 'ocupacional.empresas', 'medicos_especialidades': 'clinico.especialidades',
}

# Áreas en orden de copia: (número de migración, clave, título, [tablas MySQL])
AREAS = [
    ('006', 'contabilidad', 'Contabilidad: catálogo de cuentas, asientos, bancos, caja chica, gastos y períodos', [
        'contab_cuentas', 'contab_centros_costo', 'contab_conceptos', 'contab_diarios', 'contab_tipos_pago', 'contab_periodos_fiscales',
        'contab_periodos_contables', 'contab_periodos_historial', 'contab_asientos', 'contab_asientos_detalle', 'contab_bancos',
        'contab_banco_movimientos', 'contab_caja_chica', 'contab_caja_chica_movimientos', 'contab_gasto_reglas', 'contab_gastos',
        'contab_activos_fijos', 'contab_alertas']),
    ('007', 'finanzas', 'Finanzas: catálogo de estudios y servicios, NCF, caja y facturas', [
        'items_unidades', 'items_categorias', 'items_subcategorias', 'items', 'ncf_tipos', 'ncf_secuencias', 'caja_sesiones', 'facturas',
        'facturas_items', 'facturas_pagos', 'facturacion_pendiente']),
    ('008', 'inventario', 'Inventario: artículos, documentos y movimientos', ['inventario_articulos', 'inventario_documentos', 'inventario_movimientos']),
    ('009', 'agenda', 'Agenda: citas (+ papelera), estudios, pagos, espera, recordatorios, tareas, turnos y calendario', [
        'citas', 'citas_estudios', 'citas_pagos', 'citas_lista_espera', 'citas_recordatorios_enviados', 'recordatorios_enviados',
        'historial_citas', 'agenda_tareas', 'eco_turnos', 'horarios_atencion', 'dias_festivos', 'feriados', 'notificaciones_log',
        'notificaciones_usuarios', 'asistente_eventos', 'eco_saludos']),
    ('010', 'historia', 'Historia clínica, evaluaciones médicas, notas de evolución y correos a empresas', [
        'historia_clinica', 'hc_consultas', 'hc_signos_vitales', 'hc_adendas', 'hc_alergias', 'hc_antecedentes_personales',
        'hc_antecedentes_familiares', 'hc_tratamientos', 'hc_vacunas', 'evaluaciones_medicas', 'notas_evolucion',
        'evaluacion_estudios_archivos', 'notas_evolucion_adjuntos', 'plantillas_correo_empresa', 'empresas_correos_log']),
    ('011', 'documentos', 'Documentos médicos: indicaciones, recetas, certificados, médico-legales, plantillas y catálogos', [
        'medicamentos', 'vademecum', 'indicacion_plantillas', 'indicaciones_medicas', 'indicacion_medicamentos', 'indicacion_envios',
        'recetas_medicas', 'recetas_medicamentos', 'recetas_log', 'certificados_plantillas', 'certificados_medicos', 'certificados_envios',
        'certificados_historial', 'legal_document_templates', 'legal_documents_signed', 'legal_documents_eventos']),
    ('012', 'pacs', 'PACS: estudios (+ papelera), archivos, informes, plantillas, entregas y el módulo de imágenes anterior', [
        'pacs_plantillas_categorias', 'pacs_tipo_categoria', 'pacs_plantillas_informe', 'pacs_estudios', 'pacs_archivos', 'pacs_informes',
        'pacs_informes_versiones', 'pacs_entregas', 'pacs_ia_mensajes', 'imagenes_categorias', 'imagenes_tipos_estudio', 'estudios_imagenes']),
]

_PREF = {'contab_': 'contabilidad.', 'inventario_': 'inventario.', 'pacs_': 'pacs.'}
DEST = {
    'items_unidades': 'finanzas.item_unidades', 'items_categorias': 'finanzas.item_categorias', 'items_subcategorias': 'finanzas.item_subcategorias',
    'items': 'finanzas.items', 'ncf_tipos': 'finanzas.ncf_tipos', 'ncf_secuencias': 'finanzas.ncf_secuencias', 'caja_sesiones': 'finanzas.caja_sesiones',
    'facturas': 'finanzas.facturas', 'facturas_items': 'finanzas.factura_items', 'facturas_pagos': 'finanzas.factura_pagos',
    'facturacion_pendiente': 'finanzas.facturacion_pendiente',
    'citas': 'agenda.citas', 'citas_estudios': 'agenda.cita_estudios', 'citas_pagos': 'agenda.cita_pagos', 'citas_lista_espera': 'agenda.lista_espera',
    'citas_recordatorios_enviados': 'agenda.cita_recordatorios', 'recordatorios_enviados': 'agenda.recordatorios_enviados',
    'historial_citas': 'agenda.historial_citas', 'agenda_tareas': 'agenda.tareas', 'eco_turnos': 'agenda.turnos_pantalla',
    'horarios_atencion': 'sistema.horarios_atencion', 'dias_festivos': 'sistema.dias_festivos', 'feriados': 'sistema.feriados',
    'notificaciones_log': 'sistema.notificaciones_log', 'notificaciones_usuarios': 'sistema.notificaciones_usuarios',
    'asistente_eventos': 'sistema.eco_eventos', 'eco_saludos': 'sistema.eco_saludos',
    'historia_clinica': 'clinico.historias_clinicas', 'evaluaciones_medicas': 'clinico.evaluaciones', 'notas_evolucion': 'clinico.notas_evolucion',
    'evaluacion_estudios_archivos': 'clinico.evaluacion_archivos', 'notas_evolucion_adjuntos': 'clinico.notas_evolucion_adjuntos',
    'plantillas_correo_empresa': 'ocupacional.plantillas_correo', 'empresas_correos_log': 'ocupacional.correos_enviados',
    'medicamentos': 'documentos.medicamentos', 'vademecum': 'documentos.vademecum', 'indicacion_plantillas': 'documentos.indicacion_plantillas',
    'indicaciones_medicas': 'documentos.indicaciones', 'indicacion_medicamentos': 'documentos.indicacion_medicamentos',
    'indicacion_envios': 'documentos.indicacion_envios', 'recetas_medicas': 'documentos.recetas', 'recetas_medicamentos': 'documentos.receta_medicamentos',
    'recetas_log': 'documentos.receta_envios', 'certificados_plantillas': 'documentos.certificado_plantillas', 'certificados_medicos': 'documentos.certificados',
    'certificados_envios': 'documentos.certificado_envios', 'certificados_historial': 'documentos.certificado_historial',
    'legal_document_templates': 'documentos.medico_legal_plantillas', 'legal_documents_signed': 'documentos.medico_legales',
    'legal_documents_eventos': 'documentos.medico_legal_eventos',
    'imagenes_categorias': 'pacs.antiguo_categorias', 'imagenes_tipos_estudio': 'pacs.antiguo_tipos_estudio', 'estudios_imagenes': 'pacs.antiguo_estudios',
}
for _, _, _, _ts in AREAS:
    for _t in _ts:
        if _t.startswith('hc_'): DEST[_t] = 'clinico.' + _t
        for _p, _e in _PREF.items():
            if _t not in DEST and _t.startswith(_p): DEST[_t] = _e + _t[len(_p):]

# Tablas que reciben filas de dos orígenes cuyos id pueden repetirse: único (legacy_tabla, legacy_id)
COMPUESTAS = {'agenda.cita_estudios', 'pacs.archivos', 'documentos.certificados'}

# Papeleras: se fusionan en su tabla como filas borradas; lo que no tiene columna va a papelera_datos (jsonb).
# mapa: columna destino → columna de la papelera ('@p' = la llave apunta a una fila que vino de una papelera)
_U = '>seguridad.usuarios'
PAPELERAS = {
    'papelera_citas': {'base': 'citas', 'legacy': 'cita_id_original', 'borrado': {'deleted_at': ('fecha_eliminacion', 't')}},
    'papelera_citas_estudios': {'base': 'citas_estudios', 'mapa': {'cita_id': 'papelera_cita_id@p'}},
    'papelera_indicaciones': {'base': 'indicaciones_medicas', 'legacy': 'indicacion_id', 'mapa': {'estado': 'estado_original'},
                              'borrado': {'deleted_at': ('eliminado_at', 't'), 'deleted_by': ('eliminado_por', _U), 'motivo_borrado': ('motivo', '')}},
    'papelera_recetas': {'base': 'recetas_medicas', 'legacy': 'receta_id', 'json': 'datos_json',
                         'borrado': {'deleted_at': ('eliminado_en', 't'), 'deleted_by': ('eliminado_por', _U), 'motivo_borrado': ('motivo', '')}},
    'papelera_certificados': {'base': 'certificados_medicos', 'mapa': {'estado': 'estado_original'},
                              'borrado': {'deleted_at': ('fecha_eliminacion', 't'), 'deleted_by': ('eliminado_por', _U), 'motivo_borrado': ('motivo_eliminacion', '')}},
    'papelera_pacs': {'base': 'pacs_estudios', 'legacy': 'estudio_id_original',
                      'borrado': {'deleted_at': ('fecha_eliminacion', 't'), 'deleted_by': ('eliminado_por', _U)}},
    'papelera_pacs_archivos': {'base': 'pacs_archivos', 'mapa': {'estudio_id': 'papelera_pacs_id@p'}},
    'papelera_pacs_plantillas': {'base': 'pacs_plantillas_informe', 'legacy': 'plantilla_id_original',
                                 'borrado': {'deleted_at': ('fecha_eliminacion', 't'), 'deleted_by': ('eliminado_por', _U)}},
}

# Tablas sin columna id en el CRM: su llave natural
SIN_ID = {'eco_saludos': {'orden': 'usuario_id', 'legacy': 'usuario_id'},
          'pacs_tipo_categoria': {'orden': 'modalidad,tipo_estudio', 'conflicto': 'modalidad, tipo_estudio'}}

# Referencias variables del CRM: se copian tal cual (bigint con comentario) y se resuelven al migrar su módulo
CRUDAS = {'periodo_id', 'medicamento_id', 'pago_origen_id', 'registro_id', 'entidad_id', 'referencia_id', 'origen_id'}
# cuenta_destino_id apunta a contab_bancos o a contab_caja_chica según cuenta_destino_tipo: se separa en dos llaves
POLIMORFICAS = {'cuenta_destino_id': [('banco_destino_id', 'cuenta_destino_tipo', 'banco', 'contab_bancos'),
                                      ('caja_destino_id', 'cuenta_destino_tipo', 'caja', 'contab_caja_chica')]}

USUARIO = {'creado_por', 'actualizado_por', 'updated_by', 'created_by', 'eliminado_por', 'completada_por', 'pagado_por', 'enviado_por',
           'subido_por', 'prescrito_por', 'cerrada_por', 'anulada_por', 'revocado_por', 'anulado_por', 'realizado_por', 'guardado_por',
           'registrado_por', 'responsable_id', 'autor_id', 'usuario_id', 'admin_user_id', 'asignado_a'}
MEDICO = {'medico_ref_id', 'medico_firma_id', 'medico_firmante_id', 'medico_interpreta_id', 'medico_interpretador_id',
          'medico_solicitante_id', 'medico_cofirmante_id', 'doctor_id'}
MEDICO_ES_USUARIO = {'notas_evolucion', 'certificados_medicos', 'indicaciones_medicas', 'recetas_medicas', 'evaluaciones_medicas'}
NOMBRE = {
    'paciente_id': 'pacientes', 'patient_id': 'pacientes', 'empresa_id': 'empresas', 'historia_clinica_id': 'historia_clinica',
    'historia_id': 'historia_clinica', 'consulta_id': 'hc_consultas', 'cita_id': 'citas', 'evaluacion_id': 'evaluaciones_medicas',
    'nota_id': 'notas_evolucion', 'certificado_id': 'certificados_medicos', 'indicacion_id': 'indicaciones_medicas', 'receta_id': 'recetas_medicas',
    'vademecum_id': 'medicamentos', 'template_id': 'legal_document_templates', 'doc_id': 'legal_documents_signed', 'informe_id': 'pacs_informes',
    'item_id': 'items', 'factura_id': 'facturas', 'caja_sesion_id': 'caja_sesiones', 'ncf_tipo_id': 'ncf_tipos', 'ncf_secuencia_id': 'ncf_secuencias',
    'metodo_pago_id': 'contab_tipos_pago', 'tipo_pago_id': 'contab_tipos_pago', 'asiento_id': 'contab_asientos', 'cierre_asiento_id': 'contab_asientos',
    'apertura_asiento_id': 'contab_asientos', 'concepto_id': 'contab_conceptos', 'centro_costo_id': 'contab_centros_costo', 'diario_id': 'contab_diarios',
    'periodo_contable_id': 'contab_periodos_contables', 'periodo_fiscal_id': 'contab_periodos_fiscales', 'banco_id': 'contab_bancos',
    'caja_chica_id': 'contab_caja_chica', 'articulo_id': 'inventario_articulos', 'revierte_id': 'inventario_movimientos',
}


def ref_de(origen, col, fk):
    """Tabla MySQL a la que apunta la columna (o None)."""
    if col in CRUDAS: return None
    if fk: return 'admin_users' if fk == 'usuarios' else fk
    if col == 'medico_id': return 'admin_users' if origen in MEDICO_ES_USUARIO else 'medicos'
    if col in USUARIO: return 'admin_users'
    if col in MEDICO: return 'medicos'
    if col == 'estudio_id': return 'pacs_estudios'
    if col == 'plantilla_id': return {'pacs_informes': 'pacs_plantillas_informe', 'empresas_correos_log': 'plantillas_correo_empresa'}.get(origen)
    if col.startswith('cuenta_') and col.endswith('_id'): return 'contab_cuentas'
    return NOMBRE.get(col)


RENOMBRES = {'patient_id': 'paciente_id', 'doctor_id': 'medico_id', 'admin_user_id': 'usuario_id', 'created_by': 'creado_por',
             'updated_by': 'actualizado_por', 'created_at': 'creado_en', 'updated_at': 'actualizado_en'}


def renombre(origen, col, ref, nombres):
    n = 'medico_usuario_id' if col == 'medico_id' and ref == 'admin_users' else RENOMBRES.get(col, col)
    return col if n != col and n in nombres else n


TITULOS = {
    'contab_cuentas': 'Catálogo de cuentas', 'contab_centros_costo': 'Centros de costo', 'contab_conceptos': 'Conceptos contables',
    'contab_diarios': 'Diarios', 'contab_tipos_pago': 'Tipos de pago', 'contab_periodos_fiscales': 'Períodos fiscales',
    'contab_periodos_contables': 'Períodos contables', 'contab_periodos_historial': 'Historial de períodos', 'contab_asientos': 'Asientos',
    'contab_asientos_detalle': 'Detalle de asientos', 'contab_bancos': 'Bancos', 'contab_banco_movimientos': 'Movimientos de banco',
    'contab_caja_chica': 'Cajas chicas', 'contab_caja_chica_movimientos': 'Movimientos de caja chica', 'contab_gasto_reglas': 'Reglas de gastos',
    'contab_gastos': 'Gastos', 'contab_activos_fijos': 'Activos fijos', 'contab_alertas': 'Alertas contables',
    'items_unidades': 'Unidades', 'items_categorias': 'Categorías de estudios y servicios', 'items_subcategorias': 'Subcategorías',
    'items': 'Estudios y servicios', 'ncf_tipos': 'Tipos de NCF', 'ncf_secuencias': 'Secuencias de NCF', 'caja_sesiones': 'Sesiones de caja',
    'facturas': 'Facturas', 'facturas_items': 'Líneas de factura', 'facturas_pagos': 'Pagos de facturas', 'facturacion_pendiente': 'Facturación pendiente',
    'inventario_articulos': 'Artículos', 'inventario_documentos': 'Documentos de inventario', 'inventario_movimientos': 'Movimientos de inventario',
    'citas': 'Citas', 'papelera_citas': 'Citas en la papelera', 'citas_estudios': 'Estudios de cada cita',
    'papelera_citas_estudios': 'Estudios de citas en la papelera', 'citas_pagos': 'Pagos de citas', 'citas_lista_espera': 'Lista de espera',
    'citas_recordatorios_enviados': 'Recordatorios de cita', 'recordatorios_enviados': 'Recordatorios enviados', 'historial_citas': 'Historial de citas',
    'agenda_tareas': 'Tareas de la agenda', 'eco_turnos': 'Pantalla de turnos', 'horarios_atencion': 'Horario de atención',
    'dias_festivos': 'Días festivos', 'feriados': 'Feriados', 'notificaciones_log': 'Notificaciones enviadas',
    'notificaciones_usuarios': 'Notificaciones de usuarios', 'asistente_eventos': 'Eventos del asistente Eco', 'eco_saludos': 'Saludos de Eco',
    'historia_clinica': 'Historias clínicas', 'hc_consultas': 'Consultas', 'hc_signos_vitales': 'Signos vitales', 'hc_adendas': 'Adendas',
    'hc_alergias': 'Alergias', 'hc_antecedentes_personales': 'Antecedentes personales', 'hc_antecedentes_familiares': 'Antecedentes familiares',
    'hc_tratamientos': 'Tratamientos', 'hc_vacunas': 'Vacunas', 'evaluaciones_medicas': 'Evaluaciones médicas', 'notas_evolucion': 'Notas de evolución',
    'evaluacion_estudios_archivos': 'Archivos de evaluaciones', 'notas_evolucion_adjuntos': 'Adjuntos de notas',
    'plantillas_correo_empresa': 'Plantillas de correo a empresas', 'empresas_correos_log': 'Correos enviados a empresas',
    'medicamentos': 'Medicamentos', 'vademecum': 'Vademécum', 'indicacion_plantillas': 'Plantillas de indicación', 'indicaciones_medicas': 'Indicaciones médicas',
    'papelera_indicaciones': 'Indicaciones en la papelera', 'indicacion_medicamentos': 'Medicamentos de indicaciones', 'indicacion_envios': 'Envíos de indicaciones',
    'recetas_medicas': 'Recetas (registro antiguo)', 'papelera_recetas': 'Recetas en la papelera', 'recetas_medicamentos': 'Medicamentos de recetas',
    'recetas_log': 'Envíos de recetas', 'certificados_plantillas': 'Plantillas de certificados', 'certificados_medicos': 'Certificados médicos',
    'papelera_certificados': 'Certificados en la papelera', 'certificados_envios': 'Envíos de certificados', 'certificados_historial': 'Historial de certificados',
    'legal_document_templates': 'Plantillas médico-legales', 'legal_documents_signed': 'Documentos médico-legales', 'legal_documents_eventos': 'Eventos médico-legales',
    'pacs_plantillas_categorias': 'Categorías de plantillas', 'pacs_tipo_categoria': 'Tipos por categoría', 'pacs_plantillas_informe': 'Plantillas de informe',
    'papelera_pacs_plantillas': 'Plantillas en la papelera', 'pacs_estudios': 'Estudios PACS', 'papelera_pacs': 'Estudios en la papelera',
    'pacs_archivos': 'Archivos de estudios', 'papelera_pacs_archivos': 'Archivos en la papelera', 'pacs_informes': 'Informes',
    'pacs_informes_versiones': 'Versiones de informes', 'pacs_entregas': 'Entregas de resultados', 'pacs_ia_mensajes': 'Mensajes de la IA',
    'imagenes_categorias': 'Imágenes (antiguo): categorías', 'imagenes_tipos_estudio': 'Imágenes (antiguo): tipos', 'estudios_imagenes': 'Imágenes (antiguo): estudios',
}
