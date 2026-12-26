import type { PdfDoc } from '@ecovita/shared';
import { api } from '@/lib/api';
import { guardar, pdfBytes } from './bytes';

/**
 * Descarga masiva en ZIP: un PDF por documento con el diseño de siempre, nombrado
 * Nombre_Apellido_IM_NUMERO_AAAAMMDD.pdf, más _manifiesto.txt y, si algo falló, _errores.txt. Máximo 200.
 */
export interface AvanceZip { hechos: number; total: number; actual: string }
const limpio = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
const dos = (n: number) => String(n).padStart(2, '0');

export async function zipDocs(ids: number[], centro: string, avance: (a: AvanceZip) => void, cancelado: () => boolean): Promise<{ ok: number; errores: string[] } | null> {
  const { zipSync, strToU8 } = await import('fflate');
  const n = new Date(), ymd = `${n.getFullYear()}${dos(n.getMonth() + 1)}${dos(n.getDate())}`;
  const archivos: Record<string, Uint8Array> = {};
  const errores: string[] = [], man: string[] = [];
  const lista = ids.slice(0, 200);
  for (const [i, id] of lista.entries()) {
    if (cancelado()) return null;
    try {
      const d = await api<PdfDoc>(`/api/docmed/pdf?id=${id}&contar=0`, { cache: 'no-store' });
      avance({ hechos: i, total: lista.length, actual: `${d.numero} · ${d.paciente.nombre}` });
      const pac = limpio(d.paciente.nombre.split(/\s+/).slice(0, 2).join('_'));
      let nombre = `${pac ? `${pac}_` : ''}IM_${limpio(d.numero) || id}_${ymd}.pdf`;
      while (archivos[nombre]) nombre = nombre.replace(/\.pdf$/, '_b.pdf');
      archivos[nombre] = await pdfBytes([d]);
      man.push(`${d.numero} — ${d.paciente.nombre} — ${d.fecha_emision}`);
    } catch (e) { errores.push(`ID ${id}: ${(e as Error).message}`); }
  }
  avance({ hechos: lista.length, total: lista.length, actual: '' });
  const ok = man.length;
  if (!ok) return { ok, errores };
  archivos['_manifiesto.txt'] = strToU8([`${centro.toUpperCase()} — Indicaciones Médicas`, 'Exportación masiva ZIP',
    `Generado: ${dos(n.getDate())}/${dos(n.getMonth() + 1)}/${n.getFullYear()} ${dos(n.getHours())}:${dos(n.getMinutes())}:${dos(n.getSeconds())}`,
    `Total indicaciones: ${ok}`, '-'.repeat(40), ...man].join('\n'));
  if (errores.length) archivos['_errores.txt'] = strToU8(errores.join('\n'));
  guardar(new Blob([zipSync(archivos, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `${location.pathname.startsWith('/ordenes') ? 'Ordenes' : 'Recetas'}_Masivo_${ymd}_${dos(n.getHours())}${dos(n.getMinutes())}.zip`);
  void api('/api/docmed/zip', { method: 'POST', body: JSON.stringify({ n: ok }) }).catch(() => undefined);
  return { ok, errores };
}
