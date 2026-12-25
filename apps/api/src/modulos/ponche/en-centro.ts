import { sel } from '@/lib/pg';
import { ZONA, ahoraRD } from './comun';

/**
 * pon-4b (A12): en la Agenda, «En el centro desde las 8:05» bajo el médico que también es empleado y ya marcó su
 * entrada hoy (y no ha marcado la salida). Solo la hora de la primera entrada: nada de ubicación ni fotos.
 */
export async function enCentro(): Promise<{ medico_id: number; desde: string }[]> {
  const { fecha } = ahoraRD();
  return sel<{ medico_id: number; desde: string }>(`SELECT e.medico_id::int AS medico_id,
      to_char(min(m.hora) FILTER (WHERE m.tipo = 'entrada') AT TIME ZONE '${ZONA}', 'HH24:MI') AS desde
    FROM nomina.marcas m JOIN nomina.empleados e ON e.id = m.empleado_id
    WHERE e.medico_id IS NOT NULL AND e.deleted_at IS NULL AND (m.hora AT TIME ZONE '${ZONA}')::date = :f::date
      AND NOT EXISTS (SELECT 1 FROM nomina.marcas r WHERE r.reemplaza_id = m.id)
    GROUP BY e.medico_id
    HAVING (array_agg(m.tipo ORDER BY m.hora DESC))[1] <> 'salida' AND min(m.hora) FILTER (WHERE m.tipo = 'entrada') IS NOT NULL`, { f: fecha });
}
