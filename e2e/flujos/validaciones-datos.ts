/**
 * id-6: respuestas FICTICIAS de /api/publico/* para probar las 7 validaciones públicas sin documentos en la base.
 * Nombres, documentos, RNC y teléfonos inventados.
 */
export const centro = { nombre: 'Clínica Demo del Caribe', logo: '', slogan: '', rnc: '1-01-00000-1', telefono: '809-555-0100', whatsapp: '829-555-0101', direccion: 'Av. Ficticia 123, Santo Domingo', email: '', web: '' };
export const datos = (ok: boolean): Record<string, unknown> => ({
  certificado: { estado: ok ? 'activo' : 'anulado', numero: 'CM-2026-000123', token: '0123456789abcdef0123456789abcdef', tipo: 'Certificado médico general', idioma: 'es', idioma_info: { nombre: 'Español', bandera: 'do' },
    motivo_anulacion: ok ? null : 'Se emitió con un error en el período de reposo.', fecha_anulacion: ok ? null : '2026-12-05 10:20:00', dias_restantes: 18, dias_vigencia: 30, pct: 60,
    paciente: { nombre: 'J. P. G.', doc_label: 'Cédula', doc: '•••• 4567' }, medico: { nombre: 'Dra. Ana Ficticia', especialidad: 'Medicina general', exequatur: '12345-67', cmd: '9876', firma: null, sello: null, sello_redondo: true },
    fecha_emision: '2026-11-20 09:15:00', fecha_vencimiento: '2026-12-20', fecha_inicio: '2026-11-20', fecha_fin: '2026-11-27',
    hash: 'a3f7c9e2b1d04f5a8c6e7b2d9f0a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a', codigo_corto: 'A3F7K9M', centro },
  evaluacion: { estado: ok ? 'vigente' : 'anulada', codigo: 'EV-2026-0042', fecha: '15/11/2026', vence: '15/11/2027', dias_restantes: 342, paciente: { nombre: 'M. R.', doc_label: 'Cédula', doc: '•••• 1234' },
    empresa: 'Constructora Ficticia SRL', puesto: 'Operador de grúa', medico: { nombre: 'Dr. Luis Ejemplo', especialidad: 'Medicina ocupacional', exequatur: '5544-33' },
    aptitud: { valor: 'apto_restricciones', texto: 'Apto con restricciones', tipo: 'temporal', revision: '15/02/2027' }, centro },
  'reporte-salud': { estado: ok ? 'vigente' : 'anulado', codigo: 'RS-2026-007', fecha: '01/12/2026', empresa: 'Constructora Ficticia SRL', total: 48, indice: { valor: 82, nivel: 'Bueno' }, medico: { nombre: 'Dr. Luis Ejemplo', exequatur: '5544-33' }, centro },
  pacs: { estado: ok ? 'vigente' : 'vencido', numero: 'RX-2026-1001', modalidad: 'RX', tipo: 'Radiografía de tórax PA', region: 'Tórax', solicitado: '02/12/2026', informado: '03/12/2026', firmado: '03/12/2026 4:10 p. m.',
    vence: '03/01/2027', dias_restantes: 26, pct_vigencia: 84, version: 2, paciente: { nombre: 'C. D.', doc_label: 'Cédula', doc: '•••• 9876' },
    medico: { nombre: 'Dr. Pedro Radiólogo', especialidad: 'Radiología', exequatur: '7788-99', cmd: '', firma: null, sello: null }, imagenes: [], n_imagenes: 3, imagenes_expiran: null, imagenes_vencidas: false, centro },
  indicacion: { valido: ok, motivo: ok ? null : 'Anulada por el médico: dosis corregida.', numero: 'RX-000321', titulo: 'Receta médica', color: '#0f766e', simbolo: 'Rx', fecha: '2026-12-01', vence: '2026-12-31', estado: ok ? 'vigente' : 'anulada', vig: {},
    paciente: { nombre: 'J. P.', doc: '•••• 4567' }, medico: { nombre: 'Dra. Ana Ficticia', especialidad: 'Medicina interna', exequatur: '12345-67' },
    centro: centro.nombre, pdf: ok },
  factura: { valido: ok, estado: ok ? 'emitida' : 'anulada', tipo: 'factura', numero: 'FAC-000845', ncf: 'B0100000845', ncf_tipo: 'B01', fecha: '2026-12-02', total: 4250, moneda: 'DOP', emisor: centro.nombre, rnc_emisor: centro.rnc, cliente: 'J*** P***', pdf: ok, motivo: ok ? '' : 'Anulada por devolución.' },
  'medico-legal': { resultado: ok ? 'valido' : 'alterado', clinica: centro.nombre, doc: { tipo: 'Consentimiento informado', codigo: 'DL-2026-0099', paciente: 'J. P. G.', medico: 'Dra. Ana Ficticia', representante: false, fecha: '2026-11-28 11:40:00', revocado: null, estado: 'Firmado', sha: '9f86d081884c7d65' } },
});
/** qr-1: /validar/:codigo con el tipo delante del token; la factura sigue en su ruta (Q5). */
export const RUTAS: Record<string, string> = { certificado: '/validar/CE-0123456789abcdef0123456789abcdef', indicacion: '/validar/IN-0123456789abcdef0123456789abcdef',
  evaluacion: '/validar/EV-0123456789abcdef0123456789abcdef', pacs: '/validar/PA-abcdef0123456789abcdef0123456789',
  'reporte-salud': '/validar/RS-0123456789abcdef0123456789abcdef', 'medico-legal': '/validar/ML-0123456789abcdef0123456789abcdef', factura: '/validar/factura?token=t' };
