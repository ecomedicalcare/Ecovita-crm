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
  const movidos: number[] = [];
  let errores = 0;
  let ultimo = '';
  for (const id of [...new Set(ids)].slice(0, 200)) {
    const r = await moverUno(yo, id, motivo, p);
    if (r.ok) movidos.push(id);
    else errores++;
    ultimo = r.msg;
  }
  if (!movidos.length) return { success: false, error: ultimo || 'No se pudo mover a la papelera.' };
  return { success: true, movidos: movidos.length, ids: movidos, mensaje: ids.length === 1 ? ultimo : `${movidos.length} paciente(s) movido(s) a la papelera.${errores ? ` ${errores} con error.` : ''}` };
}

/**
 * Restaurar (pap-2, Papelera general): vuelve activo con lo que se fue con él en el mismo borrado (la misma hora de
 * deleted_at): su historia clínica y, si lo quitó un lote de la nómina, su puesto en la empresa. Lo que se había borrado
 * antes por su cuenta se queda en la papelera. Sin revisar permisos: los revisa quien llama.
 */
export async function devolverPaciente(yo: number, id: number, p: Peticion): Promise<boolean> {
  const r = await tx(async (c) => {
    const pac = await uno<{ nombre: string; codigo: string | null }>(`SELECT trim(coalesce(nombre, '') || ' ' || coalesce(apellido, '')) AS nombre, codigo
      FROM clinico.pacientes WHERE id = :id AND deleted_at IS NOT NULL FOR UPDATE`, { id }, c);
    if (!pac) return null;
    const historias = await ej(`UPDATE clinico.historias_clinicas h SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL
      FROM clinico.pacientes p WHERE p.id = :id AND h.paciente_id = p.id AND h.deleted_at = p.deleted_at`, { id }, c);
    await ej(`UPDATE ocupacional.empleados e SET deleted_at = NULL FROM clinico.pacientes p WHERE p.id = :id AND e.paciente_id = p.id AND e.deleted_at = p.deleted_at
      AND NOT EXISTS (SELECT 1 FROM ocupacional.empleados o WHERE o.empresa_id = e.empresa_id AND o.paciente_id = e.paciente_id AND o.deleted_at IS NULL)`, { id }, c);
    await ej('UPDATE clinico.pacientes SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL, activo = true, actualizado_por = :yo WHERE id = :id', { id, yo }, c);
    return { ...pac, historias };
  });
  if (!r) return false;
  await registrarLog(yo, 'restaurar', 'pacientes', `Restaurado de la papelera: ${r.nombre} (${r.codigo ?? ''})${r.historias ? ' con su historia clínica' : ''}`, p, { referencia: id });
  return true;
}
