import { datosMapaZ, type DatosMapa } from '@ecovita/shared';
import { uno } from '@/lib/pg';

/** map-2b · el mapa vigente para la hoja impresa (y el correo, que lleva el mismo PDF). Null si no hay o no es válido. */
export async function mapaHoja(estudioId: number): Promise<{ datos: DatosMapa } | null> {
  const f = await uno<{ d: unknown }>(`SELECT datos AS d FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY version DESC LIMIT 1`, { e: estudioId });
  if (!f) return null;
  const v = datosMapaZ.safeParse(typeof f.d === 'string' ? JSON.parse(f.d) : f.d);
  return v.success ? { datos: v.data } : null;
}
