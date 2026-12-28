import { CLAVES_RECORRIDO, type AnotarRecorrido, type ClaveRecorrido, type MisRecorridos } from '@ecovita/shared';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from '../api';

/**
 * eco-11 · Los recorridos de esta persona viven en la base. En el equipo solo queda lo que no se pudo anotar, con su número de
 * usuario para que no se le sume a otra, y lo de antes de eco-11, que no decía de quién era.
 */
const VIEJA = 'eco-recorridos', llaveDe = (uid: number) => `${VIEJA}.${uid}`;
const enEquipo = (llave: string): string[] => { try { const x: unknown = JSON.parse(localStorage.getItem(llave) ?? '[]'); return Array.isArray(x) ? x.filter((k): k is string => typeof k === 'string') : []; } catch { return []; } };
const refrescar = () => { for (const p of [api.CLAVE_RECORRIDOS, api.CLAVE_GLOBO, api.CLAVE_NOVEDADES, '/api/eco/admin/recorridos']) invalidar(p); };

export const useMisRecorridos = () => useConsulta<MisRecorridos>(api.CLAVE_RECORRIDOS, api.misRecorridos);

/** Lo que terminó en este equipo antes de contarse en su cuenta: se suma una vez y se borra de aquí. */
export async function sumarDeEquipo(uid: number) {
  const l = [...new Set([...enEquipo(llaveDe(uid)), ...enEquipo(VIEJA)])];
  if (!l.length) return;
  try {
    await api.anotarRecorrido({ de_equipo: l.slice(0, CLAVES_RECORRIDO.length) });
    for (const k of [llaveDe(uid), VIEJA]) localStorage.removeItem(k);
    refrescar();
  } catch { /* se intenta la próxima vez que entre */ }
}

/** Cuántas partes lleva vistas. Anotar no interrumpe a nadie: si falla el final, queda en el equipo y se suma después. */
export async function anotar(uid: number, clave: ClaveRecorrido, paso: number, total: number, fin: boolean) {
  try { await api.anotarRecorrido({ clave, paso, total, fin }); } catch {
    if (fin) try { localStorage.setItem(llaveDe(uid), JSON.stringify([...new Set([...enEquipo(llaveDe(uid)), clave])])); } catch { /* sin almacenamiento */ }
    return;
  }
  if (fin) refrescar();
}
export const opinar = (x: Extract<AnotarRecorrido, { sirvio: boolean }>) => api.anotarRecorrido(x).then(() => invalidar('/api/eco/admin/recorridos'));
