import type { OpcionesDocs } from '@ecovita/shared';
import { abrirMenu, confirmar, toast } from '@/kit';
import { api } from '@/lib/api';
import type { DatosEnvio } from '@ecovita/shared';
import { enviar } from './api';
import { abrirEnvio, verPdf } from './envio/util';
import { abrirTicket } from './pdf/recibo';
import { copiarTexto } from '@/lib/portapapeles';

/** Acciones de un documento (Acc de indicaciones.js): ver PDF, editar, repetir con fecha de hoy, anular y papelera. */
export interface DocRef { id: number; numero: string; estado: string }
const err = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo completar la acción.');

export async function anular(d: DocRef) {
  const r = await confirmar({ icon: 'warning', title: `¿Anular ${d.numero}?`, html: 'El documento queda <b>sin validez médica</b> (el QR lo indicará). No se borra: sigue en el expediente.',
    input: 'text', inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Sí, anular', confirmButtonColor: '#dc2626' });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('anular', { id: d.id, motivo: r.value ?? '' })).msg); return true; } catch (e) { err(e); return false; }
}

export async function aPapelera(ids: number[], etiqueta: string) {
  const r = await confirmar({ icon: 'warning', title: ids.length > 1 ? `¿Mover ${ids.length} documentos a la papelera?` : `¿Mover ${etiqueta} a la papelera?`,
    text: 'Se puede restaurar desde la papelera.', input: 'text', inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Mover a la papelera', confirmButtonColor: '#dc2626' });
  if (!r.isConfirmed) return false;
  try {
    const x = await enviar<{ msg: string; ids: number[] }>('papelera', { ids, motivo: r.value ?? '' });
    toast('ok', x.msg, { accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { ids: x.ids }).then((y) => toast('ok', y.msg)).catch(err) } });
    return true;
  } catch (e) { err(e); return false; }
}

export async function repetir(d: DocRef) {
  try { const r = await enviar<{ msg: string; doc: { id: number } }>('repetir', { id: d.id }); toast('ok', r.msg, { accion: { txt: 'Ver PDF', fn: () => verPdf([r.doc.id]) } }); }
  catch (e) { err(e); }
}

/** Copia el enlace de descarga del PDF (válido mientras el documento siga vigente). */
export async function copiarEnlace(id: number) {
  try { const j = await api<DatosEnvio>(`/api/docmed/envio_datos?id=${id}`, { cache: 'no-store' }); await copiarTexto(j.enlace); toast('ok', 'Enlace de descarga copiado. Funciona mientras el documento esté vigente.'); }
  catch (e) { err(e); }
}

/** Menú ⋯ de una fila o tarjeta. */
export function menuDoc(b: HTMLElement, d: DocRef, op: OpcionesDocs, editar: (id: number) => void, verPaciente?: () => void) {
  const viva = d.estado !== 'anulada';
  abrirMenu(b, [
    op.perm.imprimir && { ico: 'file-text', txt: 'Ver / imprimir PDF', fn: () => verPdf([d.id]) },
    op.perm.imprimir && viva && { ico: 'send', txt: 'Enviar al paciente…', fn: () => abrirEnvio(d.id) },
    op.perm.imprimir && { ico: 'qr-code', txt: 'Ticket de acceso al portal', fn: () => void abrirTicket('indicacion', d.id) },
    op.perm.imprimir && { ico: 'link', txt: 'Copiar enlace de descarga', fn: () => void copiarEnlace(d.id) },
    op.perm.editar && viva && { ico: 'pencil', txt: 'Editar', fn: () => editar(d.id) },
    op.perm.crear && { ico: 'copy-plus', txt: 'Repetir con la fecha de hoy', fn: () => void repetir(d) },
    verPaciente && { ico: 'folder-heart', txt: 'Expediente del paciente', fn: verPaciente },
    op.perm.eliminar && '-',
    op.perm.eliminar && viva && { ico: 'ban', txt: 'Anular', fn: () => void anular(d) },
    op.perm.eliminar && { ico: 'trash-2', txt: 'Mover a la papelera', danger: true, fn: () => void aPapelera([d.id], d.numero) },
  ]);
}
