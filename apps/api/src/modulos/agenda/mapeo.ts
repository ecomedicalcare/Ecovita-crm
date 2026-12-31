import { emparejarMapeos, regionMapa, sistemaVascular, NOMBRE_SISTEMA, type Pareo, type RegionMapa } from '@ecovita/shared';
import { sel, type Cliente } from '@/lib/pg';
import { err } from './comun';

/**
 * map-6 (decisiones de Carlos del 31-dic-2026): en la cita, cada mapeo va con el Doppler de su región y sistema. Un mapeo
 * sin su Doppler no se agenda (no se puede hacer solo). No crea estudio propio: su mapa se abre en el estudio del Doppler.
 * map-6b: devuelve los pares (por índice de fila) para que el tiempo del mapeo se sume al de su Doppler.
 */
export async function exigirDopplerDelMapeo(filas: { item_id: number | null; estudio: string }[], c?: Cliente): Promise<Pareo[]> {
  const ids = filas.map((f) => f.item_id ?? 0).filter(Boolean);
  if (!ids.length) return [];
  const its = await sel<{ id: number; mapeo: string | null; doppler: string | null; sis: string | null }>(`SELECT id::int AS id, mapeo_region AS mapeo,
      CASE WHEN mapeo_region IS NULL THEN vascular_region END AS doppler, vascular_sistema AS sis FROM finanzas.items WHERE id IN (:ids)`, { ids }, c);
  const de = new Map(its.map((x) => [x.id, x]));
  const lineas = filas.flatMap((f, i) => { const x = f.item_id ? de.get(f.item_id) : undefined;
    return x && (x.mapeo || x.doppler) ? [{ id: i, mapeo: (x.mapeo as RegionMapa) ?? null, doppler: (x.doppler as RegionMapa) ?? null, sistema: sistemaVascular(x.sis) }] : []; });
  const r = emparejarMapeos(lineas), suelto = r.sueltos[0];
  if (suelto === undefined) return r.pares; // índices de las filas: { mapeo, doppler }
  const l = lineas.find((x) => x.id === suelto)!;
  throw err(`«${filas[suelto]!.estudio}» va con su Doppler${l.sistema ? ` ${NOMBRE_SISTEMA[l.sistema]}` : ''} de ${regionMapa(l.mapeo ?? '')?.t.toLowerCase() ?? 'la misma región'}: `
    + 'agrégalo a la cita o quita el mapeo. Si el Doppler ya está pero no lo reconoce, márcalo en Ítems › Estudio vascular.', 409, 'mapeo_sin_doppler');
}
