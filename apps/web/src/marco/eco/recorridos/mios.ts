import type { AnotarRecorrido, ClaveRecorrido, MisRecorridos } from '@ecovita/shared';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from '../api';

/** eco-11 · Los recorridos de esta persona viven en la base; en el equipo solo queda lo que no se pudo anotar. */
const LLAVE = 'eco-recorridos';
const enEquipo = (): string[] => { try { const x: unknown = JSON.parse(localStorage.getItem(LLAVE) ?? '[]'); return Array.isArray(x) ? x.filter((k): k is string => typeof k === 'string') : []; } catch { return []; } };
const refrescar = () => { for (const p of [api.CLAVE_RECORRIDOS, api.CLAVE_GLOBO, '/api/eco/admin/recorridos']) invalidar(p); };

export const useMisRecorridos = () => useConsulta<MisRecorridos>(api.CLAVE_RECORRIDOS, api.misRecorridos);

/** Lo que terminó en este equipo antes de contarse en su cuenta: se suma una vez y se borra de aquí. */
export async function sumarDeEquipo() {
  const l = enEquipo();
  if (!l.length) return;
  try {
    await api.anotarRecorrido({ de_equipo: l.slice(0, 37) });
    localStorage.removeItem(LLAVE);
    refrescar();
  } catch { /* se intenta la próxima vez que entre */ }
}

/** Por dónde va. Anotar no interrumpe a nadie: si falla el final, queda en el equipo y se suma después. */
export async function anotar(clave: ClaveRecorrido, paso: number, total: number, fin: boolean) {
  try { await api.anotarRecorrido({ clave, paso, total, fin }); } catch {
    if (fin) try { localStorage.setItem(LLAVE, JSON.stringify([...new Set([...enEquipo(), clave])])); } catch { /* sin almacenamiento */ }
    return;
  }
  if (fin) refrescar();
}
export const opinar = (x: Extract<AnotarRecorrido, { sirvio: boolean }>) => api.anotarRecorrido(x).then(() => invalidar('/api/eco/admin/recorridos'));
