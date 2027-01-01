import { sinFormula } from '@ecovita/shared';
import type { TDocumentDefinitions, Content } from 'pdfmake/interfaces';
import { urlArchivo } from '@/lib/archivos';

/**
 * «Exportar a PDF» de la Agenda = exportar-pdf.php: carta horizontal o vertical, logo, «Listado de Citas», filtros
 * aplicados, tabla con encabezado gris y las columnas elegidas (anchos que llenan la página), el total de ingresos
 * (confirmadas + completadas) si va la columna Costo, la fecha de generación y el pie del centro. Se descarga.
 */
export type ColExport = 'id' | 'nombre' | 'cedula_pasaporte' | 'email' | 'telefono' | 'estudio' | 'fecha' | 'hora' | 'medico' | 'costo' | 'estado' | 'origen' | 'registro' | 'notas';
export const COLUMNAS: [ColExport, string, number, 'left' | 'center' | 'right', boolean][] = [
  ['nombre', 'Paciente', 40, 'left', true], ['cedula_pasaporte', 'Cédula/Pasaporte', 24, 'center', false], ['email', 'Correo', 52, 'left', true],
  ['telefono', 'Teléfono', 22, 'center', true], ['estudio', 'Estudio', 44, 'left', true], ['fecha', 'Fecha', 20, 'center', true], ['hora', 'Hora', 16, 'center', true],
  ['medico', 'Médico', 38, 'left', false], ['costo', 'Costo', 22, 'right', false], ['estado', 'Estado', 20, 'center', true], ['origen', 'Origen', 18, 'center', false],
  ['registro', 'Registrada', 28, 'center', false], ['notas', 'Notas', 40, 'left', false], ['id', 'ID', 9, 'center', false],
];
export interface DatosExport {
  citas: Record<string, unknown>[]; total: number; n_total: number; desde: string; hasta: string;
  clinica: { nombre: string; especialidad: string; direccion: string; telefono: string; email: string; logo: string | null };
}
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const h12 = (hm: string) => { const [h, m] = hm.split(':').map(Number); return `${String((h! % 12) || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h! < 12 ? 'a. m.' : 'p. m.'}`; };
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const NOM_EST: Record<string, string> = { pendiente: 'Pendiente', confirmada: 'Confirmada', completada: 'Completada', cancelada: 'Cancelada', no_show: 'No se presentó' };

export function celda(c: ColExport, r: Record<string, unknown>): string {
  const f = String(r.fecha ?? '');
  switch (c) {
    case 'fecha': return f ? dmy(f) : '—';
    case 'hora': return f.length > 10 && f.slice(11, 16) !== '00:00' ? h12(f.slice(11, 16)) : '—';
    case 'registro': return r.registro ? `${dmy(String(r.registro))} ${String(r.registro).slice(11, 16)}` : '—';
    case 'estado': return NOM_EST[String(r.estado)] ?? String(r.estado ?? '');
    case 'origen': return r.origen === 'web' ? 'Web' : 'Personal';
    case 'costo': return r.costo == null ? '—' : `${rd(Number(r.costo))}${r.con_desc ? ' *' : ''}`;
    default: return String(r[c] ?? '').trim() || '—';
  }
}

export async function logoDataUrl(ruta: string | null) {
  if (!ruta) return null;
  try {
    const b = await (await fetch(urlArchivo(ruta)!, { credentials: 'include' })).blob();
    return await new Promise<string>((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = mal; r.readAsDataURL(b); });
  } catch { return null; }
}

export async function pdfCitas(d: DatosExport, cols: ColExport[], horizontal: boolean, filtros: string[]) {
  const [{ default: pdfMake }, vfsMod, logo] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'), logoDataUrl(d.clinica.logo)]);
  const m = vfsMod as unknown as { default?: unknown; vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> } };
  const vfs = (m.pdfMake?.vfs ?? m.vfs ?? m.default ?? m) as Record<string, string>;
  const def = COLUMNAS.filter((c) => cols.includes(c[0]));
  const suma = def.reduce((a, c) => a + c[2], 0);
  const util = (horizontal ? 279.4 : 215.9) - 30; // mm, 15 mm por lado
  const pt = (mm: number) => (mm * 72) / 25.4;
  const anchos = def.map((c) => pt((c[2] / suma) * util));
  const ahora = new Date();
  const dos = (x: number) => String(x).padStart(2, '0');
  const generado = `${dos(ahora.getDate())}/${dos(ahora.getMonth() + 1)}/${ahora.getFullYear()} ${dos(ahora.getHours())}:${dos(ahora.getMinutes())}:${dos(ahora.getSeconds())}`;
  const cuerpo: Content[] = [
    { columns: [logo ? { image: logo, width: pt(35) } : { text: '' }, { text: ` Listado de Citas - ${d.clinica.nombre}`, bold: true, fontSize: 16, alignment: 'center', margin: [0, 6, 0, 0] }, { text: '', width: pt(35) }] },
    { text: '', margin: [0, 0, 0, 14] },
    ...(filtros.length ? [{ text: `Filtros aplicados: ${filtros.join(', ')}`, italics: true, fontSize: 9, margin: [0, 0, 0, 8] } as Content] : []),
    { table: { headerRows: 1, widths: anchos, body: [
      def.map((c) => ({ text: c[1], bold: true, fontSize: 9, alignment: c[3], fillColor: '#ebebeb' })),
      ...d.citas.map((r) => def.map((c) => ({ text: celda(c[0], r), fontSize: 8, alignment: c[3], noWrap: false }))),
    ] }, layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#000', vLineColor: () => '#000', paddingTop: () => 2, paddingBottom: () => 2 } },
    ...(!d.citas.length ? [{ text: 'No hay citas con estos filtros.', italics: true, fontSize: 9, margin: [0, 8, 0, 0] } as Content] : []),
    ...(cols.includes('costo') ? [
      { text: `Total (citas confirmadas + completadas): ${rd(d.total)} (${d.n_total} cita${d.n_total === 1 ? '' : 's'})`, bold: true, fontSize: 10, alignment: 'right', margin: [0, 10, 0, 0] } as Content,
      { text: '* Costo con descuento aplicado. El total no incluye pendientes ni canceladas.', italics: true, fontSize: 8, alignment: 'right' } as Content] : []),
    { text: `Documento generado el: ${generado}`, italics: true, fontSize: 9, alignment: 'right', margin: [0, 14, 0, 0] },
  ];
  const doc: TDocumentDefinitions = {
    pageSize: 'LETTER', pageOrientation: horizontal ? 'landscape' : 'portrait', pageMargins: [pt(15), pt(20), pt(15), pt(30)],
    info: { title: `Listado de Citas - ${d.clinica.nombre}`, author: `Administración ${d.clinica.nombre}`, subject: 'Citas médicas' },
    content: cuerpo, defaultStyle: { font: 'Roboto' },
    footer: () => ({ text: `Documento elaborado para: ${d.clinica.nombre}${d.clinica.especialidad ? ` – ${d.clinica.especialidad}` : ''}\n${d.clinica.direccion}\n${[d.clinica.email, d.clinica.telefono].filter(Boolean).join(' | ')}`,
      italics: true, fontSize: 8, alignment: 'center', margin: [pt(15), 0, pt(15), 0] }),
  };
  pdfMake.createPdf(doc, undefined, undefined, vfs).download(`listado-citas-${d.desde}_${d.hasta}.pdf`);
}

/** «Exportar a Excel (CSV)»: las mismas columnas, separadas por coma y con BOM (abre bien en Excel con tildes). */
export function csvCitas(d: DatosExport, cols: ColExport[]) {
  const def = COLUMNAS.filter((c) => cols.includes(c[0]));
  const q = (v: string) => { const s = sinFormula(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const filas = [def.map((c) => c[1]), ...d.citas.map((r) => def.map((c) => { const v = celda(c[0], r); return v === '—' ? '' : v; }))];
  const blob = new Blob([`﻿${filas.map((f) => f.map(q).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `citas-${d.desde}_${d.hasta}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
