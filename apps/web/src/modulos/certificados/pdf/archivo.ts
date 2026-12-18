import type { PdfCert } from '@ecovita/shared';
import { api } from '@/lib/api';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { pdfDatos, pdfsDatos } from '../api';
import { nombreArchivo } from '../util';
import { documentoCert } from './hoja';
import { dibujarCert } from '../diseno/armar';
import { docCert } from '../diseno/documento';
import { escribirDoc } from '@/lib/ventanaDoc';

/**
 * El certificado fuera de la pantalla: vista imprimible (motor=html), descarga del PDF (download=1&filename=Nombre_Apellido),
 * bytes para el correo y la descarga masiva en ZIP (descarga_masiva_zip), todo con el mismo documento de certificados-pdf.php.
 */
const CARTA: [number, number] = [215.9, 279.4];
/** Bytes del PDF (descarga, correo y ZIP): con el diseño con el que se emitió (doc-2, F6) o el de siempre. */
export async function bytesCert(docs: PdfCert[]) {
  const c = docs.length === 1 ? docs[0]! : null;
  if (!c?.diseno) return htmlABytes(documentoCert(docs, false), ...CARTA, '/api/certificados/archivo');
  const d = await dibujarCert(c);
  return htmlABytes(d.html, d.ancho, d.alto, '/api/certificados/archivo');
}
const nombreDe = (c: PdfCert) => nombreArchivo(`${c.paciente.nombre}_${c.paciente.apellido}`) || `Certificado_${c.numero}`;

/** Abre la vista imprimible en otra pestaña (la ventana se abre antes de pedir los datos para que no la bloqueen). */
export async function verCert(ids: number[]) {
  const w = window.open('', '_blank');
  if (w) w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el certificado…</p>');
  try {
    const docs = ids.length === 1 ? [await pdfDatos(ids[0]!)] : await pdfsDatos(ids);
    if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
    escribirDoc(w, await docCert(docs));
  } catch (e) { w?.close(); throw e; }
}

export async function descargarCert(id: number) {
  const c = await pdfDatos(id);
  guardar(new Blob([(await bytesCert([c])) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `${nombreDe(c)}.pdf`);
}

export interface AvanceZip { hechos: number; total: number; actual: string }
const dos = (n: number) => String(n).padStart(2, '0');

/** ZIP: Nombre_Apellido_NUMERO.pdf por certificado, `_errores.txt` si algo falló, Certificados_AAAAMMDD_HHMM.zip. */
export async function zipCerts(ids: number[], avance: (a: AvanceZip) => void, cancelado: () => boolean): Promise<{ ok: number; errores: string[] } | null> {
  const { zipSync, strToU8 } = await import('fflate');
  const archivos: Record<string, Uint8Array> = {}, errores: string[] = [];
  const lista = ids.slice(0, 200);
  let ok = 0;
  for (const [i, id] of lista.entries()) {
    if (cancelado()) return null;
    try {
      const c = await pdfDatos(id);
      avance({ hechos: i, total: lista.length, actual: `${c.numero} · ${c.paciente.nombre} ${c.paciente.apellido}` });
      let n = `${nombreDe(c)}_${nombreArchivo(c.numero)}.pdf`;
      while (archivos[n]) n = n.replace(/\.pdf$/, '_b.pdf');
      archivos[n] = await bytesCert([c]); ok++;
    } catch (e) { errores.push(`ID ${id}: ${(e as Error).message}`); }
  }
  avance({ hechos: lista.length, total: lista.length, actual: '' });
  if (!ok) return { ok, errores };
  if (errores.length) archivos['_errores.txt'] = strToU8(errores.join('\n'));
  const d = new Date();
  guardar(new Blob([zipSync(archivos, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
    `Certificados_${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}.zip`);
  void api('/api/certificados/zip_log', { method: 'POST', body: JSON.stringify({ n: ok }) }).catch(() => undefined);
  return { ok, errores };
}
