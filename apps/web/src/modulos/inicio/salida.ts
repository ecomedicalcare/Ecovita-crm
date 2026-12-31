import type { DatosDash } from '@ecovita/shared';
import { toast } from '@/kit';
import { api } from '@/lib/api';
import { periodoDe } from './csv';

/**
 * Deja en la bitácora la salida del panel (CSV, instantánea o impresión) ANTES de entregarla (SIS-9, 31-dic-2026):
 * antes se anotaba después y en silencio; si no se puede anotar, se avisa y la salida sigue.
 */
export async function registrarSalida(d: DatosDash, tipo?: 'instantanea' | 'impresion') {
  const { desde, hasta } = periodoDe(d);
  try { await api('/api/dashboard/exportar', { method: 'POST', body: JSON.stringify({ desde, hasta, tipo }) }); }
  catch { toast('warn', 'No se pudo anotar en la bitácora; avísale al administrador.'); }
}
