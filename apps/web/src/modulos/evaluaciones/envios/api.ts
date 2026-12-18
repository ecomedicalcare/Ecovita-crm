import type { GrupoEmpresaEval, PreviaEmpresasEval } from '@ecovita/shared';
import { api } from '@/lib/api';
import { aBase64, guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { documentoAptitud } from '../pdf/aptitud';
import { cargarDoc, nombrePdf, type TipoPdf } from '../pdf/archivo';
import { CARTA, documentoEval } from '../pdf/hoja';
import { paginar } from '../pdf/paginar';
import type { DocEval } from '../pdf/tipos';

/**
 * Envíos de la evaluación (evaluacion-3 parte 2): el PDF que viaja por correo o en el ZIP es el mismo documento, dibujado
 * a una resolución algo menor (legible y liviano, para no pasar del tope de 18 MB por correo del CRM).
 */
const B = '/api/evaluaciones/';
const post = <T,>(accion: string, datos: unknown) => api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
const LIGERO = { escala: 1.5, jpeg: 0.8 };

export const pdfLigero = (d: DocEval, tipo: TipoPdf) => htmlABytes(tipo === 'aptitud' ? documentoAptitud(d) : documentoEval(d), ...CARTA, undefined, paginar, LIGERO);
const adj = (nombre: string, b: Uint8Array) => ({ nombre, b64: aBase64(b) });

export async function enviarCorreo(id: number, destino: string, docs: TipoPdf[], asunto: string, cuerpo: string) {
  const d = await cargarDoc(id);
  const adjuntos = [];
  for (const t of docs) adjuntos.push(adj(nombrePdf(d, t), await pdfLigero(d, t)));
  return post<{ ok: true; msg: string }>('enviar_correo', { id, destino, adjuntos, asunto, cuerpo });
}
/** doc-5c (C2): el texto con el que abre el modal (la plantilla publicada en Plantillas › Correos o el de siempre). */
export const claveTextoCorreo = (id: number) => `${B}texto_correo?id=${id}`;
export const leerTextoCorreo = (k: string) => api<{ asunto: string; cuerpo: string }>(k);
export const enviarWhatsapp = (id: number, destino: string) => post<{ ok: true; msg: string; abrir: string | null }>('enviar_whatsapp', { id, destino });

/** Origen de un lote: la selección o todo el filtro de la lista. */
export type OrigenLote = { ids: number[] } | { todo: true; f: Record<string, string | null> };
export interface AvanceLote { hechos: number; total: number; actual: string }
const dos = (n: number) => String(n).padStart(2, '0');
const sello = () => { const d = new Date(); return `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}`; };

async function zipDe(archivos: Record<string, Uint8Array>) {
  const { zipSync } = await import('fflate');
  return zipSync(archivos, { level: 6 });
}
const unico = (a: Record<string, Uint8Array>, n: string) => { let x = n; while (a[x]) x = x.replace(/\.pdf$/, '_b.pdf'); return x; };

/** ZIP de la selección (≤ 50) o del filtro (≤ 100): solo las firmadas, Apellido_Nombre_CODIGO.pdf, `_errores.txt` si algo falló. */
export async function zipLote(o: OrigenLote, avance: (a: AvanceLote) => void, cancelado: () => boolean) {
  const { ids, omitidas, tope } = await post<{ ids: number[]; omitidas: number; tope: boolean }>('zip_ids', o);
  if (!ids.length) throw new Error('No hay evaluaciones firmadas en lo elegido.');
  const archivos: Record<string, Uint8Array> = {}, errores: string[] = [];
  for (const [i, id] of ids.entries()) {
    if (cancelado()) return null;
    try {
      const d = await cargarDoc(id);
      avance({ hechos: i, total: ids.length, actual: `${d.f.codigo} · ${d.f.paciente.nombre} ${d.f.paciente.apellido}` });
      archivos[unico(archivos, nombrePdf(d, 'expediente'))] = await pdfLigero(d, 'expediente');
    } catch (e) { errores.push(`ID ${id}: ${(e as Error).message}`); }
  }
  avance({ hechos: ids.length, total: ids.length, actual: '' });
  const ok = Object.keys(archivos).length;
  if (!ok) throw new Error('No se pudo preparar ninguna evaluación.');
  if (errores.length) archivos['_errores.txt'] = new TextEncoder().encode(errores.join('\n'));
  const d = new Date();
  guardar(new Blob([(await zipDe(archivos)) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `Evaluaciones_${sello()}_${dos(d.getHours())}${dos(d.getMinutes())}.zip`);
  void post('zip_log', { n: ok }).catch(() => undefined);
  return { ok, errores: errores.length, omitidas, tope };
}

export const previaEmpresas = (o: OrigenLote) => post<PreviaEmpresasEval>('empresas_previa', o);

/** Envía a una empresa: cada evaluación con el documento que el paciente autorizó (o el expediente si se confirmó). */
export async function enviarEmpresa(g: GrupoEmpresaEval, para: string, plantilla: number, opc: { confirmo: boolean; copia: boolean; guardar: boolean; f: unknown },
  avance: (actual: string) => void) {
  const lista = g.evaluaciones.map((e) => ({ ...e, doc: e.doc ?? (opc.confirmo ? 'expediente' as const : null) })).filter((e) => e.doc);
  if (!lista.length) throw new Error('Ninguna evaluación de esta empresa tiene autorización para enviarse.');
  const archivos: Record<string, Uint8Array> = {};
  for (const e of lista) {
    avance(`${e.codigo} · ${e.paciente}`);
    const d = await cargarDoc(e.id);
    archivos[unico(archivos, nombrePdf(d, e.doc!))] = await pdfLigero(d, e.doc!);
  }
  const nombres = Object.keys(archivos);
  const adjunto = nombres.length === 1 ? adj(nombres[0]!, archivos[nombres[0]!]!)
    : adj(`Evaluaciones_${g.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_')}_${sello()}.zip`, await zipDe(archivos));
  return post<{ ok: true; msg: string }>('empresa_enviar', { empresa_id: g.empresa_id, para, plantilla_id: plantilla, ids: lista.map((e) => e.id), adjunto,
    confirmo: opc.confirmo, copia_admin: opc.copia, guardar_email: opc.guardar, f: opc.f });
}
