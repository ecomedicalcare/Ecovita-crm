import { esSuperAdmin, type AccessClaims } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';

/**
 * Documento emitido desde una consulta (con-4): la consulta tiene que ser de ese paciente y del médico conectado (D4 de
 * Carlos: solo el médico emite los documentos de su consulta; el superadmin, por él). Firma siempre el médico de la consulta.
 */
export async function ligarConsulta(q: { uid: number; claims: AccessClaims }, consultaId: unknown, paciente: number): Promise<{ id: number; medico: number } | null> {
  if (consultaId == null || consultaId === '' || consultaId === 0) return null;
  const c = await uno<{ id: number; medico: number | null; paciente: number; usuario: number | null }>(
    `SELECT c.id::int, c.medico_id::int AS medico, h.paciente_id::int AS paciente, m.usuario_id::int AS usuario FROM clinico.hc_consultas c
       JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL LEFT JOIN clinico.medicos m ON m.id = c.medico_id
      WHERE c.id = :id AND c.deleted_at IS NULL`, { id: Number(consultaId) || 0 });
  if (!c) throw new HttpError(404, 'La consulta ya no existe.', 'no_encontrada');
  if (!c.medico) throw new HttpError(409, 'La consulta todavía no tiene médico: guárdala con el médico que firma.', 'sin_medico');
  if (!esSuperAdmin(q.claims.rol) && c.usuario !== q.uid) throw new HttpError(403, 'Solo el médico de la consulta emite sus documentos.', 'sin_permiso');
  if (c.paciente !== paciente) throw new HttpError(409, 'Esa consulta es de otro paciente.', 'paciente');
  return { id: c.id, medico: c.medico };
}

/** Corregir lo ya emitido: solo quien lo firmó (o el superadmin), y la firma no cambia aunque la consulta pase a otro médico. */
export async function ligarEmitido(q: { uid: number; claims: AccessClaims }, consultaId: unknown, paciente: number, firmante: unknown) {
  const c = await ligarConsulta(q, consultaId, paciente);
  if (!c || !Number(firmante)) return c;
  if (c.medico !== Number(firmante) && !esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Este documento lo firmó otro médico: solo esa persona lo corrige.', 'sin_permiso');
  return { ...c, medico: Number(firmante) };
}
