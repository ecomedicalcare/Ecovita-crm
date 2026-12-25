import { uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Entrada, type Quien } from '../comun';

/**
 * pacs-d3 (Carlos: «Solo si no hay Worklist»). Las imágenes se unieron por el número que el técnico escribió en el ID
 * del paciente; antes de firmar, quien edita o informa confirma que es el paciente correcto (P0). Queda en la bitácora.
 */
export async function confirmarPaciente(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs') || puede(q, 'puede_informar_pacs'), 'No tienes permiso para confirmar el paciente del estudio.');
  const r = await uno<{ numero: string; pid: string | null }>(`UPDATE pacs.estudios SET confirmar_paciente = false, paciente_confirmado_por = :u,
      paciente_confirmado_en = now() WHERE id = :id AND deleted_at IS NULL AND confirmar_paciente RETURNING numero_estudio AS numero, confirmar_id_equipo AS pid`,
  { id: id(i.estudio_id), u: q.uid });
  if (!r) throw err('Este estudio no tiene nada que confirmar.', 409, 'sin_pendiente');
  await log(q, 'pacs_confirmar_paciente', `Confirmó el paciente de ${r.numero} (el equipo traía el ID «${s(r.pid)}»)`, p, id(i.estudio_id));
  return { ok: true, msg: 'Paciente confirmado. Ya se puede firmar el informe.' };
}
