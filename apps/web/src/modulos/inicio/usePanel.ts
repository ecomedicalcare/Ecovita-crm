import { useCallback, useState } from 'react';
import { PERFILES_DASH, seccionOtorgada, type DatosDash, type SeccionDash } from '@ecovita/shared';
import { FILTRO_PANEL0, FRESCO_PANEL_MS, clavePanel, traerPanel, type FiltroPanel } from './datos';
import { useConsulta, useVista } from '@/lib/consulta';

/**
 * Estado del panel (dash-3): rango (se recuerda mientras dure la sesión), «Ver como» (solo si el usuario
 * tiene `puede_dashboard_ver_como`; la API lo vuelve a revisar), modo privado (por equipo, apagado por defecto) y la
 * consulta a /api/dashboard/datos. Mientras llega el período nuevo se sigue viendo el anterior (sin parpadeo) y se
 * refresca solo cada 2 minutos si la pestaña está visible.
 */
export type { FiltroPanel } from './datos';
const CLAVE_PRIVADO = 'ecognia:dash:privado', CLAVE_AUTO = 'ecognia:dash:auto';
const leerPrivado = () => { try { return localStorage.getItem(CLAVE_PRIVADO) === '1'; } catch { return false; } };
/** «Actualizar solo» del menú ⋯: encendido por defecto, se recuerda en el equipo. */
const leerAuto = () => { try { return localStorage.getItem(CLAVE_AUTO) !== '0'; } catch { return true; } };

export function usePanel() {
  const [f, setF] = useVista<FiltroPanel>('dashboard', FILTRO_PANEL0);
  const [privado, setPrivado] = useState(leerPrivado), [auto, setAuto] = useState(leerAuto);
  const clave = clavePanel(f);
  const q = useConsulta<DatosDash>(clave, () => traerPanel(clave), { mantener: true, cadaMs: auto ? 120_000 : undefined, frescoMs: FRESCO_PANEL_MS });
  const alternarPrivado = useCallback(() => setPrivado((p) => {
    try { localStorage.setItem(CLAVE_PRIVADO, p ? '0' : '1'); } catch { /* sin almacenamiento: solo en esta pantalla */ }
    return !p;
  }), []);
  const alternarAuto = useCallback(() => setAuto((a) => {
    try { localStorage.setItem(CLAVE_AUTO, a ? '0' : '1'); } catch { /* sin almacenamiento */ }
    return !a;
  }), []);
  return { f, setF, privado, alternarPrivado, auto, alternarAuto, ...q };
}

/** Montos y nombres ocultos con el modo privado (para la pantalla de recepción con pacientes cerca). */
export const oculto = (privado: boolean, txt: string, tipo: 'monto' | 'nombre' = 'monto') => (privado ? (tipo === 'monto' ? 'RD$ ••••' : '••••') : txt);

/** Las secciones del perfil que el superadmin le otorgó (con-6): lo demás ni se enseña ni se puede agregar. */
export const seccionesDe = (d: DatosDash): SeccionDash[] => PERFILES_DASH[d.perfil.id].secciones.filter((s) => seccionOtorgada(s, d.otorgadas));

/** Orden de las secciones: lo que el usuario fijó en «Mi panel» y luego el resto del perfil, sin las ocultas. */
export const ordenDe = (d: DatosDash): SeccionDash[] => {
  const base = seccionesDe(d), o = d.mi_panel.orden.filter((s) => base.includes(s));
  return [...o, ...base.filter((s) => !o.includes(s))].filter((s) => !d.mi_panel.ocultas.includes(s));
};
