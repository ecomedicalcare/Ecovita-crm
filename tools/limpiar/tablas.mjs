// lim-2 (Carlos, 9-dic-2026): qué tabla se QUEDA y cuál se BORRA en el arranque limpio de Ecognia (docs/modulos/limpio.md §4).
// Se queda: la ficha de los pacientes y su seguro (D1) y lo hecho en Ecognia (usuarios, permisos, Mi empresa, sucursales,
// configuración y catálogos). Se borra todo lo demás. Cada tabla de la base tiene que estar aquí: si aparece una nueva sin
// clasificar, el vaciado se detiene. `dudosa: true` = default propuesto que Carlos confirma antes del 30-dic (§4b).

/** Se quedan (catálogos, configuración y la ficha de los pacientes). */
export const QUEDA = {
  agenda: ['recursos'],
  clinico: ['pacientes', 'paciente_seguros', 'especialidades', 'medicos', 'medico_horarios', 'medico_ausencias', 'medico_autorizados', 'vacunas_catalogo', 'medico_ars'],
  contabilidad: ['bancos', 'caja_chica', 'centros_costo', 'conceptos', 'cuentas', 'diarios', 'gasto_reglas', 'tipos_pago'],
  documentos: ['certificado_idiomas', 'certificado_plantillas', 'indicacion_plantillas', 'medicamentos', 'medico_legal_plantillas', 'vademecum', 'paletas', 'plantillas'],
  finanzas: ['ars', 'ars_tarifas', 'contactos', 'ecf_certificacion', 'ecf_secretos', 'impuestos', 'item_categorias', 'item_subcategorias', 'item_unidades',
    'items', 'ncf_secuencias', 'ncf_tipos', 'padron_rnc', 'sucursales', 'tasas_cambio', 'tipos_vendedor', 'vendedores'],
  inventario: ['almacenes', 'articulos', 'insumos_estudio', 'secuencias'],
  nomina: ['cargo_niveles', 'cargos', 'categoria_empresa', 'centros_costo', 'departamentos', 'dependientes', 'documentos', 'empleados', 'formacion',
    'isr_escala', 'parametros', 'salarios', 'conceptos', 'dispositivos_ponche', 'empleado_turnos', 'honorario_acuerdos', 'honorario_reglas', 'ponche_config', 'relojes_ponche', 'tabletas_ponche', 'turnos'],
  ocupacional: ['plantillas_correo', 'tipos_examen'],
  pacs: ['plantillas_categorias', 'plantillas_informe', 'tipo_categoria', 'equipos', 'frases', 'ia_memoria', 'plantillas_versiones', 'puentes'],
  seguridad: ['aceptaciones_legales', 'cambios_password', 'dispositivos_confianza', 'llaves_acceso', 'rol_permisos', 'sesion_dos_pasos', 'sesion_nombres', 'sesiones',
    'panel_perfil', 'usuario_panel', 'usuario_permisos', 'usuario_preferencias', 'usuarios'],
  sistema: ['avisos_perfiles', 'avisos_push', 'avisos_suscripciones', 'configuracion', 'dias_festivos', 'eco_avisos', 'eco_frases', 'eco_guias', 'eco_ia_uso', 'eco_mensajes', 'eco_oido_uso', 'eco_recorridos', 'eco_recuerdos', 'eco_voz_uso', 'feriados', 'horarios_atencion', 'migraciones', 'papelera_plazos', 'recepcion_respuestas', 'respaldo_archivos', 'respaldo_claves', 'respaldo_nube', 'respaldos'],
  ventas: ['numeracion', 'pos_bloques', 'pos_equipos'],
};

/** Se borran (lo clínico, lo operativo, lo contable con movimientos y las bitácoras). */
export const BORRA = {
  agenda: ['cita_estudios', 'cita_pagos', 'cita_recordatorios', 'cita_series', 'citas', 'historial_citas', 'lista_espera', 'recordatorios_enviados',
    'sala_llamados', 'sala_turnos', 'tareas', 'turnos_pantalla', 'cita_consentimientos'],
  clinico: ['evaluacion_archivos', 'evaluacion_historial', 'evaluaciones', 'hc_adendas', 'hc_alergias', 'hc_antecedentes_familiares',
    'hc_antecedentes_personales', 'hc_consultas', 'hc_signos_vitales', 'hc_tratamientos', 'hc_vacunas', 'historias_clinicas', 'notas_evolucion',
    'notas_evolucion_adendas', 'notas_evolucion_adjuntos', 'ordenes'],
  compras: ['facturas', 'orden_lineas', 'ordenes', 'pagos'],
  contabilidad: ['activos_fijos', 'alertas', 'asientos', 'asientos_detalle', 'banco_movimientos', 'caja_chica_movimientos', 'conciliaciones',
    'extracto_lineas', 'gastos', 'periodos_contables', 'periodos_fiscales', 'periodos_historial'],
  documentos: ['certificado_envios', 'certificado_historial', 'certificados', 'indicacion_envios', 'indicacion_medicamentos', 'indicacion_versiones', 'indicaciones',
    'medico_legal_eventos', 'medico_legales', 'receta_envios', 'receta_medicamentos', 'recetas', 'visitas'],
  finanzas: ['ars_lotes', 'ars_reclamos', 'caja_sesiones', 'ecf_envios', 'ecf_verificaciones', 'factura_items', 'factura_pagos', 'facturacion_pendiente',
    'facturas', 'ncf_anulados', 'padron_importaciones'],
  inventario: ['consumos_cita', 'documentos', 'lotes', 'movimientos'],
  nomina: ['importaciones', 'ajustes_marca', 'ajustes_regalia', 'asistencia_cierres', 'ausencias', 'declaraciones', 'honorario_enlaces', 'honorario_liq_lineas', 'honorario_liq_partes', 'honorario_liquidaciones', 'liquidaciones', 'marcas', 'marcas_sin_dueno', 'novedades', 'periodos', 'prestamo_cuotas', 'prestamo_movimientos', 'prestamos', 'recibo_lineas', 'recibos', 'reloj_codigos', 'volante_enlaces'],
  ocupacional: ['correos_enviados', 'empleados', 'empresas', 'importaciones', 'jornada_empleados', 'jornadas', 'reportes_salud', 'rs_seguimiento', 'tarifario'],
  pacs: ['visor_sesiones', 'nube_instancias', 'antiguo_categorias', 'antiguo_estudios', 'antiguo_tipos_estudio', 'archivos', 'entregas', 'estudios', 'ia_mensajes', 'ia_conversaciones', 'informes', 'informes_versiones', 'adendas', 'criticos', 'ia_mediciones', 'mapas', 'medidas_equipo', 'puente_codigos', 'puente_eventos', 'sin_asignar'],
  seguridad: ['idempotencia', 'intentos_acceso', 'limites', 'tokens', 'tokens_gastados', 'validaciones'],
  sistema: ['archivos_copiados', 'avisos_cola', 'avisos_envios', 'auditoria', 'auditoria_sellos', 'conversacion_mensajes', 'conversacion_notas', 'conversaciones', 'eco_eventos', 'eco_preguntas', 'eco_saludos', 'migracion_corridas', 'notificaciones_log', 'notificaciones_usuarios',
    'proveedores_agotados', 'proveedores_uso', 'recepcion_uso'],
  ventas: ['caja_sesiones', 'cobros', 'documentos', 'envios', 'lineas', 'pos_rechazos'],
};

/**
 * Columnas de tablas que se quedan y apuntan a lo que se borra, o que guardan un saldo calculado de los movimientos: se
 * vacían o se reinician en la misma transacción, ANTES de borrar. Si el script encuentra una llave foránea de una tabla que
 * se queda hacia una que se borra y no está aquí, se detiene.
 */
export const REINICIAR = [
  ['clinico.pacientes', 'empresa_id = NULL, foto = NULL', 'D1b y D1c: sin empresa ni foto del sistema anterior'],
  ['nomina.empleados', 'importacion_id = NULL', 'la bitácora de importación del archivo se borra; el empleado se queda'],
  ['contabilidad.caja_chica', 'saldo_actual = monto_fondo', 'sin movimientos, la caja chica vuelve a su fondo'],
  ['contabilidad.bancos', 'saldo_actual = 0', 'sin movimientos; el saldo real entra con el asiento de apertura del 1-ene'],
  ['inventario.articulos', 'stock_inicial = 0, entradas_total = 0, salidas_total = 0, stock_actual = 0, valor_total = 0, ult_entrada = NULL, ult_salida = NULL',
    'sin movimientos, la existencia se carga con el conteo inicial del 1-ene'],
];

/** Subcarpetas de la carpeta privada de archivos que se borran (las de usuarios, médicos, clínica e ítems se quedan). */
export const CARPETAS_BORRA = ['pacientes', 'agenda', 'pacs', 'clinico', 'evaluaciones', 'documentos', 'finanzas', 'ventas', 'compras', 'contabilidad',
  'gastos', 'inventario', 'ocupacional', 'empresas', 'nomina-importaciones'];

/** Defaults que Carlos confirma antes del 30-dic (docs/modulos/limpio.md §4b). */
export const DUDOSAS = {
  'clinico.medicos': 'Se quedan los médicos (con su firma y sello); si vinieron del sistema anterior, igual siguen.',
  'finanzas.contactos': 'Se quedan clientes y proveedores (directorio), sin sus facturas.',
  'nomina.empleados': 'Se queda el personal de la clínica (nómina) con sus datos; no es historia clínica.',
  'ocupacional.empresas': 'Se borran las empresas de salud ocupacional y su tarifario (D1b).',
  'inventario.articulos': 'Se quedan los artículos con existencia en 0: el 1-ene se carga el conteo inicial.',
  'contabilidad.cuentas': 'Se queda el catálogo de cuentas; los saldos se abren con un asiento de apertura el 1-ene.',
  'finanzas.ncf_secuencias': 'Las secuencias NCF NO se reinician: un NCF nunca se repite ante la DGII.',
  'sistema.auditoria': 'Se borra la bitácora anterior; el vaciado queda como primer registro.',
  // 23-dic-2026: tablas creadas después de la prueba del 10-dic (Nómina, Honorarios, Ponche, PACS y documentos)
  'nomina.periodos': 'Se borran las nóminas, recibos, liquidaciones, préstamos, marcas de ponche y honorarios calculados; quedan empleados, turnos, conceptos, relojes y acuerdos.',
  'pacs.equipos': 'Se quedan los equipos, el puente y sus ajustes; se borra lo que llegó de ellos (bandeja, eventos, medidas).',
  'pacs.ia_memoria': 'Se queda «Lo que recuerdo» del asistente (estilo, unidades, frases), que no guarda pacientes.',
  'sistema.eco_frases': 'Se queda lo que se le enseñó a Eco (frases, sin datos de pacientes); se borran las preguntas anotadas.',
  'sistema.eco_guias': 'Se quedan las guías de trabajo que la clínica le escribió a Eco (sin nombres de personas).',
  'sistema.eco_recuerdos': 'Se queda lo que cada usuario le pidió a Eco recordar de su forma de trabajar (sin nombres de personas).',
  'sistema.recepcion_respuestas': 'Se queda lo que se le enseñó a la recepcionista en línea; se borran las preguntas de los pacientes.',
  'sistema.eco_ia_uso': 'Se queda lo gastado en la IA de pago por módulo (sin el texto ni pacientes), para que el tope del mes siga contando.',
  'sistema.eco_oido_uso': 'Se queda cuánto se le habló a Eco por el micrófono (los minutos, sin el audio ni lo dicho), para que el tope del mes siga contando.',
  'sistema.eco_voz_uso': 'Se queda lo gastado en la voz de ElevenLabs (cuántas letras, sin el texto ni pacientes), para que el tope del mes siga contando.',
  'documentos.plantillas': 'Se quedan los diseños de hoja y las paletas; se borran las visitas del portal y los registros de validación del QR.',
};
