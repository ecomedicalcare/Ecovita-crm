import { HORA_OCUPADA_PAPELERA } from '@ecovita/shared';
import { tx, uno, type Cliente } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { ordenesDeArs } from '../clinico/ordenes';
import { autorInv, consumirCita } from '../inventario/consumo';
import { sincronizarReclamo } from '../seguros/reclamos';
import { duraciones, err, exigir, log, puede, type Quien } from './comun';
import { SQL_DUR, SQL_MEDS, SQL_RECS, candadoDia, conflicto } from './disponibilidad';

/** Restaurar una cita: «Deshacer» de la Agenda y la Papelera general (pap-2). La misma fila vuelve tal cual. */
interface Hueco { inicio: string; dur: number; meds: number[]; recs: number[] }

/** Su hueco, solo si la cita todavía ocupa agenda (pendiente o confirmada, de hoy en adelante). */
async function huecoDe(id: number, c?: Cliente): Promise<Hueco | null> {
  const d = await duraciones();
  return (await uno<Hueco & Record<string, unknown>>(`SELECT to_char(c.fecha, 'YYYY-MM-DD HH24:MI:SS') AS inicio, (${SQL_DUR})::int AS dur, ${SQL_MEDS}::int[] AS meds, ${SQL_RECS}::int[] AS recs
    FROM agenda.citas c WHERE c.id = :id AND c.estado IN ('pendiente', 'confirmada') AND c.fecha > now()`, { id, extra: d.extra, glob: d.duracion }, c)) ?? null;
}

/** ¿Otra cita tomó su hora mientras estaba en la papelera? El texto lo dice; null si su hueco sigue libre. */
export async function horaTomada(id: number, c?: Cliente, hueco?: Hueco | null): Promise<string | null> {
  const h = hueco === undefined ? await huecoDe(id, c) : hueco;
  const x = h && (await conflicto(h.inicio, h.dur, h.meds, id, c, h.recs));
  // «2027-02-20 18:56» → 20/02/2027 18:56, como el resto de la pantalla
  return x ? `Su hora ya la tiene otra cita (${x.nombre}, ${x.fecha.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1')}).` : null;
}

/**
 * Sin revisar permisos: los revisa quien llama. `cuidarHora`: si otra cita tomó su hora, no vuelve. El reclamo a la ARS y las
 * órdenes que nacen de él vuelven en la misma transacción: o vuelve todo o nada. Devuelve lo que haya que avisar.
 */
export async function devolverCita(q: Quien, id: number, p: Peticion, cuidarHora = false, sobrecupo = false): Promise<string> {
  const r = await tx(async (c) => {
    const h = cuidarHora ? await huecoDe(id, c) : null;
    if (h) await candadoDia(c, h.inicio);
    const choque = h && (await horaTomada(id, c, h));
    if (choque) throw err(choque, 409, HORA_OCUPADA_PAPELERA);
    const x = await uno<{ estado: string }>('SELECT estado FROM agenda.citas WHERE id = :id AND deleted_at IS NOT NULL FOR UPDATE', { id }, c);
    if (!x) throw err('Esa cita no está en la papelera.', 404, 'no_encontrado');
    await volverDeLaPapelera('agenda.citas', id, c);
    if (x.estado !== 'completada') return { completada: false, aviso: '' };
    const rec = await sincronizarReclamo(c, id, q.uid); // fin-9a: su reclamo a la ARS
    await ordenesDeArs(c, id, q.uid); // fin-13c: y las órdenes de lo que la ARS cubre al 100 %, que se anularon al borrarla
    return { completada: true, aviso: rec?.aviso ?? '' };
  });
  await log(q, 'restaurar_cita', `Cita #${id} restaurada${sobrecupo ? ' como sobrecupo' : ''}`, p, id);
  if (!r.completada) return '';
  // flu-2 / H15b: vuelve a usar sus insumos. La cita ya volvió: si esto falla se avisa, no se da por perdido en silencio
  const insumos = await consumirCita(id, await autorInv(q.uid), p).then(() => '', (e) => {
    console.error('[agenda] insumos al restaurar la cita', id, (e as Error).message);
    return 'No se pudieron descontar sus insumos: revísalos en Inventario.';
  });
  return [r.aviso, insumos].filter(Boolean).join(' ');
}

export async function restaurarCita(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_citas'));
  const aviso = await devolverCita(q, Number(i.id) || 0, p);
  return { ok: true as const, msg: `Cita restaurada.${aviso ? ` ${aviso}` : ''}` };
}
