import type { RespuestaPacientes } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * desactivar_paciente y mover_papelera(_multiple) de pacientes-actions.php, sobre PostgreSQL. Mover a la papelera ya no
 * copia nada a otra tabla: el paciente y su historia clínica quedan donde están, marcados como borrados (deleted_at, quién
 * y por qué) en una sola transacción; su historia, consultas, alergias… siguen intactas para restaurarlo igual.
 */
export async function desactivar(yo: number, id: number, p: Peticion): Promise<RespuestaPacientes> {
  const n = await ej('UPDATE clinico.pacientes SET activo = false, actualizado_por = :yo WHERE id = :id AND activo AND deleted_at IS NULL', { yo, id });
  if (!n) return { success: false, error: 'Paciente no encontrado o ya inactivo.' };
  await registrarLog(yo, 'desactivar', 'pacientes', `Paciente id=${id} desactivado`, p, { referencia: id });
  return { success: true, mensaje: 'Paciente desactivado correctamente.' };
}

async function moverUno(yo: number, pid: number, motivo: string, p: Peticion): Promise<{ ok: boolean; msg: string }> {
  const pac = await uno<{ nombre: string; apellido: string; codigo: string | null }>(
    'SELECT nombre, apellido, codigo FROM clinico.pacientes WHERE id = :pid AND activo AND deleted_at IS NULL', { pid });
  if (!pac) return { ok: false, msg: 'Paciente no encontrado o ya inactivo.' };
  const nombre = `${pac.nombre ?? ''} ${pac.apellido ?? ''}`.trim();
  const r = { pid, yo, motivo: motivo.slice(0, 255) || null };
  try {
    await tx(async (c) => {
      const n = await ej('UPDATE clinico.pacientes SET deleted_at = now(), deleted_by = :yo, motivo_borrado = :motivo, activo = false WHERE id = :pid AND deleted_at IS NULL', r, c);
      if (!n) throw new Error('El paciente ya no estaba activo.');
      await ej('UPDATE clinico.historias_clinicas SET deleted_at = now(), deleted_by = :yo, motivo_borrado = :motivo WHERE paciente_id = :pid AND deleted_at IS NULL', r, c);
    });
  } catch (e) {
    console.error('[pacientes] papelera', (e as Error).message);
    return { ok: false, msg: 'No se pudo mover a la papelera; la operación se revirtió y el paciente sigue activo.' };
  }
  await registrarLog(yo, 'papelera', 'pacientes', `Movido a papelera: ${nombre} (${pac.codigo ?? ''})${motivo ? ` — ${motivo}` : ''}`, p, { referencia: pid });
  return { ok: true, msg: `${nombre} se movió a la papelera.` };
}

export async function moverPapelera(yo: number, ids: number[], motivo: string, p: Peticion): Promise<RespuestaPacientes> {
  let movidos = 0;
  let errores = 0;
  let ultimo = '';
  for (const id of [...new Set(ids)].slice(0, 200)) {
    const r = await moverUno(yo, id, motivo, p);
    if (r.ok) movidos++;
    else errores++;
    ultimo = r.msg;
  }
  if (!movidos) return { success: false, error: ultimo || 'No se pudo mover a la papelera.' };
  return { success: true, movidos, mensaje: ids.length === 1 ? ultimo : `${movidos} paciente(s) movido(s) a la papelera.${errores ? ` ${errores} con error.` : ''}` };
}
