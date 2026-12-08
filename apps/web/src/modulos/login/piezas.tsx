import { useCallback, useRef, useState, type ReactNode } from 'react';
import type { AvisoAccesoDatos, DatosBoton, EstadoBoton, TipoAviso } from '@/components/ecognia/Acceso';

/**
 * Estado de las pantallas de acceso: aviso, botón principal e hilo neuronal. Las piezas con estilo están en
 * components/ecognia/Acceso.tsx (ronda id-5).
 */
export { AvisoAcceso, BotonAcceso, CampoAcceso as Campo } from '@/components/ecognia/Acceso';
export type { EstadoBoton, TipoAviso };
export type Aviso = AvisoAccesoDatos;
export const calma = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** Aviso de la tarjeta (window.AU.avisar / limpiarAviso). */
export function useAviso(inicial: Aviso | null = null) {
  const [aviso, setAviso] = useState<Aviso | null>(inicial);
  const avisar = useCallback((tipo: TipoAviso, msg: string) => setAviso((a) => ({ tipo, msg, n: (a?.n ?? 0) + 1, sacude: tipo === 'err' })), []);
  const limpiar = useCallback(() => setAviso(null), []);
  return { aviso, avisar, limpiar };
}
/** Estado del botón (btnEstado / btnMomento de login.js). */
export function useBoton(base: string) {
  const [estado, setEstado] = useState<DatosBoton>({ e: null, texto: base, n: 0 });
  const t = useRef(0);
  const poner = useCallback(
    (e: EstadoBoton, texto?: string) => {
      window.clearTimeout(t.current);
      setEstado((s) => ({ e, texto: texto ?? base, n: s.n + 1 }));
    },
    [base],
  );
  const momento = useCallback(
    (e: EstadoBoton, texto: string, ms: number) => {
      poner(e, texto);
      t.current = window.setTimeout(() => setEstado((s) => (s.e === 'is-loading' || s.e === 'is-ok' ? s : { e: null, texto: base, n: s.n + 1 })), ms);
    },
    [poner, base],
  );
  return { estado, poner, momento };
}
/** Estado del hilo neuronal: «rapido» al escribir, «error» si falla, «ok» al entrar. n cambia con cada error (vuelve a temblar). */
export interface EstadoHilo {
  e: 'rapido' | 'error' | 'ok' | null;
  n: number;
}
/** Hilo neuronal: latir('is-rapido', 1600) al escribir, 'is-error' con un error, 'is-ok' al entrar. */
export function useEcg() {
  const [estado, setEstado] = useState<EstadoHilo>({ e: null, n: 0 });
  const t = useRef(0);
  const latir = useCallback((e: 'is-rapido' | 'is-error' | 'is-ok' | null, ms?: number) => {
    const x = e ? (e.slice(3) as EstadoHilo['e']) : null;
    setEstado((s) => (s.e === x && x !== 'error' ? s : { e: x, n: s.n + 1 }));
    window.clearTimeout(t.current);
    if (x && ms) t.current = window.setTimeout(() => setEstado((s) => ({ e: null, n: s.n })), ms);
  }, []);
  return { estado, latir };
}

export const Trampa = ({ children }: { children: ReactNode }) => (
  <div className="sr-only" aria-hidden="true">
    {children}
  </div>
);
