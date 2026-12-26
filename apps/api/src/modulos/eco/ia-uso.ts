import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { nombreEco } from './voz-ajustes';
import type { Quien } from '../agenda/comun';
import { INICIO_DIA, INICIO_MES } from './ia-ajustes';

/** eco-7 · Lo que gasta la IA de pago: se aparta antes de preguntar y se deja el costo real al contestar. */
interface Pedido { proveedor: string; modelo: string; costo: number; imagenes?: number }

/** Aparta el costo más alto posible, de una en una, para que varias a la vez no pasen del tope. Una imagen gasta del mes, pero no cuenta como pregunta. */
export async function apartar(q: Quien, x: Pedido, tope: { tope_mes: number; tope_dia: number }): Promise<number> {
  return tx(async (t) => {
    await ej(`SELECT pg_advisory_xact_lock(hashtext('eco_ia_uso'))`, {}, t);
    const u = await uno<{ mes: string; hoy: string }>(`SELECT coalesce(sum(costo_usd), 0) AS mes,
        count(*) FILTER (WHERE usuario_id = :uid AND imagenes = 0 AND creado_en >= ${INICIO_DIA} AND (estado <> 'fallo' OR costo_usd > 0)) AS hoy
      FROM sistema.eco_ia_uso WHERE creado_en >= ${INICIO_MES}`, { uid: q.uid }, t);
    if (!x.imagenes && Number(u?.hoy ?? 0) >= tope.tope_dia) throw new HttpError(429, `Ya hiciste tus ${tope.tope_dia} preguntas a la IA de hoy. Mañana puedes seguir; lo que ${await nombreEco()} sabe no tiene límite.`, 'ia_tope_dia');
    if (Number(u?.mes ?? 0) + x.costo > tope.tope_mes) throw new HttpError(429, `La IA llegó a su tope de este mes. Lo que ${await nombreEco()} sabe sigue sin límite.`, 'ia_tope_mes');
    const f = await uno<{ id: number }>('INSERT INTO sistema.eco_ia_uso (usuario_id, proveedor, modelo, costo_usd, imagenes) VALUES (:uid, :proveedor, :modelo, :costo, :imagenes) RETURNING id',
      { uid: q.uid, proveedor: x.proveedor, modelo: x.modelo, costo: x.costo, imagenes: x.imagenes ?? 0 }, t);
    return Number(f?.id);
  });
}

export const cerrar = (id: number, r: { entrada: number; salida: number; costo: number; busquedas: number }) =>
  ej(`UPDATE sistema.eco_ia_uso SET estado = 'hecho', entrada = :e, salida = :s, costo_usd = :c, busquedas = :b WHERE id = :id`, { id, e: r.entrada, s: r.salida, c: r.costo, b: r.busquedas });

/** El proveedor la rechazó sin contestar: no se cobra. En las demás fallas pudo cobrarse y se deja lo apartado. */
const SIN_COBRO = new Set(['ia_clave', 'ia_saldo', 'ia_cuota', 'ia_saturada']);
export const fallar = (id: number, e: unknown) =>
  ej(`UPDATE sistema.eco_ia_uso SET estado = 'fallo'${SIN_COBRO.has(e instanceof HttpError ? e.codigo ?? '' : '') ? ', costo_usd = 0' : ''} WHERE id = :id AND estado = 'reservado'`, { id }).catch(() => 0);
