import { useCallback, useState } from 'react';
import type { DatosDash, PerfilDash, RangoRep } from '@ecovita/shared';
import { api } from '@/lib/api';
import { useConsulta, useVista } from '@/lib/consulta';

/**
 * Estado del panel (dash-3): rango (se recuerda mientras dure la sesión, como el PHP), «Ver como» (solo si el usuario
 * tiene `puede_dashboard_ver_como`; la API lo vuelve a revisar), modo privado (por equipo, apagado por defecto) y la
 * consulta a /api/dashboard/datos. Mientras llega el período nuevo se sigue viendo el anterior (sin parpadeo) y se
 * refresca solo cada 2 minutos si la pestaña está visible, igual que «Auto-actualizar» del PHP.
 */
export interface FiltroPanel { rango: RangoRep; desde: string; hasta: string; vista: PerfilDash | ''; /** '0' = «Todas» en Mi consulta. */ mios?: '' | '0' }
const CLAVE_PRIVADO = 'ecognia:dash:privado';
const leerPrivado = () => { try { return localStorage.getItem(CLAVE_PRIVADO) === '1'; } catch { return false; } };

export function usePanel() {
  const [f, setF] = useVista<FiltroPanel>('dashboard', { rango: 'mes', desde: '', hasta: '', vista: '' });
  const [privado, setPrivado] = useState(leerPrivado);
  const qs = new URLSearchParams({ rango: f.rango });
  if (f.rango === 'custom') { qs.set('desde', f.desde); qs.set('hasta', f.hasta); }
  if (f.vista) qs.set('vista', f.vista);
  if (f.mios === '0') qs.set('mios', '0');
  const clave = `/api/dashboard/datos?${qs}`;
  const q = useConsulta<DatosDash>(clave, () => api<DatosDash>(clave, { cache: 'no-store' }), { mantener: true, cadaMs: 120_000, frescoMs: 30_000 });
  const alternarPrivado = useCallback(() => setPrivado((p) => {
    try { localStorage.setItem(CLAVE_PRIVADO, p ? '0' : '1'); } catch { /* sin almacenamiento: solo en esta pantalla */ }
    return !p;
  }), []);
  return { f, setF, privado, alternarPrivado, ...q };
}

/** Montos y nombres ocultos con el modo privado (para la pantalla de recepción con pacientes cerca). */
export const oculto = (privado: boolean, txt: string, tipo: 'monto' | 'nombre' = 'monto') => (privado ? (tipo === 'monto' ? 'RD$ ••••' : '••••') : txt);
