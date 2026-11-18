import { guardar } from '../../docmed/pdf/bytes';
import { enviar, pdfDatos } from '../api';
import { bytesDl } from './archivo';

/** ZIP de PDFs (generar_zip): Paciente_Tipo_AAAAMMDD.pdf por documento firmado (_1, _2 si se repite), `_errores.txt` si algo falló. */
export interface AvanceZip { hechos: number; total: number; actual: string }
const limpio = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
const dos = (n: number) => String(n).padStart(2, '0');

export async function zipDl(ids: number[], avance: (a: AvanceZip) => void, cancelado: () => boolean): Promise<{ ok: number; errores: string[] } | null> {
  const { zipSync, strToU8 } = await import('fflate');
  const archivos: Record<string, Uint8Array> = {}, errores: string[] = [], lista = ids.slice(0, 500);
  let ok = 0;
  for (const [i, id] of lista.entries()) {
    if (cancelado()) return null;
    try {
      const d = await pdfDatos(id);
      avance({ hechos: i, total: lista.length, actual: `${d.codigo} · ${d.paciente.nombre}` });
      const base = `${limpio(`${d.paciente.nombre}_${d.tipo_doc}`)}_${d.fecha.slice(0, 10).replace(/-/g, '')}`;
      let n = `${base}.pdf`;
      for (let k = 1; archivos[n]; k++) n = `${base}_${k}.pdf`;
      archivos[n] = await bytesDl(d); ok++;
    } catch (e) { errores.push(`ID ${id}: ${(e as Error).message}`); }
  }
  avance({ hechos: lista.length, total: lista.length, actual: '' });
  if (!ok) return { ok, errores };
  if (errores.length) archivos['_errores.txt'] = strToU8(errores.join('\n'));
  await enviar('zip_log', { n: ok }).catch(() => undefined);
  const d = new Date();
  guardar(new Blob([zipSync(archivos, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
    `documentos_legales_${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}${dos(d.getSeconds())}.zip`);
  return { ok, errores };
}
