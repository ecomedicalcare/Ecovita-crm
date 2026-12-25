import { zipSync } from 'fflate';
import type { PdfCtxPacs, ValidarPacs } from '@ecovita/shared';
import { api } from '@/lib/api';
import { activarDoc } from '@/lib/ventanaDoc';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA } from '../../evaluaciones/pdf/hoja';
import { esperarImagenes, paginar } from '../../evaluaciones/pdf/paginar';
import { documentoPacs } from './documento';
import { nombrePdf } from './archivo';

/**
 * Lo que descarga el paciente desde la validación, sin sesión: el mismo PDF del informe (solo firmado y vigente) y las
 * imágenes del estudio en un ZIP. Todo pasa por /api/publico/pacs y con el pase del paciente (qr-1, fecha de nacimiento).
 */
export interface AccesoPacs { token: string; pase: string }
const q = (a: AccesoPacs) => `/api/publico/pacs?token=${encodeURIComponent(a.token)}&pase=${encodeURIComponent(a.pase)}`;
export const urlImagen = (a: AccesoPacs, id: number, dl = false) => `${q(a)}&img=${id}${dl ? '&dl=1' : ''}`;
const ctx = (a: AccesoPacs) => api<PdfCtxPacs>(`${q(a)}&doc=1`, { cache: 'no-store' });

export async function verPdfPublico(w: Window, t: AccesoPacs) {
  try {
    const c = await ctx(t);
    w.document.open(); w.document.write(documentoPacs({ ctx: c, previa: false })); w.document.close();
    await esperarImagenes(w.document); paginar(w.document); activarDoc(w.document);
  } catch (e) { w.close(); throw e; }
}
export async function descargarPdfPublico(t: AccesoPacs) {
  const c = await ctx(t);
  guardar(new Blob([(await htmlABytes(documentoPacs({ ctx: c, previa: false }), ...CARTA, undefined, paginar)) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombrePdf(c));
}
const limpio = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_|_$/g, '');
/** Imagenes_NUM_Nombre.zip con imagen_1.jpg, imagen_2.png… (las de la lista, sin los collages, como el CRM). */
export async function zipImagenes(t: AccesoPacs, v: ValidarPacs) {
  const fotos = v.imagenes.filter((i) => !i.collage), arch: Record<string, Uint8Array> = {};
  for (const [n, i] of fotos.entries()) {
    const r = await fetch(urlImagen(t, i.id), { cache: 'no-store' });
    if (!r.ok) continue;
    const ext = (i.nombre.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    arch[`imagen_${n + 1}.${ext}`] = new Uint8Array(await r.arrayBuffer());
  }
  if (!Object.keys(arch).length) throw new Error('No se pudieron preparar las imágenes.');
  guardar(new Blob([zipSync(arch, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `Imagenes_${limpio(v.numero)}_${limpio(v.paciente.nombre)}.zip`);
}
