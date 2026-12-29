import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { ResumenAgenda } from '@ecovita/shared';
import { nf } from '@/kit';
import { logoDataUrl } from '../reporte/pdfCitas';
import { etiquetaPunto, inasistencia } from './datos';

/**
 * «Descargar PDF» del Resumen (tanda L de la auditoría de la Agenda, 29-dic-2026): las cifras, los estados, la ocupación por
 * médico y la serie del período en una hoja carta. Los montos solo salen si el servidor los mandó (permiso «Ver facturas»).
 * La descarga ya quedó en la bitácora antes de armarlo (acción `resumen_pdf`).
 */
export interface ClinicaPdf { nombre: string; direccion: string; telefono: string; logo: string | null }

const ESTADOS: [keyof ResumenAgenda['por_estado'], string][] = [
  ['pendiente', 'Pendientes'], ['confirmada', 'Confirmadas'], ['completada', 'Completadas'], ['cancelada', 'Canceladas'], ['no_show', 'No vinieron'],
];
const tabla = (cab: string[], filas: (string | number)[][], anchos: (string | number)[]): Content => ({
  table: { headerRows: 1, widths: anchos, body: [cab.map((t) => ({ text: t, bold: true, fontSize: 9, fillColor: '#ebebeb' })), ...filas.map((f) => f.map((v) => ({ text: String(v), fontSize: 9 })))] },
  layout: 'lightHorizontalLines', margin: [0, 0, 0, 12],
});
const titulo = (t: string): Content => ({ text: t, bold: true, fontSize: 11, margin: [0, 4, 0, 6] });

export async function pdfResumen(r: ResumenAgenda, cli: ClinicaPdf, periodo: string, dinero: (n: number) => string) {
  const [{ default: pdfMake }, vfsMod, logo] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'), logoDataUrl(cli.logo)]);
  const m = vfsMod as unknown as { default?: unknown; vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> } };
  const vfs = (m.pdfMake?.vfs ?? m.vfs ?? m.default ?? m) as Record<string, string>;
  const inas = inasistencia(r);
  const cifras: (string | number)[][] = [['Citas', nf(r.citas)], ['Período anterior', nf(r.previo.citas)], ['Inasistencia', inas == null ? '—' : `${inas.toLocaleString('es-DO')} %`]];
  if (r.montos) cifras.push(['Facturado', dinero(r.facturado)], ['Cobrado', dinero(r.cobrado)], ['Por cobrar', dinero(r.por_cobrar)]);
  if (r.paso === 'dia' && r.meta_dia) cifras.push(['Meta por día', nf(r.meta_dia)]);
  const cuerpo: Content[] = [
    { columns: [logo ? { image: logo, width: 90 } : { text: '' }, { stack: [{ text: `Resumen de la Agenda · ${periodo}`, bold: true, fontSize: 15 }, { text: cli.nombre, fontSize: 10, color: '#555' }], margin: [12, 4, 0, 0] }], margin: [0, 0, 0, 14] },
    titulo('Cifras'), tabla(['Dato', 'Valor'], cifras, ['*', 120]),
    titulo('Por estado'), tabla(['Estado', 'Citas'], ESTADOS.map(([k, t]) => [t, nf(r.por_estado[k])]), ['*', 120]),
    ...(r.ocupacion.length ? [titulo('Ocupación por médico'), tabla(['Médico', 'Agendado', 'Horario', 'Ocupación'], r.ocupacion.map((o) => {
      const h = (x: number) => `${nf(Math.round(x / 6) / 10)} h`;
      return [o.nombre, h(o.agendadas_min), h(o.disponibles_min), `${Math.min(100, Math.round((o.agendadas_min * 100) / o.disponibles_min))} %`];
    }), ['*', 70, 70, 70])] : []),
    titulo('Citas en el período'), tabla(['Punto', 'Citas'], r.serie.map((s, i) => [etiquetaPunto(r, i), nf(s.n)]), ['*', 120]),
  ];
  const ahora = new Date().toLocaleString('es-DO');
  const doc: TDocumentDefinitions = {
    pageSize: 'LETTER', pageMargins: [42, 48, 42, 56], content: cuerpo, defaultStyle: { font: 'Roboto' },
    info: { title: `Resumen de la Agenda · ${periodo}`, author: cli.nombre },
    footer: (p, t) => ({ text: `${[cli.nombre, cli.direccion, cli.telefono].filter(Boolean).join(' · ')}\nGenerado el ${ahora} · Página ${p} de ${t}`, fontSize: 8, italics: true, alignment: 'center', margin: [42, 8, 42, 0] }),
  };
  pdfMake.createPdf(doc, undefined, undefined, vfs).download(`resumen-agenda-${r.desde}_${r.hasta}.pdf`);
}
