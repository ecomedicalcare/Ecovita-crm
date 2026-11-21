import { tienePermiso, type PrioritarioRs } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { guardar as guardarTarea } from '../tareas/escribir';
import type { Quien } from './servicio';

/**
 * Prioritarios accionables (M11, reporte-salud-3): «Crear tarea de seguimiento» (en Tareas, con el paciente), «Agendar
 * cita» (la web abre la Agenda con el paciente) y «Marcar atendido» (con nota; «Deshacer» lo reabre). Solo en el modo
 * interno: la empresa nunca ve el seguimiento clínico. Atender pide «Ver evaluaciones»; la tarea, «Usar Tareas».
 */
export interface SeguimientoRs { atendido_en: string | null; atendido_por: string; nota: string; tarea_id: number | null; tarea_hecha: boolean }
type Fila = SeguimientoRs & { evaluacion_id: number };
const puede = (q: Quien, x: Parameters<typeof tienePermiso>[2]) => tienePermiso(q.claims.permisos, q.claims.rol, x);

/** Los prioritarios con su seguimiento (no muta el caché del reporte). */
export async function conSeguimiento(lista: PrioritarioRs[]): Promise<(PrioritarioRs & { seg: SeguimientoRs | null })[]> {
  if (!lista.length) return [];
  const filas = await sel<Fila>(`SELECT s.evaluacion_id::int, to_char(s.atendido_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS atendido_en,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = s.atendido_por), '') AS atendido_por,
      coalesce(s.nota, '') AS nota, t.id::int AS tarea_id, coalesce(t.completada, false) AS tarea_hecha
    FROM ocupacional.rs_seguimiento s LEFT JOIN agenda.tareas t ON t.id = s.tarea_id AND t.deleted_at IS NULL
    WHERE s.deleted_at IS NULL AND s.evaluacion_id = ANY(:ids::bigint[])`, { ids: lista.map((x) => x.id) });
  const m = new Map(filas.map(({ evaluacion_id, ...r }) => [evaluacion_id, r]));
  return lista.map((x) => ({ ...x, seg: m.get(x.id) ?? null }));
}

async function evaluacion(id: number) {
  const e = await uno<{ paciente_id: number; nombre: string }>(`SELECT e.paciente_id::int, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre
    FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = :id AND e.deleted_at IS NULL`, { id });
  if (!e) throw new HttpError(404, 'Evaluación no encontrada.', 'no_encontrado');
  return e;
}

const sinCtrl = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);

export async function seguimientoRs(q: Quien, c: Record<string, unknown>, p: Peticion) {
  const id = Number(c.evaluacion_id) || 0, accion = String(c.accion ?? '');
  const e = await evaluacion(id);
  if (accion === 'atender' || accion === 'reabrir') {
    if (!puede(q, 'puede_ver_evaluaciones')) throw new HttpError(403, 'Marcar atendido pide «Ver evaluaciones».', 'sin_permiso');
    const nota = sinCtrl(c.nota, 500) || null;
    if (accion === 'atender') await ej(`INSERT INTO ocupacional.rs_seguimiento (evaluacion_id, atendido_en, atendido_por, nota) VALUES (:id, now(), :yo, :nota)
        ON CONFLICT (evaluacion_id) DO UPDATE SET atendido_en = now(), atendido_por = :yo, nota = :nota, deleted_at = NULL, actualizado_en = now()`, { id, yo: q.uid, nota });
    else await ej('UPDATE ocupacional.rs_seguimiento SET atendido_en = NULL, atendido_por = NULL, nota = NULL, actualizado_en = now() WHERE evaluacion_id = :id', { id });
    await registrarLog(q.uid, accion === 'atender' ? 'atender' : 'reabrir', 'reporte_salud', `Prioritario ${accion === 'atender' ? 'atendido' : 'reabierto'}: ${e.nombre}${nota ? ` · ${nota}` : ''}`, p, { referencia: id });
    return { mensaje: accion === 'atender' ? `${e.nombre}: marcado como atendido.` : `${e.nombre}: vuelve a estar pendiente.` };
  }
  if (accion !== 'tarea') throw new HttpError(400, 'Acción no reconocida.', 'accion');
  if (!puede(q, 'puede_ver_tareas')) throw new HttpError(403, 'Crear la tarea pide «Usar Tareas».', 'sin_permiso');
  const ya = await uno<{ id: number }>(`SELECT t.id::int FROM ocupacional.rs_seguimiento s JOIN agenda.tareas t ON t.id = s.tarea_id AND t.deleted_at IS NULL
    WHERE s.evaluacion_id = :id AND s.deleted_at IS NULL`, { id });
  if (ya) throw new HttpError(409, 'Este paciente ya tiene una tarea de seguimiento desde el reporte.', 'duplicado');
  const urgente = c.nivel === 'urgente', dias = urgente ? 2 : 7;
  const fecha = new Date(Date.now() - 4 * 3_600_000 + dias * 86_400_000).toISOString().slice(0, 10);
  const desc = [sinCtrl(c.accion_txt, 300), ...(Array.isArray(c.motivos) ? c.motivos.slice(0, 10).map((m) => `• ${sinCtrl(m, 200)}`) : [])].filter(Boolean).join('\n');
  const r = await guardarTarea(q, { titulo: `Seguimiento ocupacional: ${e.nombre}`.slice(0, 200), fecha, prioridad: urgente ? 'alta' : 'normal', categoria: 'seguimiento',
    descripcion: `${desc}\n(Desde el Reporte de salud)`, paciente_id: e.paciente_id }, p);
  await ej(`INSERT INTO ocupacional.rs_seguimiento (evaluacion_id, tarea_id) VALUES (:id, :t)
    ON CONFLICT (evaluacion_id) DO UPDATE SET tarea_id = :t, deleted_at = NULL, actualizado_en = now()`, { id, t: r.tarea.id });
  return { mensaje: `Tarea creada para el ${fecha.split('-').reverse().join('/')}.`, tarea_id: r.tarea.id };
}
