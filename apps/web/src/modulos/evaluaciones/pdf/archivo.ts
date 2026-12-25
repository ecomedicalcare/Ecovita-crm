import type { FormEval, PdfCtxEval } from '@ecovita/shared';
import { api } from '@/lib/api';
import { activarDoc } from '@/lib/ventanaDoc';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { claveForm, leerForm } from '../form/api';
import type { Fe } from '../form/useFormEval';
import { documentoAptitud, type IdiomaApt } from './aptitud';
import { CARTA, documentoEval } from './hoja';
import { esperarImagenes, paginar } from './paginar';
import { nombrePac, type DocEval } from './tipos';

/**
 * El PDF de la evaluación fuera de la pantalla: ver (ventana imprimible, «Guardar como PDF»),
 * descargar (los bytes con el mismo documento, paginado) y la vista previa con lo que hay en pantalla sin guardar
 * (POST vista_previa del CRM). Tipo «expediente» (el formulario completo) o «aptitud» (certificado para la empresa).
 */
export type TipoPdf = 'expediente' | 'aptitud';
const B = '/api/evaluaciones/';
const ctx = (id: number, medico = 0) => api<PdfCtxEval>(`${B}pdf_ctx?id=${id}${medico ? `&medico=${medico}` : ''}`, { cache: 'no-store' });

/** Una evaluación guardada → documento. */
export async function cargarDoc(id: number): Promise<DocEval> {
  const [f, c] = await Promise.all([leerForm(claveForm(id, 0, false)), ctx(id)]);
  return { f, v: f.valores, ex: f.extra, motivo: f.motivo, unidad: f.peso_unidad, empresa: f.empresas.find((e) => e.id === f.empresa_id) ?? null, dias: f.dias_vigencia, ctx: c, previa: false };
}
/** Lo que hay en pantalla (sin guardar) → documento con la marca «VISTA PREVIA». */
export async function docPantalla(d: FormEval, fe: Fe): Promise<DocEval> {
  const c = await ctx(d.id, fe.medico ?? 0);
  return { f: d, v: fe.v, ex: fe.ex, motivo: fe.motivo, unidad: fe.unidad, empresa: d.empresas.find((e) => e.id === fe.empresa) ?? null, dias: fe.dias, ctx: c, previa: true };
}
/** El documento en HTML, con sus reglas: por aquí pasan ver, descargar, correo, ZIP y empresas. */
export const htmlDoc = (d: DocEval, tipo: TipoPdf, idioma: IdiomaApt = 'es') => {
  if (tipo !== 'aptitud') return documentoEval(d);
  // Sin conclusión, el certificado salía firmado con el resultado en blanco («—»)
  if (!d.previa && !d.v.aptitud) throw new Error(`La evaluación ${d.f.codigo} no tiene conclusión de aptitud: no hay certificado que emitir. Reábrela y elige la aptitud.`);
  return documentoAptitud(d, idioma);
};

/** Abre la ventana antes de pedir los datos (si no, el navegador la bloquea), escribe el documento y lo pagina. */
export async function verPdf(obtener: () => Promise<DocEval>, tipo: TipoPdf = 'expediente', idioma: IdiomaApt = 'es') {
  const w = window.open('', '_blank');
  if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
  w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el PDF…</p>');
  try {
    const d = await obtener();
    w.document.open(); w.document.write(htmlDoc(d, tipo, idioma)); w.document.close();
    await esperarImagenes(w.document);
    paginar(w.document);
    activarDoc(w.document);
  } catch (e) { w.close(); throw e; }
}

const limpio = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]/g, '');
/** Apellido_Nombre_EVAL-AAAA-00001.pdf (ev_pdf_nombre del CRM); el certificado empieza con «Aptitud_». */
export const nombrePdf = (d: DocEval, tipo: TipoPdf) =>
  `${tipo === 'aptitud' ? 'Aptitud_' : ''}${[limpio(d.f.paciente.apellido), limpio(d.f.paciente.nombre)].filter(Boolean).join('_')}_${limpio(d.f.codigo || 'NUEVA')}.pdf`;

/** Bytes del PDF (correo, ZIP y descarga): el mismo documento repartido en hojas carta. */
export const bytesPdf = (d: DocEval, tipo: TipoPdf = 'expediente', idioma: IdiomaApt = 'es') => htmlABytes(htmlDoc(d, tipo, idioma), ...CARTA, undefined, paginar);

export async function descargarPdf(id: number, tipo: TipoPdf = 'expediente', idioma: IdiomaApt = 'es') {
  const d = await cargarDoc(id);
  guardar(new Blob([(await bytesPdf(d, tipo, idioma)) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombrePdf(d, tipo));
  void api(`${B}pdf_log`, { method: 'POST', body: JSON.stringify({ id, tipo }) }).catch(() => undefined);
  return nombrePac(d);
}
