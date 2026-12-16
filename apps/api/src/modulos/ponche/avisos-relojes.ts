import type { AvisoPonche } from '@ecovita/shared';
import { sel } from '@/lib/pg';

/**
 * pon-3b (R7): un reloj en vivo (ADMS, eventos HTTP o API) que no habla en 2 horas mientras alguien de su sede está en su
 * turno sale en la campana. Uno por reloj y día: leído, no vuelve hasta mañana. Los de archivo no avisan: no hablan solos.
 */
export const HORAS_CALLADO = 2;
export interface RelojVivo { id: number; nombre: string; sucursal_id: number; ultima: string | null; creado: string }

/** `activas`: sedes con alguien en su turno ahora (null = alguien con turno sin sede fija, cuenta para todas). */
export function relojesCallados(relojes: RelojVivo[], activas: Set<number | null>, ahora: Date, hoy: string): AvisoPonche[] {
  const limite = ahora.getTime() - HORAS_CALLADO * 3600e3;
  return relojes.filter((r) => (activas.has(null) || activas.has(r.sucursal_id)) && Date.parse(r.ultima ?? r.creado) <= limite).map((r) => ({
    id: `ponche_reloj_${r.id}_${hoy}`, tipo: 'reloj', empleado_id: 0, nombre: r.nombre, fecha: hoy, entrada: '',
    llego: r.ultima, minutos: Math.floor((ahora.getTime() - Date.parse(r.ultima ?? r.creado)) / 60000),
  }));
}

export const relojesVivos = () => sel<RelojVivo>(`SELECT id::int, nombre, sucursal_id::int, ultima_conexion::text AS ultima, creado_en::text AS creado
  FROM nomina.relojes_ponche WHERE deleted_at IS NULL AND activo AND conexion IN ('adms', 'http', 'api')`);
