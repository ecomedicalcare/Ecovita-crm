/**
 * id-6: respuestas FICTICIAS de /api/publico/* para probar las 7 validaciones públicas sin documentos en la base.
 * Nombres, documentos, RNC y teléfonos inventados.
 */
export const centro = { nombre: 'Clínica Demo del Caribe', logo: '', slogan: '', rnc: '1-01-00000-1', telefono: '809-555-0100', whatsapp: '829-555-0101', direccion: 'Av. Ficticia 123, Santo Domingo', email: '', web: '' };
export const datos = (ok: boolean): Record<string, unknown> => ({
  certificado: { estado: ok ? 'activo' : 'anulado', numero: 'CM-2026-000123', token: 'tokdemo', tipo: 'Certificado médico general', idioma: 'es', idioma_info: { nombre: 'Español', bandera: 'do' },
    motivo_anulacion: ok ? null : 'Se emitió con un error en el período de reposo.', fecha_anulacion: ok ? null : '2026-12-05 10:20:00', dias_restantes: 18, dias_vigencia: 30, pct: 60,
    paciente: { nombre: 'J*** P*** G***', doc_label: 'Cédula', doc: '***-***4567-*' }, medico: { nombre: 'Dra. Ana Ficticia', especialidad: 'Medicina general', exequatur: '12345-67', cmd: '9876', firma: null, sello: null, sello_redondo: true },
    fecha_emision: '2026-11-20 09:15:00', fecha_vencimiento: '2026-12-20', fecha_inicio: '2026-11-20', fecha_fin: '2026-11-27',
    sv: { ta_s: 120, ta_d: 80, fc: 72, resp: 16, peso: 70, peso_unidad: 'kg', talla: 172 }, hash: 'a3f7c9e2b1d04f5a8c6e7b2d9f0a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a', codigo_corto: 'A3F7K9M', centro },
  evaluacion: { estado: ok ? 'vigente' : 'anulada', codigo: 'EV-2026-0042', fecha: '15/11/2026', vence: '15/11/2027', dias_restantes: 342, paciente: { nombre: 'M*** R***', doc_label: 'Cédula', doc: '***-***1234-*' },
    empresa: 'Constructora Ficticia SRL', puesto: 'Operador de grúa', medico: { nombre: 'Dr. Luis Ejemplo', especialidad: 'Medicina ocupacional', exequatur: '5544-33' },
    aptitud: { valor: 'apto_restricciones', texto: 'Apto con restricciones', tipo: 'temporal', revision: '15/02/2027' }, centro },
  'reporte-salud': { estado: ok ? 'vigente' : 'anulado', codigo: 'RS-2026-007', fecha: '01/12/2026', empresa: 'Constructora Ficticia SRL', total: 48, indice: { valor: 82, nivel: 'Bueno' }, medico: { nombre: 'Dr. Luis Ejemplo', exequatur: '5544-33' }, centro },
  pacs: { estado: ok ? 'vigente' : 'vencido', numero: 'RX-2026-1001', modalidad: 'RX', tipo: 'Radiografía de tórax PA', region: 'Tórax', solicitado: '02/12/2026', informado: '03/12/2026', firmado: '03/12/2026 4:10 p. m.',
    vence: '03/01/2027', dias_restantes: 26, pct_vigencia: 84, version: 2, paciente: { nombre: 'C*** D***', doc_label: 'Cédula', doc: '***-***9876-*', edad: 41 },
    medico: { nombre: 'Dr. Pedro Radiólogo', especialidad: 'Radiología', exequatur: '7788-99', cmd: '', firma: null, sello: null }, imagenes: [], imagenes_expiran: null, imagenes_vencidas: false, centro },
  indicacion: { valido: ok, motivo: ok ? null : 'Anulada por el médico: dosis corregida.', numero: 'RX-000321', titulo: 'Receta médica', color: '#0f766e', simbolo: 'Rx', fecha: '2026-12-01', vence: '2026-12-31', estado: ok ? 'vigente' : 'anulada', vig: {},
    paciente: { nombre: 'J*** P***', edad: 34, cedula: '***-***4567-*' }, medico: { nombre: 'Dra. Ana Ficticia', especialidad: 'Medicina interna', exequatur: '12345-67' },
    cuerpo: 'Reposo relativo por 3 días.\nAbundantes líquidos.', meds: [{ n: 'Paracetamol 500 mg', pos: '1 tableta cada 8 horas por 3 días' }, { n: 'Loratadina 10 mg', pos: '1 tableta diaria por 5 días' }], centro: centro.nombre, pdf: ok },
  factura: { valido: ok, estado: ok ? 'emitida' : 'anulada', tipo: 'factura', numero: 'FAC-000845', ncf: 'B0100000845', ncf_tipo: 'B01', fecha: '2026-12-02', total: 4250, moneda: 'DOP', emisor: centro.nombre, rnc_emisor: centro.rnc, cliente: 'J*** P***', pdf: ok, motivo: ok ? '' : 'Anulada por devolución.' },
  'medico-legal': { resultado: ok ? 'valido' : 'alterado', clinica: centro.nombre, doc: { tipo: 'Consentimiento informado', codigo: 'DL-2026-0099', paciente: 'J. P. G.', procedimiento: 'Endoscopia digestiva alta', medico: 'Dra. Ana Ficticia', representante: false, fecha: '2026-11-28 11:40:00', revocado: null, estado: 'Firmado', sha: '9f86d081884c7d65' } },
});
export const RUTAS: Record<string, string> = { certificado: '/validar/certificado?token=tokdemo', indicacion: '/validar/indicacion?token=t', evaluacion: '/validar/evaluacion?token=t', pacs: '/validar/pacs?token=abcdef0123456789abcdef0123456789',
  'reporte-salud': '/validar/reporte-salud?token=t', 'medico-legal': '/validar/medico-legal?c=DL&h=x', factura: '/validar/factura?token=t' };
