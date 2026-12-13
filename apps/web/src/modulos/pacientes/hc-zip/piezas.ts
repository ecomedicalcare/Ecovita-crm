import type { Content, TableCell } from 'pdfmake/interfaces';
import { logoEnPapel, PAPELES_LOGO, type CentroDoc } from '@ecovita/shared';
import { identidad } from '@/lib/logoDoc';
import '@/kit/estilos/modulos/historia.css';

/** Piezas del PDF de la HC (iv_pdf_membrete / iv_pdf_css / hc-exportar-pdf.php del CRM), con pdfmake. */
export const COLOR = '#0f766e';
export const MUTED = '#64748b';
export const LINEA = '#e2e8f0';
export const SEVERIDAD: Record<string, string> = { leve: '#047857', moderada: '#b45309', severa: '#b91c1c', anafilaxia: '#881337' };

export const fecha = (f: string | null) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '—');
export function fechaHora(f: string | null): string {
  if (!f) return '—';
  const [d, t = ''] = f.replace('T', ' ').split(' ');
  const [h = 0, m = 0] = t.split(':').map(Number);
  return t ? `${fecha(d!)} ${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}` : fecha(d!);
}

/** Membrete: logo + centro a la izquierda · título del documento a la derecha, y la línea de color. */
export function membrete(c: CentroDoc, titulo: string, sub: Content[], derecha: string): Content[] {
  const datos = [c.rnc ? `RNC ${c.rnc}` : '', c.direccion, c.telefono ? `Tel. ${c.telefono}` : ''].filter(Boolean).join(' · ');
  // Logo con la regla de Identidad en documentos (logo-3): interruptor de clínicos, ancho y alto en carta y posición.
  const i = identidad(), m = logoEnPapel('carta', i.ancho, i.alto), PT = 72 / 25.4;
  const fit: [number, number] = [m.ancho * PT, (m.alto || PAPELES_LOGO.carta[3]) * PT];
  const logo = c.logoData && i.grupos.clinicos ? { image: c.logoData, fit, width: fit[0] + 6 } : null;
  const arriba: Content[] = logo && i.alinear === 'centro' ? [{ image: logo.image, fit, alignment: 'center', margin: [0, 0, 0, 6] }] : [];
  return [
    ...arriba,
    {
      columns: [
        ...(logo && i.alinear === 'izquierda' ? [logo] : []),
        { width: '*', stack: [{ text: c.nombre, fontSize: 13, bold: true, color: '#0f172a' }, { text: c.especialidad, fontSize: 8, color: '#475569' }, { text: datos, fontSize: 7, color: MUTED, margin: [0, 3, 0, 0] }] },
        { width: '44%', alignment: 'right', stack: [{ text: titulo, fontSize: 12.5, bold: true, color: COLOR, characterSpacing: 0.5 }, { text: sub, fontSize: 8, color: '#475569', margin: [0, 2, 0, 0] }, { text: derecha, fontSize: 8, color: '#475569' }] },
        ...(logo && i.alinear === 'derecha' ? [{ ...logo, margin: [6, 0, 0, 0] as [number, number, number, number] }] : []),
      ],
      columnGap: 6,
    },
    { canvas: [{ type: 'rect', x: 0, y: 0, w: 544, h: 3.4, r: 2, color: COLOR }], margin: [0, 8, 0, 11] },
  ];
}

/** Título de sección (cat-t): mayúsculas en color con raya debajo. */
export const seccion = (t: string): Content => ({
  stack: [{ text: t.toUpperCase(), fontSize: 8, bold: true, color: COLOR, characterSpacing: 0.5 }, { canvas: [{ type: 'line', x1: 0, y1: 2, x2: 544, y2: 2, lineWidth: 1.1, lineColor: COLOR }] }],
  margin: [0, 13, 0, 6],
});

/** Tabla «info»: etiqueta en gris y valor. */
export const info = (filas: (string | Content)[][]): Content => ({
  table: {
    widths: filas[0]!.length === 4 ? ['auto', '*', 'auto', '*'] : [110, '*'],
    body: filas.map((f) => f.map((v, i) => (i % 2 === 0 ? { text: v as string, color: MUTED, fontSize: 7.6 } : (v as TableCell)))),
  },
  layout: { hLineWidth: () => 0.4, vLineWidth: () => 0, hLineColor: () => LINEA, paddingTop: () => 3, paddingBottom: () => 3 },
});

/** Tabla «t»: cabecera gris con raya de color y filas cebra. */
export const tabla = (cab: string[], filas: TableCell[][], widths?: (string | number)[]): Content => ({
  table: {
    headerRows: 1,
    widths: widths ?? cab.map(() => '*'),
    body: [cab.map((h) => ({ text: h.toUpperCase(), fontSize: 6.8, color: '#475569', fillColor: '#f1f5f9', characterSpacing: 0.4 })), ...filas],
  },
  layout: {
    hLineWidth: (i) => (i === 1 ? 1.1 : 0.4), vLineWidth: () => 0, hLineColor: (i) => (i === 1 ? COLOR : LINEA),
    fillColor: (i) => (i > 1 && i % 2 === 0 ? '#f8fafc' : null), paddingTop: () => 4, paddingBottom: () => 4,
  },
});
