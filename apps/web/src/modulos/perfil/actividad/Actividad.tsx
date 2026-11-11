import { useEffect, useState } from 'react';
import type { ActividadPerfil } from '@ecovita/shared';
import { leerActividad } from '../api';
import { Historial } from './Historial';
import { Rendimiento } from './Rendimiento';

/** Pestaña Actividad (reestructurada): «Rendimiento» arriba y el historial con filtros y exportación abajo. */
export function Actividad({ version }: { version: number }) {
  const [a, setA] = useState<ActividadPerfil | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    leerActividad(ctrl.signal).then(setA).catch(() => undefined);
    return () => ctrl.abort();
  }, [version]);
  return (
    <div className="eco-pf-pila">
      {a ? <Rendimiento a={a} /> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}
      <Historial version={version} />
    </div>
  );
}
