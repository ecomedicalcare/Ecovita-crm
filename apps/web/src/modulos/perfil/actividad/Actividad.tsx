import type { ActividadPerfil } from '@ecovita/shared';
import { Apilado, Cargando } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { leerActividad } from '../api';
import { useBasePerfil } from '../base';
import { Historial } from './Historial';
import { Rendimiento } from './Rendimiento';

/** Pestaña Actividad (reestructurada): «Rendimiento» arriba y el historial con filtros y exportación abajo. */
export function Actividad() {
  const base = useBasePerfil();
  const a = useConsulta<ActividadPerfil>(`${base}/actividad`, () => leerActividad(base), { frescoMs: 60_000 }).datos;
  return (
    <Apilado>
      {a ? <Rendimiento a={a} /> : <Cargando n={3} />}
      <Historial />
    </Apilado>
  );
}
