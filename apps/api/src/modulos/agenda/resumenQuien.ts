import { CANALES_CITA, type CanalCita, type ResumenAgenda } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { puede, type Quien } from './comun';

/**
 * Quién agenda (Carlos, 30-dic-2026): las citas del período por canal (personal, Conversaciones, Eco, reserva en línea,
 * recepcionista en línea, repeticiones, jornadas, punto de venta) y por la persona que las creó. Lo de cada persona
 * solo lo ve quien tiene «Ver estadísticas» (o superadmin): es un dato del trabajo de cada empleado.
 */
const V = 'c.deleted_at IS NULL AND c.fecha >= :d::date AND c.fecha < :h::date + 1';

export async function quienAgenda(d: string, h: string, wm: string, medico: number, q?: Quien): Promise<ResumenAgenda['quien']> {
  const p = { d, h, m: medico };
  const canales = await sel<{ canal: string; n: number }>(`SELECT c.canal, count(*)::int AS n FROM agenda.citas c WHERE ${V}${wm} GROUP BY 1 ORDER BY 2 DESC`, p);
  const verPersonas = !q || puede(q, 'puede_ver_estadisticas');
  const personas = verPersonas
    ? await sel<{ id: number; nombre: string; rol: string; n: number }>(`SELECT u.id::int, coalesce(nullif(trim(u.nombre), ''), u.usuario) AS nombre, u.rol, count(*)::int AS n
        FROM agenda.citas c JOIN seguridad.usuarios u ON u.id = c.creado_por WHERE ${V}${wm} GROUP BY u.id, u.nombre, u.usuario, u.rol ORDER BY n DESC, nombre LIMIT 12`, p)
    : null;
  return {
    canales: canales.filter((c): c is { canal: CanalCita; n: number } => c.canal in CANALES_CITA),
    personas,
  };
}
