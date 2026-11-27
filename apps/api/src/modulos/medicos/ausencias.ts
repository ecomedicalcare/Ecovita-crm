import type { AusenciaMedico } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirEditar, exigirVer, type Quien } from './acceso';

/**
 * ag-1c · ausencias del médico (vacaciones, congreso, licencia): días completos en que no atiende. Las ve quien ve al médico y
 * las cambia quien puede editarlo (el propio médico o «Editar médicos»), como su horario. La Agenda las respeta al ofrecer
 * horarios y al guardar o mover citas (`agenda/disponibilidad.ts`).
 */
const fecha = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');

export async function ausencias(q: Quien, medico: number): Promise<AusenciaMedico[]> {
  await exigirVer(q, medico);
  return sel<AusenciaMedico>(`SELECT id::int AS id, desde::text AS desde, hasta::text AS hasta, motivo FROM clinico.medico_ausencias
    WHERE medico_id = :m AND deleted_at IS NULL AND hasta >= current_date - 30 ORDER BY desde`, { m: medico });
}

export async function guardarAusencia(q: Quien, medico: number, i: Record<string, unknown>, p: Peticion) {
  await exigirEditar(q, medico);
  const desde = fecha(i.desde), hasta = fecha(i.hasta) || desde, motivo = String(i.motivo ?? '').trim().slice(0, 120);
  if (!desde) throw new HttpError(422, 'Elige desde qué día no atiende.', 'validacion');
  if (hasta < desde) throw new HttpError(422, 'El último día no puede ser antes del primero.', 'validacion');
  if (motivo.length < 3) throw new HttpError(422, 'Escribe el motivo (vacaciones, congreso…).', 'validacion');
  const r = await uno<{ id: number }>(`INSERT INTO clinico.medico_ausencias (medico_id, desde, hasta, motivo, creado_por) VALUES (:m, :d::date, :h::date, :mo, :u)
    RETURNING id::int AS id`, { m: medico, d: desde, h: hasta, mo: motivo, u: q.uid });
  // Citas vivas del médico en esos días: se avisa para reagendarlas (no se mueven solas)
  const n = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE medico_id = :m AND deleted_at IS NULL
      AND estado NOT IN ('cancelada', 'no_show', 'completada') AND fecha::date BETWEEN :d::date AND :h::date`, { m: medico, d: desde, h: hasta }))?.n ?? 0);
  await registrarLog(q.uid, 'ausencia_medico', 'medicos', `Médico ID ${medico}: ausente del ${desde} al ${hasta} (${motivo})`, p, { referencia: medico });
  return { success: true as const, id: r!.id, citas: n,
    mensaje: `Ausencia guardada.${n ? ` Ojo: tiene ${n} cita${n === 1 ? '' : 's'} en esos días; reagéndala${n === 1 ? '' : 's'} desde la Agenda.` : ''}` };
}

export async function borrarAusencia(q: Quien, medico: number, id: number, p: Peticion) {
  await exigirEditar(q, medico);
  const ok = await ej(`UPDATE clinico.medico_ausencias SET deleted_at = now(), deleted_by = :u WHERE id = :id AND medico_id = :m AND deleted_at IS NULL`, { id, m: medico, u: q.uid });
  if (!ok) throw new HttpError(404, 'Esa ausencia ya no existe.', 'no_encontrado');
  await registrarLog(q.uid, 'ausencia_medico', 'medicos', `Médico ID ${medico}: quitó la ausencia #${id}`, p, { referencia: medico });
  return { success: true as const, mensaje: 'Ausencia quitada.' };
}
