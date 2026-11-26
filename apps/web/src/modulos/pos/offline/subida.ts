import { api } from '@/lib/api';
import { cola, guardar, leer, quitarDeCola } from './db';
import { equipoLocal } from './equipo';
import type { VentaOffline } from './venta';

/**
 * Subir la cola de ventas sin conexión (pos-4): una por una, en orden, con la sesión de quien esté en el POS y el token del
 * equipo. Solo se borra de la cola lo que la API confirma (el UUID evita duplicados aunque se repita). Si se cae la red,
 * se detiene y sigue la próxima vez; lo que la API rechaza (número ajeno, cajero sin permiso…) queda «por revisar».
 */
export interface PorRevisar { uuid: string; numero: string; total: number; motivo: string; fecha: string }
let subiendo: Promise<{ subidas: number; revisar: number; sinRed: boolean }> | null = null;

export const porRevisar = async () => Object.values((await leer<Record<string, PorRevisar>>('revisar')) ?? {});

export function subirCola() {
  subiendo ??= (async () => {
    const e = await equipoLocal(), lista = e ? await cola<VentaOffline>() : [], rev = (await leer<Record<string, PorRevisar>>('revisar')) ?? {};
    let subidas = 0, sinRed = false;
    for (const v of lista) {
      try {
        await api('/api/ventas/pos_subir', { method: 'POST', body: JSON.stringify({ token: e!.token, venta: v }) });
        await quitarDeCola(v.uuid); delete rev[v.uuid]; subidas++;
      } catch (x) {
        const st = (x as { status?: number }).status ?? 0;
        if (st === 0 || st === 408 || st >= 500 || st === 401) { sinRed = true; break; } // se reintenta después
        rev[v.uuid] = { uuid: v.uuid, numero: v.numero, total: v.total, motivo: (x as Error).message, fecha: v.creado };
      }
    }
    await guardar('revisar', rev);
    return { subidas, revisar: Object.keys(rev).length, sinRed };
  })().finally(() => { subiendo = null; });
  return subiendo;
}
