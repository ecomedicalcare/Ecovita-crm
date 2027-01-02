import { HORA_OCUPADA_PAPELERA, type ClaveTipoPapelera, type RespuestaRestaurarPapelera } from '@ecovita/shared';
import { confirmar, toast, type TipoAviso } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { restaurar } from './api';

/**
 * El aviso de todo módulo al mandar algo a la papelera (pap-5): lo que pasó y «Deshacer». Deshace con la Papelera general, así
 * que las reglas son las mismas en los dos sitios: choques, sobrecupo y quién puede (quien borró, 24 h sin más permisos).
 */
const TANDA = 100; // lo que la API acepta por petición
const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo deshacer.');

export function avisarPapelera(msg: string, tipo: ClaveTipoPapelera, ids: number[], { aviso = 'ok', alVolver }: { aviso?: TipoAviso; alVolver?: () => void } = {}) {
  toast(aviso, msg, ids.length ? { ms: 9000, accion: { txt: 'Deshacer', fn: () => void deshacer(tipo, ids, alVolver) } } : {});
}

export async function deshacer(tipo: ClaveTipoPapelera, ids: number[], alVolver?: () => void) {
  const todos = ids.map((id) => ({ tipo, id }));
  try {
    const r = todos.length === 1 ? await uno(todos) : await varios(todos);
    if (!r) return;
    toast(r.aviso, r.msg);
    if (r.volvio) alVolver?.();
  } catch (e) { toast('error', mensaje(e)); }
}

type Elementos = { tipo: string; id: number }[];
interface Hecho { msg: string; aviso: TipoAviso; volvio: boolean }

/** Una cita cuya hora ya tomó otra solo vuelve como sobrecupo, y se pregunta antes (Carlos, 1-ene-2027). */
async function uno(x: Elementos): Promise<Hecho | null> {
  try { return { msg: (await restaurar(x)).msg, aviso: 'ok', volvio: true }; } catch (e) {
    if (!(e instanceof ErrorApi) || e.codigo !== HORA_OCUPADA_PAPELERA) throw e;
    const c = await confirmar({ title: '¿Devolverla como sobrecupo?', text: `${e.message} Quedarán dos citas a la misma hora.`, icon: 'question', confirmButtonText: 'Devolver como sobrecupo' });
    return c.isConfirmed ? { msg: (await restaurar(x, true)).msg, aviso: 'ok', volvio: true } : null;
  }
}

async function varios(todos: Elementos): Promise<Hecho> {
  const partes: RespuestaRestaurarPapelera[] = [];
  for (let i = 0; i < todos.length; i += TANDA) {
    const tanda = todos.slice(i, i + TANDA);
    try { partes.push(await restaurar(tanda)); } catch (e) {
      // La última tanda puede ser de uno solo, y ahí el motivo llega como error
      const suelto = tanda.length === 1 && e instanceof ErrorApi && !!e.codigo;
      if (!suelto && !partes.length) throw e;
      // Lo demás (sin red) corta: se dice cuántos ya volvieron y cuántos siguen en la Papelera
      partes.push({ ok: false, restaurados: [], fallidos: (suelto ? tanda : todos.slice(i)).map((x) => ({ ...x, titulo: null, motivo: mensaje(e), sobrecupo: false })), msg: '' });
      if (!suelto) break;
    }
  }
  const fallidos = partes.flatMap((p) => p.fallidos), n = todos.length - fallidos.length;
  if (!fallidos.length) return { msg: partes.length === 1 ? partes[0]!.msg : `${n} elementos restaurados.`, aviso: 'ok', volvio: true };
  return {
    msg: `${n ? `${n === 1 ? 'Volvió 1' : `Volvieron ${n}`}. ` : ''}${fallidos.length === 1 ? '1 sigue' : `${fallidos.length} siguen`} en la Papelera: ${fallidos[0]!.motivo}`,
    aviso: 'warn', volvio: n > 0,
  };
}
