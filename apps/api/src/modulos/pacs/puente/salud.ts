import { alertasPuente, type AlertaPuente, type PuenteSalud } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { puede, type Quien } from '../comun';

/** pacs-d3d · los avisos del puente para la lista de PACS (solo para quien concilia la bandeja o configura PACS). */
export async function saludPuente(q: Quien): Promise<{ alertas: AlertaPuente[] }> {
  if (!puede(q, 'puede_editar_pacs') && !puede(q, 'puede_cfg_pacs')) return { alertas: [] };
  const [puentes, n] = await Promise.all([
    sel<PuenteSalud>(`SELECT nombre, to_char(ultima_conexion AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ultima_conexion, cola, ultimo_error, cola_nube,
      to_char(ultima_subida_nube AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ultima_subida_nube
      FROM pacs.puentes WHERE estado = 'activo' AND deleted_at IS NULL AND (vence_el IS NULL OR vence_el >= current_date) ORDER BY id`),
    uno<{ n: number }>('SELECT count(*)::int AS n FROM pacs.sin_asignar s WHERE s.resuelta_en IS NULL AND NOT s.descartada'),
  ]);
  return { alertas: alertasPuente(puentes, n?.n ?? 0) };
}
