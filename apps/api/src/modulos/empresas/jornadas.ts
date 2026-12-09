import type { JornadaDetalle, JornadaEmpleado, JornadaFila } from '@ecovita/shared';
import { tienePermiso, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Quien } from './acceso';

/**
 * Jornadas de evaluación de una empresa (empresas-4, plan-empresas §3 y §7): lectura. Cada jornada con sus empleados
 * citados, los que ya vinieron y los que tienen la evaluación firmada; el detalle, con la cita y la evaluación de cada uno.
 */
export const pj = (q: Quien, x: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, x);

/** Ver jornadas pide ver la Agenda y los pacientes (la lista lleva nombres de empleados). */
export function exigirVer(q: Quien) {
  if (!pj(q, 'puede_ver_citas') || !pj(q, 'puede_ver_pacientes')) throw new HttpError(403, 'Para ver las jornadas necesitas ver la Agenda y los pacientes.', 'sin_permiso');
}

const COLS = `j.id::int, j.nombre, to_char(j.fecha, 'YYYY-MM-DD') AS fecha, to_char(j.hora_inicio, 'HH24:MI') AS hora, j.minutos, j.lugar,
  coalesce(j.direccion, '') AS direccion, coalesce(i.nombre, '') AS servicio, trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS medico,
  coalesce(t.nombre, '') AS tipo_examen, j.estado, coalesce(j.notas, '') AS notas,
  (SELECT count(*)::int FROM ocupacional.jornada_empleados x WHERE x.jornada_id = j.id) AS citados,
  (SELECT count(*)::int FROM ocupacional.jornada_empleados x JOIN agenda.citas c ON c.id = x.cita_id
    WHERE x.jornada_id = j.id AND c.estado = 'completada' AND c.deleted_at IS NULL) AS atendidos,
  (SELECT count(*)::int FROM ocupacional.jornada_empleados x JOIN clinico.evaluaciones v ON v.id = x.evaluacion_id
    WHERE x.jornada_id = j.id AND v.estado = 'finalizado' AND v.deleted_at IS NULL) AS firmadas
  FROM ocupacional.jornadas j
  LEFT JOIN finanzas.items i ON i.id = j.item_id
  LEFT JOIN clinico.medicos m ON m.id = j.medico_id
  LEFT JOIN ocupacional.tipos_examen t ON t.clave = j.tipo_examen`;

export async function listarJornadas(q: Quien, empresa: number): Promise<{ filas: JornadaFila[] }> {
  exigirVer(q);
  const filas = await sel<JornadaFila>(`SELECT ${COLS} WHERE j.empresa_id = :e AND j.deleted_at IS NULL
    ORDER BY (j.estado = 'programada' AND j.fecha >= current_date) DESC, j.fecha DESC, j.id DESC LIMIT 200`, { e: empresa });
  return { filas };
}

export async function detalleJornada(q: Quien, empresa: number, id: number): Promise<JornadaDetalle> {
  exigirVer(q);
  const jornada = await uno<JornadaFila>(`SELECT ${COLS} WHERE j.id = :j AND j.empresa_id = :e AND j.deleted_at IS NULL`, { j: id, e: empresa });
  if (!jornada) throw new HttpError(404, 'La jornada no existe o fue borrada.', 'no_encontrado');
  const empleados = await sel<JornadaEmpleado>(`SELECT x.paciente_id::int, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre,
      coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS documento, coalesce(m.cargo, p.cargo, '') AS cargo,
      coalesce(to_char(c.fecha, 'HH24:MI'), '') AS hora, c.id::int AS cita_id, CASE WHEN c.deleted_at IS NULL THEN c.estado ELSE 'cancelada' END AS cita_estado,
      v.id::int AS eval_id, v.codigo AS eval_codigo, CASE WHEN v.deleted_at IS NULL THEN v.estado ELSE 'anulado' END AS eval_estado, v.aptitud
    FROM ocupacional.jornada_empleados x
    JOIN clinico.pacientes p ON p.id = x.paciente_id
    LEFT JOIN ocupacional.empleados m ON m.paciente_id = x.paciente_id AND m.empresa_id = :e AND m.deleted_at IS NULL
    LEFT JOIN agenda.citas c ON c.id = x.cita_id
    LEFT JOIN clinico.evaluaciones v ON v.id = x.evaluacion_id
   WHERE x.jornada_id = :j ORDER BY x.orden, x.id`, { j: id, e: empresa });
  return { jornada, empleados };
}
