import type { RespuestaHcMasivo } from '@ecovita/shared';
import { documentoHc } from './pdf';

/**
 * Arma el ZIP en el navegador: un PDF por paciente (pdfmake), _manifiesto.txt y, si algo falló, _errores.txt
 * (como pacientes-pdf-masivo.php). Las librerías se cargan solo al usarlo, para no pesar en la lista.
 */
export interface Avance { hechos: number; total: number; actual: string }

const limpio = (s: string, n = 40) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, n);
const dos = (n: number) => String(n).padStart(2, '0');

export async function armarZip(d: RespuestaHcMasivo, avance: (a: Avance) => void, cancelado: () => boolean): Promise<{ blob: Blob; nombre: string; ok: number; errores: string[] } | null> {
  const [{ default: pdfMake }, vfsMod, { zipSync, strToU8 }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'), import('fflate')]);
  const m = vfsMod as unknown as { default?: unknown; vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> } };
  const vfs = (m.pdfMake?.vfs ?? m.vfs ?? m.default ?? m) as Record<string, string>;
  const n = new Date();
  const hoy = `${dos(n.getDate())}/${dos(n.getMonth() + 1)}/${n.getFullYear()}`;
  const ahora = `${hoy} ${dos(n.getHours() % 12 || 12)}:${dos(n.getMinutes())} ${n.getHours() < 12 ? 'a. m.' : 'p. m.'}`;
  const sello = `${n.getFullYear()}${dos(n.getMonth() + 1)}${dos(n.getDate())}`;
  const archivos: Record<string, Uint8Array> = {};
  const errores: string[] = [];
  let ok = 0;

  for (const [i, e] of d.expedientes.entries()) {
    if (cancelado()) return null;
    avance({ hechos: i, total: d.expedientes.length, actual: e.nombre });
    try {
      const doc = pdfMake.createPdf(documentoHc(e, d.centro, d.usuario, hoy, ahora), undefined, undefined, vfs);
      const buf = await new Promise<Uint8Array>((res) => doc.getBuffer((b) => res(new Uint8Array(b))));
      archivos[`HC_${limpio(e.expediente || String(e.hcId), 30)}_${limpio(e.nombre.split(' ').slice(-1)[0] ?? '', 12)}_${sello}.pdf`] = buf;
      ok++;
    } catch (err) {
      errores.push(`${e.nombre}: ${(err as Error).message}`);
    }
  }
  avance({ hechos: d.expedientes.length, total: d.expedientes.length, actual: '' });
  if (!ok) return { blob: new Blob(), nombre: '', ok, errores };

  const man = [
    `${d.centro.nombre} — Historias clínicas`, 'Exportación masiva ZIP', `Generado: ${ahora} por ${d.usuario}`,
    `Exportados: ${ok} | Sin HC: ${d.sinHc.length} | Errores: ${errores.length}`, '-'.repeat(45),
    ...d.expedientes.map((e) => `${e.expediente || 'Sin número'} — ${e.nombre}`),
    ...d.sinHc.map((s) => `Sin HC — ${s.nombre}`),
  ].join('\n');
  archivos['_manifiesto.txt'] = strToU8(man);
  if (errores.length) archivos['_errores.txt'] = strToU8(errores.join('\n'));
  const zip = zipSync(archivos, { level: 6 });
  return { blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), nombre: `HistoriasClinicas_${sello}_${dos(n.getHours())}${dos(n.getMinutes())}.zip`, ok, errores };
}
