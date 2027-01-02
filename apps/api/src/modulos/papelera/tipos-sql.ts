/**
 * SQL de cada tipo del registro TIPOS_PAPELERA (packages/shared/src/papelera.ts). Cada tipo lee su propia tabla con
 * `deleted_at IS NOT NULL AND archivado_en IS NULL`: la papelera no copia nada. La protección sale del ESTADO de la fila
 * (pap-4: 5 años; Carlos, 1-ene-2027): borrador libre; emitido, firmado o atendido, 5 años; lo fiscal, nunca.
 * Alias fijos: `x` = la fila, `p` = su paciente (puede no tener).
 */
export interface TipoSql {
  desde: string;
  titulo: string; subtitulo: string; codigo: string;
  /** Otros datos por los que se busca y que la lista no enseña (SKU, código de barras, correo). */
  busca?: string;
  /** Datos extra del panel Ver: etiqueta → texto SQL sobre `x`. */
  datos?: Record<string, string>;
  /** Nombre escrito en la propia fila, para cuando no tiene ficha de paciente (la cita que se agendó solo con el nombre). */
  nombrePaciente?: string;
  /** Cuando se cumple, la fila es expediente: se conserva ANIOS_CONSERVACION desde `desde` (fecha SQL: la más reciente) o desde que se borró, lo último. */
  expediente?: { si: string; motivo: string; desde: string };
  /** Igual, para lo que no es expediente (imágenes). */
  plazo?: { si: string; desde: string; motivo: string };
  /** Cuando se cumple, no se borra nunca, aunque pasen los años: lo fiscal, lo contable y la bitácora. Gana a los dos de arriba. */
  nunca?: { si: string; motivo: string };
  /** Columna del motivo del borrado (todos la tienen desde la migración 190). */
  motivo?: string;
  /** Lo que vuelve con él al restaurar: etiqueta → count SQL sobre `x`. */
  arrastra?: Record<string, string>;
  /** Choques al restaurar: texto → condición SQL sobre `x` (p. ej. la misma cédula ya activa). */
  choques?: Record<string, string>;
}

const PAC = 'LEFT JOIN clinico.pacientes p ON p.id = x.paciente_id';
const PAC_HC = 'LEFT JOIN clinico.historias_clinicas h ON h.id = x.historia_clinica_id LEFT JOIN clinico.pacientes p ON p.id = h.paciente_id';
const FECHA = (c: string) => `to_char(${c} AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI')`;
const DIA = (c: string) => `to_char(${c}, 'DD/MM/YYYY')`;
/** Parte del expediente sin importar su estado, desde la fecha de la fila. */
const siempre = (desde: string) => ({ si: 'true', motivo: 'Es parte del expediente clínico: se conserva 5 años.', desde });
/** Choques comunes (pap-2): no vuelve nada que quedaría colgando de algo que sigue en la papelera. */
const SIN_PACIENTE = { 'Su paciente está en la papelera: restaura primero al paciente.': 'EXISTS (SELECT 1 FROM clinico.pacientes o WHERE o.id = x.paciente_id AND o.deleted_at IS NOT NULL)' };
const SIN_HISTORIA = { 'Su historia clínica está en la papelera: restáurala primero.': 'EXISTS (SELECT 1 FROM clinico.historias_clinicas o WHERE o.id = x.historia_clinica_id AND o.deleted_at IS NOT NULL)' };
const SIN_CONSULTA = { 'Su consulta está en la papelera: restáurala primero.': 'EXISTS (SELECT 1 FROM clinico.hc_consultas o WHERE o.id = x.consulta_id AND o.deleted_at IS NOT NULL)' };
const SIN_EVALUACION = { 'Su evaluación está en la papelera: restáurala primero.': 'EXISTS (SELECT 1 FROM clinico.evaluaciones o WHERE o.id = x.evaluacion_id AND o.deleted_at IS NOT NULL)' };
/** fin-13: una orden = un registro vivo; y lo que no se había terminado no vuelve si su factura se anuló mientras tanto. */
const orden = (tabla: string, abierto: string) => ({
  'Su orden ya tiene otro registro activo.': `x.orden_id IS NOT NULL AND EXISTS (SELECT 1 FROM ${tabla} o WHERE o.orden_id = x.orden_id AND o.id <> x.id AND o.deleted_at IS NULL)`,
  'Su factura se anuló: para atenderlo, factúralo de nuevo.': `${abierto} AND EXISTS (SELECT 1 FROM clinico.ordenes o WHERE o.id = x.orden_id AND o.estado = 'anulada')`,
});
/** Otra fila viva con el mismo dato (sin mirar mayúsculas ni espacios de los lados). */
const igual = (tabla: string, col: string) => `nullif(trim(x.${col}), '') IS NOT NULL AND EXISTS (SELECT 1 FROM ${tabla} o WHERE lower(trim(o.${col})) = lower(trim(x.${col})) AND o.id <> x.id AND o.deleted_at IS NULL)`;
/** El mismo documento (RNC o cédula) sin guiones ni espacios. */
const DOC = (c: string) => `regexp_replace(coalesce(${c}, ''), '[^0-9A-Za-z]', '', 'g')`;
const mismoDoc = (tabla: string, col: string) => `${DOC(`x.${col}`)} <> '' AND EXISTS (SELECT 1 FROM ${tabla} o WHERE ${DOC(`o.${col}`)} = ${DOC(`x.${col}`)} AND o.id <> x.id AND o.deleted_at IS NULL)`;
/** Cédula o pasaporte en cualquiera de las dos columnas, como al crear (pacientes/duplicados.ts). */
const mismaPersona = (col: string) => `length(${DOC(`x.${col}`)}) >= 5 AND EXISTS (SELECT 1 FROM clinico.pacientes o WHERE upper(${DOC(`x.${col}`)}) IN (upper(${DOC('o.cedula')}), upper(${DOC('o.pasaporte')}))
  AND o.id <> x.id AND o.deleted_at IS NULL)`;
const hc = (tabla: string, fecha: string, titulo: string, subtitulo = 'NULL', choques: Record<string, string> = {}): TipoSql => ({
  desde: `clinico.${tabla} x ${PAC_HC}`, titulo, subtitulo, codigo: 'h.numero_expediente', expediente: siempre(fecha), choques: { ...SIN_HISTORIA, ...choques },
});

const ESTUDIO = 'greatest(x.fecha_realizacion, x.fecha_solicitud, x.creado_en, (SELECT max(i.firmado_en) FROM pacs.informes i WHERE i.estudio_id = x.id))';

export const TIPOS_SQL: Record<string, TipoSql> = {
  cita: {
    desde: `agenda.citas x ${PAC}`,
    titulo: "coalesce(nullif(x.estudio, ''), 'Cita')", subtitulo: FECHA('x.fecha'), codigo: 'NULL', nombrePaciente: 'x.nombre',
    expediente: { si: "(x.estado = 'completada' OR x.venta_id IS NOT NULL OR x.pagado_at IS NOT NULL)", motivo: 'La cita se atendió: se conserva 5 años.', desde: 'greatest(x.fecha, x.fecha_registro, x.fecha_actualizacion)' },
    nunca: { si: '(x.venta_id IS NOT NULL OR x.pagado_at IS NOT NULL OR x.asiento_id IS NOT NULL OR EXISTS (SELECT 1 FROM agenda.cita_pagos g WHERE g.cita_id = x.id) OR EXISTS (SELECT 1 FROM finanzas.ars_reclamos r WHERE r.cita_id = x.id) OR EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = x.id))',
      motivo: 'La cita se cobró o se facturó: lo fiscal no se borra.' },
    arrastra: { 'Estudios de la cita': 'SELECT count(*) FROM agenda.cita_estudios ce WHERE ce.cita_id = x.id AND ce.deleted_at IS NULL' },
    choques: { ...SIN_PACIENTE, 'Su factura ya tiene otra cita activa.': 'x.venta_id IS NOT NULL AND EXISTS (SELECT 1 FROM agenda.citas o WHERE o.venta_id = x.venta_id AND o.id <> x.id AND o.deleted_at IS NULL)' },
  },
  estudio_pacs: {
    desde: `pacs.estudios x ${PAC}`,
    titulo: "coalesce(nullif(x.tipo_estudio, ''), nullif(x.modalidad, ''), 'Estudio')", subtitulo: FECHA('coalesce(x.fecha_realizacion, x.fecha_solicitud)'), codigo: 'x.numero_estudio',
    expediente: { si: "(EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = x.id AND (i.firmado_en IS NOT NULL OR i.estado_informe IN ('final', 'corregido'))) OR EXISTS (SELECT 1 FROM pacs.informes_versiones v WHERE v.estudio_id = x.id AND v.firmado_en IS NOT NULL))", motivo: 'Tiene un informe firmado: se conserva 5 años.', desde: ESTUDIO },
    // También las quitadas del visor (total_imagenes no las cuenta): al borrar el estudio se irían con él
    plazo: { si: '(EXISTS (SELECT 1 FROM pacs.archivos a WHERE a.estudio_id = x.id) OR EXISTS (SELECT 1 FROM pacs.medidas_equipo m WHERE m.estudio_id = x.id))', desde: ESTUDIO, motivo: 'Tiene imágenes: se conservan 5 años desde el estudio.' },
    arrastra: {
      Imágenes: 'SELECT count(*) FROM pacs.archivos a WHERE a.estudio_id = x.id AND a.deleted_at IS NULL',
      Informes: 'SELECT count(*) FROM pacs.informes i WHERE i.estudio_id = x.id AND i.deleted_at IS NULL',
    },
    choques: { ...SIN_PACIENTE, ...orden('pacs.estudios', "x.estado NOT IN ('cancelado', 'informado', 'entregado')") },
  },
  evaluacion: {
    desde: `clinico.evaluaciones x ${PAC}`, titulo: "'Evaluación médica'", subtitulo: FECHA('x.creado_en'), codigo: 'x.codigo',
    // Reabierta vuelve a «borrador» sin su firma: lo que se firmó alguna vez sigue siendo expediente
    expediente: { si: "(x.estado IN ('finalizado', 'anulado') OR x.firmado_en IS NOT NULL OR EXISTS (SELECT 1 FROM clinico.evaluacion_historial e WHERE e.evaluacion_id = x.id AND e.tipo = 'reapertura'))", motivo: 'La evaluación se firmó: se conserva 5 años.', desde: 'greatest(x.creado_en, x.actualizado_en, x.firmado_en)' },
    nunca: { si: "x.estado = 'anulado'", motivo: 'Es una evaluación anulada: se puede restaurar, pero no se borra para siempre.' },
    arrastra: { Adjuntos: 'SELECT count(*) FROM clinico.evaluacion_archivos a WHERE a.evaluacion_id = x.id AND a.deleted_at IS NULL' },
    choques: { ...SIN_PACIENTE, ...orden('clinico.evaluaciones', "x.estado NOT IN ('finalizado', 'anulado')"),
      'Su cita ya tiene otra evaluación activa.': 'x.cita_id IS NOT NULL AND x.orden_id IS NULL AND EXISTS (SELECT 1 FROM clinico.evaluaciones o WHERE o.cita_id = x.cita_id AND o.orden_id IS NULL AND o.id <> x.id AND o.deleted_at IS NULL)' },
  },
  consulta: {
    desde: `clinico.hc_consultas x ${PAC_HC}`,
    titulo: "coalesce(nullif(x.diagnostico_nombre, ''), nullif(x.motivo_consulta, ''), 'Consulta')", subtitulo: FECHA('x.fecha_consulta'), codigo: 'h.numero_expediente',
    // Reabrir una consulta siempre deja una adenda
    expediente: { si: "(x.estado = 'cerrada' OR x.cerrada_en IS NOT NULL OR EXISTS (SELECT 1 FROM clinico.hc_adendas a WHERE a.consulta_id = x.id))", motivo: 'La consulta se cerró: se conserva 5 años.', desde: 'greatest(x.fecha_consulta, x.creado_en, x.actualizado_en, x.cerrada_en)' },
    choques: { ...SIN_HISTORIA, ...SIN_EVALUACION, ...orden('clinico.hc_consultas', "x.estado = 'borrador'"),
      'Su evaluación ya tiene otra consulta activa.': 'x.evaluacion_id IS NOT NULL AND EXISTS (SELECT 1 FROM clinico.hc_consultas o WHERE o.evaluacion_id = x.evaluacion_id AND o.id <> x.id AND o.deleted_at IS NULL)' },
  },
  historia: {
    desde: `clinico.historias_clinicas x ${PAC}`, titulo: "'Historia clínica'", subtitulo: FECHA('x.creado_en'), codigo: 'x.numero_expediente', expediente: siempre('greatest(x.creado_en, x.actualizado_en)'),
    choques: { ...SIN_PACIENTE, 'El paciente ya tiene otra historia clínica activa.': 'EXISTS (SELECT 1 FROM clinico.historias_clinicas o WHERE o.paciente_id = x.paciente_id AND o.id <> x.id AND o.deleted_at IS NULL)' },
  },
  alergia: hc('hc_alergias', 'x.creado_en', "coalesce(nullif(x.agente, ''), 'Alergia')", "nullif(x.reaccion, '')", {
    'Esa alergia ya está anotada en el expediente.': 'EXISTS (SELECT 1 FROM clinico.hc_alergias o WHERE o.historia_clinica_id = x.historia_clinica_id AND lower(trim(o.agente)) = lower(trim(x.agente)) AND o.id <> x.id AND o.deleted_at IS NULL)',
  }),
  vacuna: hc('hc_vacunas', 'x.creado_en', "coalesce(nullif(x.nombre_vacuna, ''), 'Vacuna')", "nullif(x.dosis, '')"),
  antecedente_personal: hc('hc_antecedentes_personales', 'x.actualizado_en', "'Antecedentes personales'", 'NULL', {
    'El expediente ya tiene sus antecedentes personales.': 'EXISTS (SELECT 1 FROM clinico.hc_antecedentes_personales o WHERE o.historia_clinica_id = x.historia_clinica_id AND o.id <> x.id AND o.deleted_at IS NULL)',
  }),
  antecedente_familiar: hc('hc_antecedentes_familiares', 'x.actualizado_en', "'Antecedentes familiares'", 'NULL', {
    'El expediente ya tiene sus antecedentes familiares.': 'EXISTS (SELECT 1 FROM clinico.hc_antecedentes_familiares o WHERE o.historia_clinica_id = x.historia_clinica_id AND o.id <> x.id AND o.deleted_at IS NULL)',
  }),
  adenda: {
    desde: 'clinico.hc_adendas x LEFT JOIN clinico.hc_consultas c ON c.id = x.consulta_id LEFT JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id LEFT JOIN clinico.pacientes p ON p.id = h.paciente_id',
    titulo: "coalesce(nullif(left(x.texto, 80), ''), 'Adenda')", subtitulo: FECHA('x.creado_en'), codigo: 'h.numero_expediente', expediente: siempre('x.creado_en'),
    choques: { ...SIN_CONSULTA, 'Su historia clínica está en la papelera: restáurala primero.': 'EXISTS (SELECT 1 FROM clinico.hc_consultas k JOIN clinico.historias_clinicas o ON o.id = k.historia_clinica_id WHERE k.id = x.consulta_id AND o.deleted_at IS NOT NULL)' },
  },
  indicacion: {
    desde: `documentos.indicaciones x ${PAC}`,
    titulo: "CASE x.tipo WHEN 'imagen' THEN 'Orden de imágenes' WHEN 'laboratorio' THEN 'Orden de laboratorio' WHEN 'interconsulta' THEN 'Referimiento' ELSE 'Receta' END",
    subtitulo: DIA('x.fecha_emision'), codigo: 'x.numero_indicacion',
    expediente: { si: "(x.numero_indicacion IS NOT NULL OR coalesce(x.estado, 'activa') <> 'borrador')", motivo: 'Ya se emitió: se conserva 5 años.', desde: 'greatest(x.fecha_emision::timestamptz, x.creado_en, x.actualizado_en)' },
    arrastra: { Medicamentos: 'SELECT count(*) FROM documentos.indicacion_medicamentos m WHERE m.indicacion_id = x.id AND m.deleted_at IS NULL' },
    choques: { ...SIN_PACIENTE, ...SIN_CONSULTA },
  },
  medico_legal: {
    desde: `documentos.medico_legales x ${PAC}`, titulo: "coalesce(nullif(x.procedimiento, ''), 'Documento médico-legal')", subtitulo: FECHA('x.creado_en'), codigo: 'NULL',
    expediente: { si: "(x.estado = 'firmado' OR x.fecha_firma IS NOT NULL)", motivo: 'El documento está firmado: se conserva 5 años.', desde: 'greatest(x.fecha_firma::timestamptz, x.creado_en)' },
    choques: SIN_PACIENTE,
  },
  empresa: {
    desde: 'ocupacional.empresas x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.nombre_comercial, '')", codigo: "nullif(x.rnc, '')",
    nunca: {
      si: "EXISTS (SELECT 1 FROM ventas.documentos d JOIN finanzas.contactos c ON c.id = d.contacto_id WHERE c.empresa_id = x.id AND d.estado <> 'borrador')",
      motivo: 'Tiene facturas: es parte de la contabilidad y no se borra.',
    },
    arrastra: { Empleados: 'SELECT count(*) FROM clinico.pacientes e WHERE e.empresa_id = x.id AND e.deleted_at IS NULL' },
    choques: { 'Ya hay una empresa activa con el mismo RNC.': mismoDoc('ocupacional.empresas', 'rnc') },
  },
  certificado: {
    desde: `documentos.certificados x ${PAC}`, titulo: "coalesce(nullif(x.tipo_certificado, ''), 'Certificado')", subtitulo: FECHA('coalesce(x.fecha_emision, x.creado_en)'), codigo: 'x.numero_certificado',
    expediente: { si: "(x.fecha_emision IS NOT NULL OR coalesce(x.estado, 'activo') <> 'borrador')", motivo: 'El certificado se emitió: se conserva 5 años.', desde: 'greatest(x.fecha_emision::timestamptz, x.creado_en, x.actualizado_en)' },
    choques: { ...SIN_PACIENTE, ...SIN_CONSULTA, ...orden('documentos.certificados', "x.estado = 'borrador'"),
      'Se borró antes de Ecognia: se conserva solo para consulta.': "x.legacy_tabla = 'papelera_certificados'" },
  },
  paciente: {
    desde: 'clinico.pacientes x LEFT JOIN clinico.pacientes p ON false',
    titulo: "trim(coalesce(x.nombre, '') || ' ' || coalesce(x.apellido, ''))", subtitulo: "coalesce(nullif(x.cedula, ''), nullif(x.pasaporte, ''))", codigo: 'x.codigo',
    expediente: {
      si: `(EXISTS (SELECT 1 FROM clinico.historias_clinicas r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM clinico.evaluaciones r WHERE r.paciente_id = x.id)
        OR EXISTS (SELECT 1 FROM clinico.notas_evolucion r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM documentos.certificados r WHERE r.paciente_id = x.id)
        OR EXISTS (SELECT 1 FROM documentos.indicaciones r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM documentos.medico_legales r WHERE r.paciente_id = x.id)
        OR EXISTS (SELECT 1 FROM pacs.estudios r WHERE r.paciente_id = x.id))`,
      motivo: 'Tiene expediente: se conserva 5 años.', desde: 'greatest(x.creado_en, x.actualizado_en, (SELECT max(r.actualizado_en) FROM clinico.historias_clinicas r WHERE r.paciente_id = x.id))',
    },
    nunca: { si: "(EXISTS (SELECT 1 FROM ventas.documentos r WHERE (r.paciente_id = x.id OR r.paciente_atendido_id = x.id) AND r.estado <> 'borrador') OR EXISTS (SELECT 1 FROM finanzas.ars_reclamos r WHERE r.paciente_id = x.id))",
      motivo: 'Tiene facturas o reclamos a la ARS: lo fiscal no se borra.' },
    arrastra: { 'Historias clínicas': 'SELECT count(*) FROM clinico.historias_clinicas r WHERE r.paciente_id = x.id AND r.deleted_at = x.deleted_at', Seguros: 'SELECT count(*) FROM clinico.paciente_seguros r WHERE r.paciente_id = x.id AND r.deleted_at IS NULL' },
    choques: {
      'Ya hay un paciente activo con la misma cédula.': mismaPersona('cedula'),
      'Ya hay un paciente activo con el mismo pasaporte.': mismaPersona('pasaporte'),
    },
  },
  nota: {
    desde: `clinico.notas_evolucion x ${PAC}`, titulo: "'Nota de evolución'", subtitulo: DIA('x.fecha_nota'), codigo: 'x.codigo',
    expediente: { si: "(x.estado IN ('finalizado', 'anulado') OR x.firmado_en IS NOT NULL OR (x.de_control AND EXISTS (SELECT 1 FROM clinico.hc_adendas a WHERE a.consulta_id = x.consulta_id)))", motivo: 'La nota está finalizada: se conserva 5 años.', desde: 'greatest(x.fecha_nota::timestamptz, x.creado_en, x.actualizado_en, x.firmado_en)' },
    choques: { ...SIN_PACIENTE, ...SIN_CONSULTA, ...SIN_EVALUACION,
      'Es la nota de una consulta de control: se corrige desde su consulta.': 'x.de_control' },
  },
  item: {
    desde: 'finanzas.items x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.tipo_item, '')", codigo: 'x.codigo',
    busca: "concat_ws(' ', x.sku, x.codigo_barra, x.referencia)",
    nunca: {
      si: 'EXISTS (SELECT 1 FROM ventas.lineas l WHERE l.item_id = x.id)',
      motivo: 'Se usó en facturas: es parte de la contabilidad y no se borra.',
    },
    choques: { 'Ya hay un ítem activo con el mismo código.': igual('finanzas.items', 'codigo'), 'Ya hay un ítem activo con el mismo nombre.': igual('finanzas.items', 'nombre') },
  },
  articulo: {
    desde: 'inventario.articulos x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.presentacion, '')", codigo: 'x.codigo',
    nunca: {
      si: 'EXISTS (SELECT 1 FROM inventario.movimientos m WHERE m.articulo_id = x.id)',
      motivo: 'Tiene movimientos: es parte de la contabilidad y no se borra.',
    },
    choques: { 'Ya hay un artículo activo con el mismo código.': igual('inventario.articulos', 'codigo'), 'Ya hay un artículo activo con el mismo código de barras.': igual('inventario.articulos', 'codigo_barras'),
      'Su proveedor está en la papelera: restáuralo primero.': 'EXISTS (SELECT 1 FROM finanzas.contactos o WHERE o.id = x.proveedor_id AND o.deleted_at IS NOT NULL)' },
  },
  ars: {
    desde: 'finanzas.ars x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: 'NULL', codigo: "nullif(x.rnc, '')",
    nunca: {
      si: '(EXISTS (SELECT 1 FROM finanzas.ars_reclamos r WHERE r.ars_id = x.id) OR EXISTS (SELECT 1 FROM finanzas.ars_lotes l WHERE l.ars_id = x.id))',
      motivo: 'Tiene reclamos o lotes: es parte de la contabilidad y no se borra.',
    },
    arrastra: { Tarifas: 'SELECT count(*) FROM finanzas.ars_tarifas t WHERE t.ars_id = x.id AND t.deleted_at IS NULL' },
    choques: { 'Ya hay una ARS activa con el mismo nombre.': igual('finanzas.ars', 'nombre') },
  },
  usuario: {
    desde: 'seguridad.usuarios x LEFT JOIN clinico.pacientes p ON false', titulo: "coalesce(nullif(x.nombre, ''), x.usuario)", subtitulo: 'x.rol', codigo: 'x.usuario', busca: 'x.email',
    datos: { Correo: 'x.email', Teléfono: 'x.telefono', 'Último acceso': FECHA('x.ultimo_acceso') },
    nunca: { si: 'EXISTS (SELECT 1 FROM sistema.auditoria a WHERE a.usuario_id = x.id)', motivo: 'Sus acciones firman la bitácora: la cuenta no se borra.' },
    choques: { 'Ya hay un usuario activo con el mismo nombre de usuario.': igual('seguridad.usuarios', 'usuario'), 'Ya hay un usuario activo con el mismo correo.': igual('seguridad.usuarios', 'email') },
  },
  contacto: {
    desde: 'finanzas.contactos x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.nombre_comercial, '')", codigo: "nullif(x.rnc, '')",
    nunca: {
      si: "(EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.contacto_id = x.id AND d.estado <> 'borrador') OR EXISTS (SELECT 1 FROM compras.ordenes o WHERE o.proveedor_id = x.id))",
      motivo: 'Tiene facturas u órdenes de compra: es parte de la contabilidad y no se borra.',
    },
    choques: {
      'Ya hay un contacto activo con el mismo nombre.': 'EXISTS (SELECT 1 FROM finanzas.contactos o WHERE lower(sistema.sin_tildes(btrim(o.nombre))) = lower(sistema.sin_tildes(btrim(x.nombre))) AND o.id <> x.id AND o.deleted_at IS NULL)',
      'Ya hay un contacto activo con el mismo RNC o cédula.': mismoDoc('finanzas.contactos', 'rnc'),
      'Su paciente o su empresa ya tiene otro contacto activo.': 'EXISTS (SELECT 1 FROM finanzas.contactos o WHERE (o.paciente_id = x.paciente_id OR o.empresa_id = x.empresa_id) AND o.id <> x.id AND o.deleted_at IS NULL)',
    },
  },
};
