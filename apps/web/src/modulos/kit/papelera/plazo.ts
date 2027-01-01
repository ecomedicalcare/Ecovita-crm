import type { Tono } from '@/components/ecognia/tonos';
import type { FilaPapelera } from './datos';

/** Cómo se lee el plazo de cada fila (plan §3 y §5): verde con tiempo, ámbar la última semana, rojo el último día. */
export function plazo(f: FilaPapelera): { texto: string; tono: 'ok' | 'aviso' | 'peligro' } {
  const tono = f.dias <= 1 ? 'peligro' : f.dias <= 7 ? 'aviso' : 'ok';
  const cuando = f.dias <= 1 ? 'mañana' : `${f.dias} días`;
  return { texto: f.protegido ? `Se archiva en ${cuando}` : cuando === 'mañana' ? 'Mañana' : cuando, tono };
}

export const TONO_PLAZO: Record<'ok' | 'aviso' | 'peligro', Tono> = { ok: 'neutro', aviso: 'aviso', peligro: 'peligro' };
