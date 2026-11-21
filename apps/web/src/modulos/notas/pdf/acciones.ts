import type { DocNota, FiltrosNotas, PdfNotas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { activarDoc } from '@/lib/ventanaDoc';
import { toast } from '@/kit';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA } from '../../evaluaciones/pdf/hoja';
import { esperarImagenes, paginar } from '../../evaluaciones/pdf/paginar';
import { documentoNota } from './documento';

/**
 * PDF y ZIP de las notas (nota-evolucion-pdf.php y nota-evolucion-zip.php): ver (ventana imprimible, «Guardar como PDF»),
 * descargar (Apellido_Nombre_CODIGO.pdf) y el ZIP de la selección o de todas las firmadas del filtro (máximo 500). La API
 * deja cada pedido en la bitácora.
 */
const pedir = (c: { ids?: number[]; todo?: boolean; filtros?: FiltrosNotas; zip?: boolean }) => api<PdfNotas>('/api/notas/pdf', { method: 'POST', body: JSON.stringify(c) });
const limpio = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]/g, '');
export const nombrePdfNota = (d: DocNota) => `${[limpio(d.paciente.apellido), limpio(d.paciente.nombre)].filter(Boolean).join('_')}_${limpio(d.nota.codigo)}.pdf`;
const bytes = (d: DocNota, p: PdfNotas) => htmlABytes(documentoNota(d, p), ...CARTA, undefined, paginar);

/** Abre la ventana antes de pedir los datos (si no, el navegador la bloquea), escribe el documento y lo pagina. */
export async function verPdfNota(id: number) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
  w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el PDF…</p>');
  try {
    const p = await pedir({ ids: [id] });
    w.document.open(); w.document.write(documentoNota(p.docs[0]!, p)); w.document.close();
    await esperarImagenes(w.document); paginar(w.document); activarDoc(w.document);
  } catch (e) { w.close(); throw e; }
}

export async function descargarPdfNota(id: number) {
  const p = await pedir({ ids: [id] }), d = p.docs[0]!;
  guardar(new Blob([(await bytes(d, p)) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombrePdfNota(d));
}

/** ZIP con los PDF de las notas firmadas (selección o filtro). Nombres repetidos se numeran como el CRM. */
export async function zipNotas(c: { ids?: number[]; todo?: boolean; filtros?: FiltrosNotas }) {
  const p = await pedir({ ...c, zip: true });
  toast('info', `Preparando ${p.docs.length} PDF…`);
  const { zipSync } = await import('fflate');
  const archivos: Record<string, Uint8Array> = {}, usados = new Map<string, number>();
  for (const d of p.docs) {
    let n = nombrePdfNota(d); const k = (usados.get(n) ?? 0) + 1; usados.set(n, k);
    if (k > 1) n = n.replace(/\.pdf$/, `_${k}.pdf`);
    archivos[n] = await bytes(d, p);
  }
  const hoy = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  guardar(new Blob([zipSync(archivos, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `Notas_de_evolucion_${hoy}.zip`);
  return p.docs.length;
}
