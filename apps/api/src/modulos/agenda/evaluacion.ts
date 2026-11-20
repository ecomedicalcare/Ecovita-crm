import { tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { codigoNuevo } from '../evaluaciones/guardar';
import { GENERA_SQL } from '../evaluaciones/agenda';

/**
 * Evaluación médica «solicitada» desde una cita (evaluacion-4; el CRM no lo hacía): si algún estudio de la cita es de una
 * subcategoría que «genera evaluación médica» (como la modalidad PACS), al completarla se crea la evaluación con el
 * paciente, el médico de la cita y la empresa del paciente, lista para que el médico la llene. Una sola por cita (índice
 * único y candado): completarla dos veces o vincular el paciente después no la duplica. Nunca rompe la acción que lo llama.
 */
export async function evaluacionDesdeCita(citaId: number, pacienteId: number, uid: number, p: Peticion): Promise<string | null> {
  if (!citaId || !pacienteId) return null;
  try {
    const r = await tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(4301, $1::int)', [citaId]);
      if (await uno('SELECT 1 FROM clinico.evaluaciones WHERE cita_id = :c AND deleted_at IS NULL', { c: citaId }, c)) return null;
      const cita = await uno<{ medico_id: number | null; estudios: string | null; empresa_id: number | null }>(`SELECT ci.medico_id::int,
          (SELECT string_agg(DISTINCT coalesce(nullif(trim(ce.estudio), ''), i.nombre), ', ') FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id
             JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id WHERE ce.cita_id = ci.id AND ce.deleted_at IS NULL AND ${GENERA_SQL}) AS estudios,
          (SELECT pa.empresa_id::int FROM clinico.pacientes pa WHERE pa.id = :pac) AS empresa_id
        FROM agenda.citas ci WHERE ci.id = :c AND ci.estado = 'completada' AND ci.deleted_at IS NULL`, { c: citaId, pac: pacienteId }, c);
      if (!cita?.estudios) return null; // ningún estudio de la cita pide evaluación
      const codigo = await codigoNuevo(c);
      await uno(`INSERT INTO clinico.evaluaciones (codigo, paciente_id, cita_id, empresa_id, medico_firma_id, medico_usuario_id, estado, creado_por, creado_en)
        VALUES (:codigo, :pac, :c, :emp, :med, :u, 'solicitada', :u, now())`,
      { codigo, pac: pacienteId, c: citaId, emp: cita.empresa_id, med: cita.medico_id, u: uid || null }, c);
      return `${codigo} (${cita.estudios})`.slice(0, 200);
    });
    if (r) await registrarLog(uid, 'evaluacion_desde_cita', 'evaluacion_medica', `Evaluación ${r} solicitada automáticamente desde la cita #${citaId}`, p, { referencia: citaId });
    return r;
  } catch (e) {
    console.error('[evaluacion] no se pudo crear la evaluación de la cita', citaId, e instanceof Error ? e.message : e);
    return null;
  }
}
