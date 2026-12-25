import type { PdfCtxPacs, TextosInforme } from '@ecovita/shared';
import { api } from '@/lib/api';
import { documentoPacs } from './documento';

/**
 * Documento de una plantilla (pacs-pdf.php › vista_previa_plantilla): el mismo PDF del informe con un paciente y un
 * estudio de ejemplo —nada sale de la base de datos salvo el membrete del centro— y la marca «VISTA PREVIA».
 */
let centro: Promise<PdfCtxPacs['centro']> | null = null;
export async function ctxEjemplo(t: TextosInforme, modalidad: string, tipo: string): Promise<PdfCtxPacs> {
  centro ??= api<{ centro: PdfCtxPacs['centro'] }>('/api/pacs/centro').then((r) => r.centro).catch((e) => { centro = null; throw e; });
  const ahora = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16).replace('T', ' ');
  const ctx: PdfCtxPacs = {
    centro: await centro,
    cfg: { firma: true, sello_tipo: 'ninguno', sello_mm: 40, firma_w: 45, firma_h: 12, vigencia_meses: 6 },
    estudio: { id: 0, numero: `${modalidad}-${ahora.slice(0, 4)}-EJEMPLO`, modalidad, tipo, region: '', lado: null, fecha: ahora, prioridad: 'normal', urgente: false, solicitante: 'Médico solicitante', indicacion: '' },
    paciente: { nombre: 'Paciente', apellido: 'de Ejemplo', doc_lbl: 'Cédula', doc: '000-0000000-0', sexo: '', edad: null, seguro: 'Privado / no indicado' },
    informe: { estado: 'borrador', version: 1, firmado: null, ...t }, medico: null, qr: null,
  };
  return ctx;
}
export async function docPlantilla(t: TextosInforme, modalidad: string, tipo: string) {
  return documentoPacs({ ctx: { ...(await ctxEjemplo(t, modalidad, tipo)), diseno: null }, previa: true });
}
/** doc-4a: el informe de ejemplo con el que se diseña la hoja (Plantillas › Diseño de la hoja). */
export const INFORME_EJEMPLO: TextosInforme = {
  tecnica: '<p>Estudio realizado con equipo de alta resolución, cortes axiales y reconstrucciones. Texto de ejemplo.</p>',
  hallazgos: '<p>Estructuras de morfología y tamaño conservados. No se observan lesiones focales. Texto de ejemplo.</p>',
  conclusion: '<p>Estudio dentro de límites normales.</p>', recomendaciones: '<p>Correlación clínica.</p>',
};

/** pl-pacs2: un collage de ejemplo (cuatro imágenes grises numeradas, apaisado) para diseñar la hoja de imágenes. */
const CUADRO = (x: number, y: number, n: number) => `<rect x="${x}" y="${y}" width="770" height="470" rx="6" fill="#334155"/><circle cx="${x + 385}" cy="${y + 235}" r="120" fill="#64748b"/>`
  + `<text x="${x + 24}" y="${y + 54}" font-family="Arial" font-size="40" font-weight="700" fill="#fff">${n}</text>`;
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="#fff"/>${CUADRO(20, 20, 1)}${CUADRO(810, 20, 2)}${CUADRO(20, 510, 3)}${CUADRO(810, 510, 4)}</svg>`;
export const COLLAGE_EJEMPLO = { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`, ancho: 1600, alto: 1000 };
