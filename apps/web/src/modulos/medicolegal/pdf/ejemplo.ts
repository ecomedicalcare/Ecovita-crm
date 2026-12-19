import type { PdfDl } from '@ecovita/shared';
import { api } from '@/lib/api';

/**
 * doc-4b: el documento médico-legal de ejemplo con el que se diseña la hoja (Plantillas › Diseño de la hoja). Paciente,
 * texto y firmas FICTICIOS; de la base solo salen el membrete del centro y los ajustes del PDF (acción «ejemplo»). El
 * texto lleva una lista y una tabla largas para ver cómo se reparten entre hojas.
 */
let base: Promise<Pick<PdfDl, 'clinica' | 'cfg'>> | null = null;
const PARRAFO = '<p>Texto de ejemplo: aquí va el contenido de la plantilla médico-legal que la clínica escribe en Plantillas › Médico-legales. Se repite para llenar la hoja y ver el salto de página.</p>';
const LISTA = `<ol>${['Me explicaron en qué consiste el procedimiento.', 'Me informaron de los riesgos frecuentes y de los poco frecuentes pero graves.',
  'Conozco las alternativas y lo que pasa si no lo hago.', 'Pude hacer preguntas y me las respondieron.', 'Sé que puedo revocar este consentimiento.']
  .map((t) => `<li>${t}</li>`).join('')}</ol>`;
const TABLA = `<table><tbody><tr><th>Riesgo</th><th>Frecuencia</th></tr>${['Dolor leve', 'Hematoma', 'Infección', 'Reacción alérgica', 'Sangrado']
  .map((t, i) => `<tr><td>${t} (ejemplo)</td><td>${['Frecuente', 'Poco frecuente', 'Rara', 'Muy rara', 'Rara'][i]}</td></tr>`).join('')}</tbody></table>`;

export async function legalEjemplo(): Promise<PdfDl> {
  base ??= api<Pick<PdfDl, 'clinica' | 'cfg'>>('/api/medico-legales/ejemplo', { cache: 'no-store' }).catch((e) => { base = null; throw e; });
  const { clinica, cfg } = await base;
  return {
    id: 0, codigo: 'DL-EJEMPLO', huella: '0000-0000', hash: '0'.repeat(64), verificar_url: 'https://ejemplo.invalid/verificar', estado: 'firmado',
    tipo_doc: 'Consentimiento informado (ejemplo)', descripcion: 'Documento de ejemplo para diseñar la hoja.', fecha: '2026-01-15 10:30:00',
    snapshot: `<h3>Consentimiento informado</h3>${PARRAFO.repeat(3)}${LISTA}${PARRAFO.repeat(2)}${TABLA}${PARRAFO}`,
    procedimiento: 'Procedimiento de ejemplo', ip: '0.0.0.0', modo_firma: 'pad', lectura_seg: 95,
    paciente: { nombre: 'Ana María Ejemplo Prueba', cedula: '000-0000000-0', edad: 34, sexo: 'F', fnac: '1992-03-12' },
    firmado_como: 'Ana María Ejemplo Prueba', firma_pac: '', firmante: { tipo: 'paciente', nombre: '', cedula: '', parentesco: '' },
    testigo: { nombre: 'Testigo de Ejemplo', cedula: '000-0000000-1', firma: '' }, puntos_ok: ['Leí y entendí el documento (ejemplo).'],
    medico: { nombre: 'Médico de Ejemplo', cmd: '00000', especialidad: 'Medicina general', sexo: 'M', firma: null },
    revocado: null, anulado_motivo: '', clinica, cfg, diseno: null,
  };
}
