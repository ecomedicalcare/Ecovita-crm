import type { FiltrosNotas, NotaFila } from '@ecovita/shared';
import { abrirMenu, confirmar, toast, type ItemMenu } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { claveLista, conPdf, enviar, lista, pdf, rutasNotas } from './api';

/** Acciones de la lista: anular con motivo, papelera (una, selección o el filtro con doble aviso). */
const aviso = (x: { msg: string; ids?: number[] }) => avisarPapelera(x.msg, 'nota', x.ids ?? []);
const fallo = (e: unknown) => { toast('error', (e as Error).message); return false; };

/** «Paciente: Ana Prueba, 42 años. »: antes de anular o borrar se lee de quién es. */
const quien = (n?: Partial<Pick<NotaFila, 'paciente'>>) => (n?.paciente ? `Paciente: ${[n.paciente.nombre, n.paciente.edad].filter(Boolean).join(', ')}. ` : '');

export async function anular(n: Pick<NotaFila, 'id' | 'codigo'> & Partial<Pick<NotaFila, 'paciente'>>) {
  const r = await confirmar({ title: `Anular la nota ${n.codigo}`, icon: 'warning', input: 'text', inputLabel: 'Motivo de la anulación',
    inputPlaceholder: 'Ej. error de transcripción, duplicada…', confirmButtonText: 'Anular',
    text: `${quien(n)}La nota seguirá visible con la marca «Anulada» y su motivo; no se borra del expediente.`,
    inputValidator: (v: string) => (!v?.trim() ? 'Escribe el motivo.' : undefined) });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('anular', { id: n.id, motivo: String(r.value).trim() })).msg); return true; } catch (e) { return fallo(e); }
}

export async function eliminar(ids: number[], n?: Pick<NotaFila, 'codigo'> & Partial<Pick<NotaFila, 'paciente'>>) {
  const r = await confirmar({ title: ids.length === 1 ? `¿Enviar ${n?.codigo ?? 'la nota'} a la papelera?` : `¿Enviar ${ids.length} notas a la papelera?`, icon: 'warning',
    text: `${quien(n)}${ids.length === 1 ? 'Sale del listado y queda guardada' : 'Salen del listado y quedan guardadas'} en la papelera.`, input: 'text', inputPlaceholder: 'Motivo (opcional)', confirmButtonText: 'Enviar a la papelera' });
  if (!r.isConfirmed) return false;
  try { aviso(await enviar('eliminar', { ids, motivo: String(r.value ?? '') })); return true; } catch (e) { return fallo(e); }
}

/** Cuenta las del filtro en ese momento y la API lo comprueba: la cifra en pantalla podía ser del filtro anterior. */
export async function eliminarTodo(f: FiltrosNotas, hayFiltro: boolean) {
  let total: number;
  try { total = (await lista(claveLista(f, 1))).total; } catch (e) { return fallo(e); }
  if (!total) { toast('warn', 'No hay notas con ese filtro.'); return false; }
  const r1 = await confirmar({ title: hayFiltro ? `¿Enviar a la papelera las ${total} notas del filtro?` : '¿Enviar todas las notas de evolución a la papelera?', icon: 'warning',
    html: hayFiltro ? 'Solo las del <b>filtro actual</b> (todas las páginas).' : 'Se enviarán <b>todas</b> las notas (borradores, firmadas y anuladas).', confirmButtonText: 'Continuar' });
  if (!r1.isConfirmed) return false;
  const r2 = await confirmar({ title: 'Confirmación final', icon: 'error', text: `Se enviarán ${total} nota${total === 1 ? '' : 's'} a la papelera.`, input: 'text', inputPlaceholder: 'Motivo (opcional)',
    confirmButtonText: 'Sí, enviar a la papelera' });
  if (!r2.isConfirmed) return false;
  try { aviso(await enviar('eliminar', { todo: true, total, filtros: f, motivo: String(r2.value ?? '') })); return true; } catch (e) { return fallo(e); }
}

/** Menú ⋯ de una nota: vista rápida, todas las del episodio, descargar el PDF, anular y papelera. */
export function menuFila(btn: HTMLElement, n: Pick<NotaFila, 'id' | 'codigo' | 'estado'> & Partial<Pick<NotaFila, 'origen' | 'evaluacion_id' | 'consulta_id' | 'paciente'>>, puedeEliminar: boolean, listo: () => void, rapida?: () => void, borrada = listo) {
  const items: ItemMenu[] = [
    rapida && { ico: 'panel-right', txt: 'Vista rápida', fn: rapida },
    rapida && { ico: 'files', txt: `Todas las notas de ${n.origen === 'consulta' ? 'esta consulta' : 'esta evaluación'}`, href: rutasNotas.episodio(n as NotaFila) },
    conPdf(n) && { ico: 'download', txt: 'Descargar PDF', fn: () => pdf(n.id, true) },
    puedeEliminar && (!!rapida || conPdf(n)) && '-',
    puedeEliminar && n.estado === 'finalizado' && { ico: 'ban', txt: 'Anular nota…', fn: () => void anular(n).then((ok) => ok && listo()) },
    puedeEliminar && { ico: 'trash-2', txt: 'Enviar a la papelera…', danger: true, fn: () => void eliminar([n.id], n).then((ok) => ok && borrada()) },
  ];
  abrirMenu(btn, items);
}
