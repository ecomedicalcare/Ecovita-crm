/**
 * SQL de cada tipo del registro TIPOS_PAPELERA (packages/shared/src/papelera.ts). Cada tipo lee su propia tabla con
 * `deleted_at IS NOT NULL AND archivado_en IS NULL`: la papelera no copia nada. La protección sale del ESTADO de la fila
 * (plazos legales §6, borrador que revisa un abogado): borrador libre; emitido, firmado, atendido o facturado protegido.
 * Alias fijos: `x` = la fila, `p` = su paciente (puede no tener).
 */
export interface TipoSql {
  desde: string;
  titulo: string; subtitulo: string; codigo: string;
  /** Cuando se cumple, la fila es expediente: nunca se destruye (P2). */
  expediente?: { si: string; motivo: string };
  /** Cuando se cumple, se destruye solo 10 años después de `desde` (fecha SQL). */
  plazo?: { si: string; desde: string; motivo: string };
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
const SIEMPRE = { si: 'true', motivo: 'Es parte del expediente clínico: no se destruye.' };
const hc = (tabla: string, titulo: string, subtitulo = 'NULL'): TipoSql => ({
  desde: `clinico.${tabla} x ${PAC_HC}`, titulo, subtitulo, codigo: 'h.numero_expediente', expediente: SIEMPRE,
});

export const TIPOS_SQL: Record<string, TipoSql> = {
  cita: {
    desde: `agenda.citas x ${PAC}`,
    titulo: "coalesce(nullif(x.estudio, ''), 'Cita')", subtitulo: FECHA('x.fecha'), codigo: 'NULL',
    expediente: { si: "(x.estado = 'completada' OR x.venta_id IS NOT NULL OR x.pagado_at IS NOT NULL)", motivo: 'La cita se atendió o se facturó.' },
    arrastra: { 'Estudios de la cita': 'SELECT count(*) FROM agenda.cita_estudios ce WHERE ce.cita_id = x.id' },
  },
  estudio_pacs: {
    desde: `pacs.estudios x ${PAC}`,
    titulo: "coalesce(nullif(x.tipo_estudio, ''), nullif(x.modalidad, ''), 'Estudio')", subtitulo: FECHA('coalesce(x.fecha_realizacion, x.fecha_solicitud)'), codigo: 'x.numero_estudio',
    expediente: { si: "EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = x.id AND (i.firmado_en IS NOT NULL OR i.estado_informe IN ('final', 'corregido')))", motivo: 'Tiene un informe firmado.' },
    plazo: { si: 'coalesce(x.total_imagenes, 0) > 0', desde: 'coalesce(x.fecha_realizacion, x.fecha_solicitud, x.creado_en)', motivo: 'Tiene imágenes: se guardan 10 años desde el estudio.' },
    arrastra: {
      Imágenes: 'SELECT count(*) FROM pacs.archivos a WHERE a.estudio_id = x.id',
      Informes: 'SELECT count(*) FROM pacs.informes i WHERE i.estudio_id = x.id',
    },
  },
  evaluacion: {
    desde: `clinico.evaluaciones x ${PAC}`, titulo: "'Evaluación médica'", subtitulo: FECHA('x.creado_en'), codigo: 'x.codigo',
    expediente: { si: "x.estado = 'finalizado'", motivo: 'La evaluación está finalizada.' },
    arrastra: { Adjuntos: 'SELECT count(*) FROM clinico.evaluacion_archivos a WHERE a.evaluacion_id = x.id' },
  },
  consulta: {
    desde: `clinico.hc_consultas x ${PAC_HC}`,
    titulo: "coalesce(nullif(x.diagnostico_nombre, ''), nullif(x.motivo_consulta, ''), 'Consulta')", subtitulo: FECHA('x.fecha_consulta'), codigo: 'h.numero_expediente',
    expediente: { si: "x.estado = 'cerrada'", motivo: 'La consulta está cerrada.' },
  },
  historia: {
    desde: `clinico.historias_clinicas x ${PAC}`, titulo: "'Historia clínica'", subtitulo: FECHA('x.creado_en'), codigo: 'x.numero_expediente', expediente: SIEMPRE,
    choques: { 'El paciente ya tiene otra historia clínica activa.': 'EXISTS (SELECT 1 FROM clinico.historias_clinicas o WHERE o.paciente_id = x.paciente_id AND o.id <> x.id AND o.deleted_at IS NULL)' },
  },
  alergia: hc('hc_alergias', "coalesce(nullif(x.agente, ''), 'Alergia')", "nullif(x.reaccion, '')"),
  vacuna: hc('hc_vacunas', "coalesce(nullif(x.nombre_vacuna, ''), 'Vacuna')", "nullif(x.dosis, '')"),
  antecedente_personal: hc('hc_antecedentes_personales', "'Antecedentes personales'"),
  antecedente_familiar: hc('hc_antecedentes_familiares', "'Antecedentes familiares'"),
  adenda: {
    desde: 'clinico.hc_adendas x LEFT JOIN clinico.hc_consultas c ON c.id = x.consulta_id LEFT JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id LEFT JOIN clinico.pacientes p ON p.id = h.paciente_id',
    titulo: "coalesce(nullif(left(x.texto, 80), ''), 'Adenda')", subtitulo: FECHA('x.creado_en'), codigo: 'h.numero_expediente', expediente: SIEMPRE,
  },
  indicacion: {
    desde: `documentos.indicaciones x ${PAC}`,
    titulo: "CASE x.tipo WHEN 'imagen' THEN 'Orden de imágenes' WHEN 'laboratorio' THEN 'Orden de laboratorio' WHEN 'interconsulta' THEN 'Referimiento' ELSE 'Receta' END",
    subtitulo: DIA('x.fecha_emision'), codigo: 'x.numero_indicacion',
    expediente: { si: "(x.numero_indicacion IS NOT NULL OR coalesce(x.estado, 'activa') <> 'borrador')", motivo: 'Ya se emitió.' },
    arrastra: { Medicamentos: 'SELECT count(*) FROM documentos.indicacion_medicamentos m WHERE m.indicacion_id = x.id' },
  },
  medico_legal: {
    desde: `documentos.medico_legales x ${PAC}`, titulo: "coalesce(nullif(x.procedimiento, ''), 'Documento médico-legal')", subtitulo: FECHA('x.creado_en'), codigo: 'NULL',
    expediente: { si: "(x.estado = 'firmado' OR x.fecha_firma IS NOT NULL)", motivo: 'El documento está firmado.' },
  },
  empresa: {
    desde: 'ocupacional.empresas x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.nombre_comercial, '')", codigo: "nullif(x.rnc, '')",
    plazo: {
      si: "EXISTS (SELECT 1 FROM ventas.documentos d JOIN finanzas.contactos c ON c.id = d.contacto_id WHERE c.empresa_id = x.id AND d.estado <> 'borrador')",
      desde: "(SELECT max(d.fecha) FROM ventas.documentos d JOIN finanzas.contactos c ON c.id = d.contacto_id WHERE c.empresa_id = x.id AND d.estado <> 'borrador')",
      motivo: 'Tiene facturas: se guardan 10 años desde la última.',
    },
    arrastra: { Empleados: 'SELECT count(*) FROM clinico.pacientes e WHERE e.empresa_id = x.id AND e.deleted_at IS NULL' },
  },
  certificado: {
    desde: `documentos.certificados x ${PAC}`, titulo: "coalesce(nullif(x.tipo_certificado, ''), 'Certificado')", subtitulo: FECHA('coalesce(x.fecha_emision, x.creado_en)'), codigo: 'x.numero_certificado',
    expediente: { si: "(x.fecha_emision IS NOT NULL OR coalesce(x.estado, 'activo') <> 'borrador')", motivo: 'El certificado se emitió.' },
  },
  paciente: {
    desde: 'clinico.pacientes x LEFT JOIN clinico.pacientes p ON false',
    titulo: "trim(coalesce(x.nombre, '') || ' ' || coalesce(x.apellido, ''))", subtitulo: "coalesce(nullif(x.cedula, ''), nullif(x.pasaporte, ''))", codigo: 'x.codigo',
    // L172 art. 15: con expediente o facturas, la ficha se bloquea en vez de borrarse
    expediente: {
      si: `(EXISTS (SELECT 1 FROM clinico.historias_clinicas r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM clinico.evaluaciones r WHERE r.paciente_id = x.id)
        OR EXISTS (SELECT 1 FROM clinico.notas_evolucion r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM documentos.certificados r WHERE r.paciente_id = x.id)
        OR EXISTS (SELECT 1 FROM documentos.indicaciones r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM documentos.medico_legales r WHERE r.paciente_id = x.id)
        OR EXISTS (SELECT 1 FROM pacs.estudios r WHERE r.paciente_id = x.id) OR EXISTS (SELECT 1 FROM ventas.documentos r WHERE r.paciente_id = x.id AND r.estado <> 'borrador'))`,
      motivo: 'Tiene expediente o facturas: se bloquea, no se borra.',
    },
    arrastra: { 'Historias clínicas': 'SELECT count(*) FROM clinico.historias_clinicas r WHERE r.paciente_id = x.id', Seguros: 'SELECT count(*) FROM clinico.paciente_seguros r WHERE r.paciente_id = x.id' },
    choques: {
      'Ya hay un paciente activo con la misma cédula.': "nullif(x.cedula, '') IS NOT NULL AND EXISTS (SELECT 1 FROM clinico.pacientes o WHERE o.cedula = x.cedula AND o.id <> x.id AND o.deleted_at IS NULL)",
      'Ya hay un paciente activo con el mismo pasaporte.': "nullif(x.pasaporte, '') IS NOT NULL AND EXISTS (SELECT 1 FROM clinico.pacientes o WHERE o.pasaporte = x.pasaporte AND o.id <> x.id AND o.deleted_at IS NULL)",
    },
  },
  nota: {
    desde: `clinico.notas_evolucion x ${PAC}`, titulo: "'Nota de evolución'", subtitulo: DIA('x.fecha_nota'), codigo: 'x.codigo',
    expediente: { si: "(x.estado IN ('finalizado', 'anulado') OR x.firmado_en IS NOT NULL)", motivo: 'La nota está finalizada.' },
  },
  item: {
    desde: 'finanzas.items x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.tipo_item, '')", codigo: 'x.codigo',
    plazo: {
      si: 'EXISTS (SELECT 1 FROM ventas.lineas l WHERE l.item_id = x.id)',
      desde: '(SELECT max(d.fecha) FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id WHERE l.item_id = x.id)',
      motivo: 'Se usó en facturas: se guarda 10 años desde la última.',
    },
    choques: { 'Ya hay un ítem activo con el mismo código.': "nullif(x.codigo, '') IS NOT NULL AND EXISTS (SELECT 1 FROM finanzas.items o WHERE o.codigo = x.codigo AND o.id <> x.id AND o.deleted_at IS NULL)" },
  },
  articulo: {
    desde: 'inventario.articulos x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.presentacion, '')", codigo: 'x.codigo',
    plazo: {
      si: 'EXISTS (SELECT 1 FROM inventario.movimientos m WHERE m.articulo_id = x.id)',
      desde: '(SELECT max(m.creado_en) FROM inventario.movimientos m WHERE m.articulo_id = x.id)',
      motivo: 'Tiene movimientos: se guarda 10 años desde el último.',
    },
  },
  ars: {
    desde: 'finanzas.ars x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: 'NULL', codigo: "nullif(x.rnc, '')",
    plazo: {
      si: '(EXISTS (SELECT 1 FROM finanzas.ars_reclamos r WHERE r.ars_id = x.id) OR EXISTS (SELECT 1 FROM finanzas.ars_lotes l WHERE l.ars_id = x.id))',
      desde: '(SELECT max(r.creado_en) FROM finanzas.ars_reclamos r WHERE r.ars_id = x.id)',
      motivo: 'Tiene reclamos o lotes: se guarda 10 años.',
    },
    arrastra: { Tarifas: 'SELECT count(*) FROM finanzas.ars_tarifas t WHERE t.ars_id = x.id' },
  },
  usuario: {
    desde: 'seguridad.usuarios x LEFT JOIN clinico.pacientes p ON false', titulo: "coalesce(nullif(x.nombre, ''), x.usuario)", subtitulo: 'x.rol', codigo: 'x.usuario',
    expediente: { si: 'EXISTS (SELECT 1 FROM sistema.auditoria a WHERE a.usuario_id = x.id)', motivo: 'Sus acciones firman la bitácora: se archiva, no se borra.' },
    choques: { 'Ya hay un usuario activo con el mismo nombre de usuario.': 'EXISTS (SELECT 1 FROM seguridad.usuarios o WHERE lower(o.usuario) = lower(x.usuario) AND o.id <> x.id AND o.deleted_at IS NULL)' },
  },
  contacto: {
    desde: 'finanzas.contactos x LEFT JOIN clinico.pacientes p ON false', titulo: 'x.nombre', subtitulo: "nullif(x.nombre_comercial, '')", codigo: "nullif(x.rnc, '')",
    plazo: {
      si: "(EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.contacto_id = x.id AND d.estado <> 'borrador') OR EXISTS (SELECT 1 FROM compras.ordenes o WHERE o.proveedor_id = x.id))",
      desde: "greatest((SELECT max(d.fecha) FROM ventas.documentos d WHERE d.contacto_id = x.id AND d.estado <> 'borrador'), (SELECT max(o.creado_en) FROM compras.ordenes o WHERE o.proveedor_id = x.id))",
      motivo: 'Tiene facturas u órdenes de compra: se guarda 10 años.',
    },
  },
};
