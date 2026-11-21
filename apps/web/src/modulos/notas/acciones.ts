import type { FiltrosNotas, NotaFila, OpcionesNotas } from '@ecovita/shared';
import { abrirMenu, confirmar, toast, type ItemMenu } from '@/kit';
import { abrir, conPdf, crm, enviar, rutasNotas } from './api';

/** Acciones de la lista (NotaEvol del CRM): anular con motivo, papelera (una, selección o el filtro con doble aviso). */
const fallo = (e: unknown) => { toast('error', (e as Error).message); return false; };

export async function anular(n: Pick<NotaFila, 'id' | 'codigo'>) {
  const r = await confirmar({ title: `Anular la nota ${n.codigo}`, icon: 'warning', input: 'text', inputLabel: 'Motivo de la anulación',
    inputPlaceholder: 'Ej. error de transcripción, duplicada…', confirmButtonText: 'Anular',
    html: 'La nota seguirá visible con la marca <b>ANULADA</b> y su motivo; no se borra del expediente.',
    inputValidator: (v: string) => (!v?.trim() ? 'Escribe el motivo.' : undefined) });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('anular', { id: n.id, motivo: String(r.value).trim() })).msg); return true; } catch (e) { return fallo(e); }
}

export async function eliminar(ids: number[], codigo?: string) {
  const r = await confirmar({ title: ids.length === 1 ? `¿Enviar ${codigo ?? 'la nota'} a la papelera?` : `¿Enviar ${ids.length} notas a la papelera?`, icon: 'warning',
    text: 'Podrán recuperarse desde la papelera.', input: 'text', inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Enviar a la papelera' });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('eliminar', { ids, motivo: String(r.value ?? '') })).msg); return true; } catch (e) { return fallo(e); }
}

export async function eliminarTodo(f: FiltrosNotas, total: number, hayFiltro: boolean) {
  if (!total) return false;
  const r1 = await confirmar({ title: hayFiltro ? `¿Enviar a la papelera las ${total} notas del filtro?` : '¿Enviar TODAS las notas de evolución a la papelera?', icon: 'warning',
    html: hayFiltro ? 'Solo las del <b>filtro actual</b> (todas las páginas).' : 'Se enviarán <b>todas</b> las notas (borradores, firmadas y anuladas).', confirmButtonText: 'Continuar' });
  if (!r1.isConfirmed) return false;
  const r2 = await confirmar({ title: 'Confirmación final', icon: 'error', text: `Esto afecta a ${total} nota(s). ¿Seguro?`, input: 'text', inputPlaceholder: 'Motivo (opcional)',
    confirmButtonText: 'Sí, enviar a la papelera' });
  if (!r2.isConfirmed) return false;
  try { toast('ok', (await enviar('eliminar', { todo: true, filtros: f, motivo: String(r2.value ?? '') })).msg); return true; } catch (e) { return fallo(e); }
}

/** Menú ⋯ de la fila (NotaEvolMenu): notas de la evaluación, PDF, anular y papelera. Reeditar ya no existe (F2: adenda). */
export function menuFila(btn: HTMLElement, n: NotaFila, op: OpcionesNotas, rapida: () => void, listo: () => void) {
  const items: ItemMenu[] = [
    { ico: 'panel-right', txt: 'Vista rápida', fn: rapida },
    { ico: 'files', txt: `Todas las notas de ${n.origen === 'consulta' ? 'esta consulta' : 'esta evaluación'}`, href: rutasNotas.episodio(n) },
    conPdf(n) && { ico: 'download', txt: 'Descargar PDF', fn: () => abrir(crm.pdf(n.legacy_id!, true)) },
    op.perm.eliminar && n.estado === 'finalizado' && '-',
    op.perm.eliminar && n.estado === 'finalizado' && { ico: 'ban', txt: 'Anular nota…', fn: () => void anular(n).then((ok) => ok && listo()) },
    op.perm.eliminar && { ico: 'trash-2', txt: 'Enviar a la papelera…', danger: true, fn: () => void eliminar([n.id], n.codigo).then((ok) => ok && listo()) },
  ];
  abrirMenu(btn, items);
}
