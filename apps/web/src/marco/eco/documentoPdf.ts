import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { bloquesDe, type CentroDoc, type DocumentoEco, type TrozoEco } from '@ecovita/shared';
import { COLOR, LINEA, MUTED, membrete, tabla } from '@/modulos/pacientes/hc-zip/piezas';

/** eco-7b · El documento que escribió la IA, en PDF tamaño carta con el membrete de la clínica (el de los demás documentos). */
const linea = (de: TrozoEco[]): Content[] => de.map((x) => ({ text: x.t, ...(x.b ? { bold: true } : {}), ...(x.i ? { italics: true } : {}), ...(x.url ? { link: x.url, color: COLOR, decoration: 'underline' as const } : {}) }));
const MEDIDA = { 1: 14, 2: 12, 3: 10.5 } as const;

function cuerpo(contenido: string, titulo: string): Content[] {
  const plano = (de: TrozoEco[]) => de.map((x) => x.t).join('').trim().toLowerCase();
  return bloquesDe(contenido).flatMap((b, i): Content[] => {
    // El título ya va en el membrete: si la IA lo repite de primero, sobra
    if (b.tipo === 'titulo') return i === 0 && plano(b.trozos) === titulo.trim().toLowerCase() ? [] : [{ text: linea(b.trozos), fontSize: MEDIDA[b.nivel], bold: true, color: '#0f172a', margin: [0, 8, 0, 4], headlineLevel: 1 }];
    if (b.tipo === 'raya') return [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 544, y2: 0, lineWidth: 0.6, lineColor: LINEA }], margin: [0, 6, 0, 10] }];
    if (b.tipo === 'codigo') return [{ table: { widths: ['*'], body: [[{ text: b.texto, fontSize: 8.5, fillColor: '#f1f5f9', preserveLeadingSpaces: true }]] }, layout: 'noBorders', margin: [0, 0, 0, 8] }];
    if (b.tipo === 'cita') return [{ text: linea(b.trozos), italics: true, color: '#475569', margin: [12, 0, 0, 8] }];
    if (b.tipo === 'tabla') return [{ ...(tabla(b.cabeza.map((c) => c.map((x) => x.t).join('')), b.filas.map((f) => f.map((c) => ({ text: linea(c), fontSize: 9 })))) as object), margin: [0, 2, 0, 10] } as Content];
    if (b.tipo === 'lista') {
      let n = b.desde - 1;
      return [{ stack: b.items.map((it) => ({ columns: [{ text: b.orden && !it.nivel ? `${++n}.` : '•', width: 14, color: MUTED }, { text: linea(it.trozos), width: '*' }], columnGap: 4, margin: [it.nivel * 16, 0, 0, 3] as [number, number, number, number] })), margin: [0, 0, 0, 6] }];
    }
    return [{ text: linea(b.trozos), margin: [0, 0, 0, 8] }];
  });
}

export function definicion(d: DocumentoEco, c: CentroDoc, hoy: string): TDocumentDefinitions {
  return {
    pageSize: 'LETTER', pageMargins: [34, 31, 34, 50],
    info: { title: d.titulo, author: c.nombre, creator: 'Ecognia' },
    defaultStyle: { font: 'Roboto', fontSize: 10.5, color: '#1e293b', lineHeight: 1.3 },
    footer: (pag, total) => ({ margin: [34, 8, 34, 0], columns: [{ text: c.nombre, fontSize: 7, color: '#94a3b8' }, { text: `Página ${pag} de ${total}`, alignment: 'right', fontSize: 7, color: '#94a3b8', width: 80 }] }),
    // Un título nunca se queda solo al pie de la página
    pageBreakBefore: (n, despues) => n.headlineLevel === 1 && despues.length === 0,
    content: [...membrete(c, d.titulo, [], hoy), ...cuerpo(d.contenido, d.titulo)],
  };
}

export const nombreArchivo = (titulo: string, ext: string) => `${titulo.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'eco'}.${ext}`;

/** Arma el PDF en el navegador; las librerías se bajan solo al usarlo. */
export async function crearPdf(d: DocumentoEco, c: CentroDoc): Promise<Blob> {
  const [{ default: pdfMake }, vfsMod] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  const m = vfsMod as unknown as { default?: unknown; vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> } };
  const vfs = (m.pdfMake?.vfs ?? m.vfs ?? m.default ?? m) as Record<string, string>;
  const hoy = new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Santo_Domingo' }).format(new Date());
  return new Promise((ok) => pdfMake.createPdf(definicion(d, c, hoy), undefined, undefined, vfs).getBlob(ok));
}

export function descargar(url: string, nombre: string) {
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
}
