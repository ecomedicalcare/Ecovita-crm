import type { ArchivoPacs, DatosEnvioPacs, PdfCtxPacs, TextosInforme } from '@ecovita/shared';
import { api, apiBlob } from '@/lib/api';
import { activarDoc } from '@/lib/ventanaDoc';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA } from '../../evaluaciones/pdf/hoja';
import { esperarImagenes, paginar } from '../../evaluaciones/pdf/paginar';
import * as papi from '../api';
import { documentoPacs, type DocPacs } from './documento';

/**
 * El PDF del informe fuera de la pantalla: ver o imprimir (ventana con «Imprimir o guardar como PDF»),
 * descargar (los mismos bytes, paginados en carta), la hoja de imágenes de un collage con membrete y el documento de la
 * vista previa con lo escrito en el editor (sin guardar). Cada salida queda en la bitácora.
 */
const B = '/api/pacs/';
export const ctxPdf = (id: number, medico = 0) => api<PdfCtxPacs>(`${B}pdf_ctx?id=${id}${medico ? `&medico=${medico}` : ''}`, { cache: 'no-store' });
const bitacora = (id: number, modo: string) => void api(`${B}pdf_log`, { method: 'POST', body: JSON.stringify({ estudio_id: id, modo }) }).catch(() => undefined);
const limpio = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]/g, '');
/** Apellido_Nombre_ECO-2026-000001.pdf (pacs_pdf_nombre); la hoja de imágenes termina en _imagenes. */
export const nombrePdf = (c: PdfCtxPacs, imagenes = false) =>
  `${[limpio(c.paciente.apellido), limpio(c.paciente.nombre)].filter(Boolean).join('_')}_${limpio(c.estudio.numero)}${imagenes ? '_imagenes' : ''}.pdf`;

/** Abre la ventana antes de pedir los datos (si no, el navegador la bloquea), escribe el documento y lo reparte en hojas. */
async function enVentana(w: Window, obtener: () => Promise<DocPacs>, imprimir = false) {
  try {
    const d = await obtener();
    w.document.open(); w.document.write(documentoPacs(d)); w.document.close();
    await esperarImagenes(w.document);
    paginar(w.document);
    activarDoc(w.document, { imprimir });
  } catch (e) { w.close(); throw e; }
}

export async function verPdf(w: Window, id: number, imprimir = false) {
  await enVentana(w, async () => ({ ctx: await ctxPdf(id), previa: false }), imprimir);
  bitacora(id, imprimir ? 'imprimir' : 'ver');
}
/** Bytes del PDF de un informe (adjunto del correo, ZIP y descarga): el mismo documento, repartido en carta. */
export async function bytesPdf(id: number) {
  const c = await ctxPdf(id);
  return { bytes: await htmlABytes(documentoPacs({ ctx: c, previa: false }), ...CARTA, undefined, paginar, undefined,
    c.qr ? `ecognia-pacs:${c.qr}` : undefined), nombre: nombrePdf(c) };
}
export async function descargarPdf(id: number) {
  const { bytes, nombre } = await bytesPdf(id);
  guardar(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombre);
  bitacora(id, 'descargar');
}
/**
 * map-6b (Carlos, 31-dic-2026): los informes firmados del paciente en el mismo día (p. ej. Doppler arterial y venoso,
 * cada uno con su mapa) en un solo PDF, en el orden del envío. Cada informe es el mismo de siempre, con su QR.
 */
export async function descargarDia(id: number) {
  const ids = (await api<DatosEnvioPacs>(`${B}envio?id=${id}`, { cache: 'no-store' })).estudios.map((e) => e.id);
  if (ids.length < 2) return descargarPdf(id);
  const { PDFDocument } = await import('pdf-lib');
  const unido = await PDFDocument.create();
  let nombre = '';
  for (const x of ids) {
    const r = await bytesPdf(x), doc = await PDFDocument.load(r.bytes);
    for (const pag of await unido.copyPages(doc, doc.getPageIndices())) unido.addPage(pag);
    nombre ||= r.nombre.replace(/_[^_]+\.pdf$/, `_informes_${new Date().toISOString().slice(0, 10)}.pdf`);
    bitacora(x, 'descargar');
  }
  guardar(new Blob([(await unido.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombre);
  return ids.length;
}
/** ZIP con los PDF de los informes firmados elegidos (generar_zip_pacs del CRM), de a uno para no agotar la memoria. */
export async function zipInformes(ids: number[], avance?: (n: number) => void) {
  const { zipSync } = await import('fflate');
  const arch: Record<string, Uint8Array> = {};
  for (const [n, id] of ids.entries()) { const { bytes, nombre } = await bytesPdf(id); arch[arch[nombre] ? nombre.replace(/\.pdf$/, `_${id}.pdf`) : nombre] = bytes; avance?.(n + 1); }
  guardar(new Blob([zipSync(arch, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `Informes_PACS_${new Date().toISOString().slice(0, 10)}.zip`);
  void api(`${B}zip_log`, { method: 'POST', body: JSON.stringify({ n: ids.length }) }).catch(() => undefined);
}

/** Hoja de imágenes con membrete: el collage a su tamaño en carta, horizontal si es apaisado. */
export async function hojaImagenes(w: Window, id: number, a: ArchivoPacs) {
  let url = '';
  await enVentana(w, async () => {
    const [c, b] = await Promise.all([ctxPdf(id), apiBlob(papi.urlArchivo(a.id, 'ver'))]);
    url = URL.createObjectURL(b);
    return { ctx: c, previa: false, imagen: { url, ancho: a.ancho ?? 1, alto: a.alto ?? 1 } };
  }, true);
  window.setTimeout(() => url && URL.revokeObjectURL(url), 120_000);
  bitacora(id, 'imagenes');
}

/** Documento de la vista previa: el informe con lo que hay en el editor y el firmante elegido, marcado «VISTA PREVIA». */
export async function docVistaPrevia(id: number, textos: TextosInforme, medico: number | null) {
  const c = await ctxPdf(id, medico ?? 0);
  const inf = c.informe ?? { estado: 'borrador' as const, version: 1, firmado: null, ...textos };
  return documentoPacs({ ctx: { ...c, informe: { ...inf, ...textos } }, previa: true });
}
