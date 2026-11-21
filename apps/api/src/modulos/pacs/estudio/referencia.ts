import { ej, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';

/**
 * guardar_referencia del CRM (Visor › Referencia, autoguardado): médico solicitante e indicación clínica. No se cambia
 * si el estudio está cancelado o entregado ni con el informe firmado (hay que reabrirlo). Sin cambios, no escribe.
 */
export async function guardarReferencia(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para cambiar la referencia.');
  const e = await uno<Record<string, unknown>>(`SELECT pe.id::int, pe.estado, pe.numero_estudio, pe.medico_solicitante_texto AS sol, pe.indicacion_clinica AS ind,
      (SELECT x.estado_informe FROM pacs.informes x WHERE x.estudio_id = pe.id AND x.deleted_at IS NULL ORDER BY x.id DESC LIMIT 1) AS inf
    FROM pacs.estudios pe WHERE pe.id = :id AND pe.deleted_at IS NULL`, { id: id(i.estudio_id) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  if (['cancelado', 'entregado'].includes(s(e.estado))) throw err(`El estudio está ${s(e.estado)}: la referencia ya no se puede cambiar.`, 409, 'cerrado');
  if (e.inf === 'final') throw err('El informe ya está firmado. Reábrelo para cambiar la referencia.', 409, 'firmado');
  const sol = texto(i.medico_solicitante_texto, 150).replace(/<[^>]*>/g, ''), ind = texto(i.indicacion_clinica, 5000).replace(/<[^>]*>/g, '');
  if (s(e.sol) === sol && s(e.ind) === ind) return { ok: true, msg: 'Sin cambios', solicitante: sol, indicacion: ind };
  await ej('UPDATE pacs.estudios SET medico_solicitante_texto = :s, indicacion_clinica = :i, actualizado_por = :u WHERE id = :id', { s: sol || null, i: ind, u: q.uid, id: e.id });
  await log(q, 'pacs_referencia', `Referencia del estudio ${s(e.numero_estudio)} actualizada`, p, Number(e.id));
  return { ok: true, msg: 'Referencia guardada', solicitante: sol, indicacion: ind };
}
