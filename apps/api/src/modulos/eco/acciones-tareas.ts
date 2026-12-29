import type { HechoEco, PedidoEco } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { eliminar, guardar } from '../tareas/escribir';
import { cuando, proponerla, type Cuerpo } from './acciones-comun';

/** eco-18 · Crear una tarea o varias de una vez, con las reglas y la bitácora de Tareas. */
type Varias = Extract<PedidoEco, { que: 'tareas_crear' }>;
type Nueva = Varias['tareas'][number];

/** Un segundo toque o un reintento de la red no crea otra igual. */
export async function crearTarea(q: Quien, x: Nueva, p: Peticion): Promise<number> {
  const ya = await uno<{ id: number }>(`SELECT id FROM agenda.tareas WHERE creado_por = :u AND titulo = :t AND fecha = :f AND hora IS NOT DISTINCT FROM (:h)::time AND paciente_id IS NOT DISTINCT FROM (:p)::bigint AND deleted_at IS NULL AND creado_en > now() - interval '1 minute' LIMIT 1`, { u: q.uid, t: x.titulo, f: x.fecha, h: x.hora, p: x.paciente });
  return ya ? Number(ya.id) : (await guardar(q, { titulo: x.titulo, fecha: x.fecha, hora: x.hora, ...(x.paciente ? { paciente_id: x.paciente } : {}) }, p)).tarea.id;
}

export function proponerTareas(p: Varias): Cuerpo {
  const t = p.tareas, a = t[0]!, una = t.length === 1;
  return proponerla({ pedido: p, titulo: una ? 'Crear esta tarea para ti' : `Crear estas ${t.length} tareas para ti`, filas: [...t.map((x, i) => ({ txt: una ? 'Tarea' : `Tarea ${i + 1}`, valor: x.titulo })), { txt: 'Cuándo', valor: cuando(a.fecha, a.hora) }] });
}

/** Las que la persona ya borró a mano se saltan: deshacer termina con las demás. */
export async function quitarTareas(q: Quien, ids: readonly number[], p: Peticion): Promise<void> {
  for (const id of ids) await eliminar(q, { id }, p).catch((e: unknown) => { if (!(e instanceof HttpError && e.status === 404)) throw e; });
}

/** Todas o ninguna: si una falla, se quitan las que ya se crearon. */
export async function hacerTareas(q: Quien, x: Varias, p: Peticion): Promise<HechoEco> {
  const ids: number[] = [];
  try { for (const t of x.tareas) ids.push(await crearTarea(q, t, p)); } catch (e) { await quitarTareas(q, [...new Set(ids)], p); throw e; }
  const a = x.tareas[0]!;
  return { texto: `Listo, ${ids.length === 1 ? 'la anoté' : `anoté las ${ids.length}`} en tus tareas. ${cuando(a.fecha, a.hora)}.`, accion: { tipo: 'ir', ruta: '/tareas', txt: 'Abrir Tareas' }, deshacer: { que: 'tareas_quitar', ids: [...new Set(ids)] } };
}
