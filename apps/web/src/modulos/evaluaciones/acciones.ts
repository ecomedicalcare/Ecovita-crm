import type { EvalFila, OpcionesEval } from '@ecovita/shared';
import { abrirMenu, confirmar, nf, toast } from '@/kit';
import { abrir, crm, enviar, type FiltrosEval } from './api';
import { seEdita, urlConsentimiento } from './util';
import { itemsPdf } from './pdf/acciones';
import { pedirEnvio } from './envios/estado';

/** Acciones de la lista (Sel y Lista.menuFila de evaluacion_medica.js): papelera (uno, selección, todo el filtro) y menú ⋯. */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ROJO = '#dc2626';
const papeleraToast = (msg: string, papelera: boolean) =>
  toast('ok', msg); // la papelera nueva (plan-papelera.md) pondrá aquí «Ver papelera»

export async function eliminarUno(e: { id: number; codigo: string }, papelera: boolean) {
  const r = await confirmar({ title: '¿Eliminar evaluación?', html: `La evaluación <b>${esc(e.codigo || `#${e.id}`)}</b> se enviará a la papelera. Podrás restaurarla desde allí.`,
    icon: 'warning', confirmButtonText: 'Sí, eliminar', confirmButtonColor: ROJO });
  if (!r.isConfirmed) return false;
  try { await enviar('eliminar', { id: e.id }); papeleraToast('Evaluación enviada a la papelera', papelera); return true; }
  catch (x) { toast('error', (x as Error).message); return false; }
}

export async function eliminarSeleccion(ids: number[]) {
  if (!ids.length) return false;
  if (ids.length > 100) { toast('warn', 'Máximo 100 evaluaciones por operación. Quita algunas de la selección.'); return false; }
  const r = await confirmar({ title: `¿Eliminar ${nf(ids.length)} evaluación(es)?`, text: 'Se enviarán a la papelera.', icon: 'warning', confirmButtonText: 'Sí, eliminar', confirmButtonColor: ROJO });
  if (!r.isConfirmed) return false;
  try { const d = await enviar('eliminar_masivo', { ids }); toast('ok', `${nf(d.eliminados ?? ids.length)} evaluación(es) enviadas a la papelera`); return true; }
  catch (x) { toast('error', (x as Error).message); return false; }
}

export async function eliminarTodo(f: FiltrosEval, total: number) {
  if (!total) { toast('info', 'No hay evaluaciones en este listado.'); return false; }
  const r = await confirmar({ title: '¿Eliminar TODAS las evaluaciones del listado?', icon: 'error',
    html: `Son <b>${nf(total)}</b>: solo las de la pestaña y los filtros actuales. Se enviarán a la papelera.<br><b>Revisa los filtros antes de confirmar.</b>`,
    confirmButtonText: 'Sí, eliminar todo', confirmButtonColor: ROJO });
  if (!r.isConfirmed) return false;
  try { const d = await enviar('eliminar_todo', { ...f }); toast('ok', `${nf(d.eliminados ?? 0)} evaluación(es) enviadas a la papelera`); return true; }
  catch (x) { toast('error', (x as Error).message); return false; }
}

/** Menú ⋯ de una fila: historia, ver, editar, PDF, correo, consentimiento, nota de evolución y eliminar. */
export function menuFila(btn: HTMLElement, e: EvalFila, op: OpcionesEval, historia: () => void, borrado: () => void) {
  const fin = e.estado === 'finalizado', cons = urlConsentimiento(e, e.paciente.id, op);
  abrirMenu(btn, [
    { ico: 'history', txt: 'Historia del paciente', fn: historia },
    { ico: 'eye', txt: 'Ver evaluación', href: crm.ver(e.id) },
    op.perm.crear && seEdita(e.estado) && { ico: 'pencil', txt: 'Editar', href: crm.editar(e.id) },
    fin && '-',
    ...(fin ? itemsPdf(e.id) : []),
    fin && { ico: 'send', txt: 'Enviar (correo o WhatsApp)', fn: () => pedirEnvio({ tipo: 'paciente', id: e.id }) },
    // qr-2a (V5): el ticket de acceso al portal con los documentos de la visita
    e.estado !== 'anulado' && { ico: 'qr-code', txt: 'Ticket de acceso al portal', fn: () => void import('../docmed/pdf/recibo').then((m) => m.abrirTicket('evaluacion', e.id)) },
    fin && '-',
    fin && !!cons && { ico: 'clipboard-list', txt: e.doc_id ? 'Ver consentimiento' : 'Consentimiento informado', href: cons },
    fin && { ico: 'notebook-pen', txt: e.tiene_evolucion ? 'Notas de evolución' : 'Nueva nota de evolución', href: crm.notas(e.id) },
    op.perm.eliminar && '-',
    op.perm.eliminar && { ico: 'trash-2', txt: 'Eliminar', danger: true, fn: () => void eliminarUno(e, op.perm.papelera).then((ok) => ok && borrado()) },
  ]);
}
