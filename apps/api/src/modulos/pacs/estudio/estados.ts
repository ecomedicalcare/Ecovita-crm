import { fin13Activo } from '../../clinico/ordenes';
import { exigirNoAnulado } from '../../clinico/anular';
import { ESTADOS_PACS, ESTADO_PACS, type EstadoPacs } from '@ecovita/shared';
import { ej, num, sel, tx, uno } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';

/**
 * Flujo del estudio (actualizar_estado, cancelar_estudio, reabrir_estudio y eliminar_estudio del CRM).
 * - Avanzar: no se retrocede (salvo cancelar); completado/informado/entregado ponen sus fechas.
 * - Cancelar: no si ya se entregó; queda en la lista y se puede reabrir (no va a la papelera). Motivo opcional.
 * - Reabrir: solo cancelados; vuelve a «informado» si tiene informe, a «completado» si tiene imágenes, si no a «solicitado».
 * - Eliminar: a la papelera con deleted_at (se restaura desde Papelera); sus imágenes e informe quedan con él.
 */
async function actual(estudioId: number) {
  const e = await uno<{ id: number; estado: EstadoPacs; numero: string }>(`SELECT id::int, estado, numero_estudio AS numero FROM pacs.estudios
    WHERE id = :id AND deleted_at IS NULL`, { id: estudioId });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  return e;
}

export async function cambiarEstado(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para cambiar el estado.');
  const estado = s(i.estado) as EstadoPacs;
  if (!ESTADOS_PACS.includes(estado)) throw err('Estado inválido.');
  if (estado === 'cancelado') return cancelar(q, i, p);
  const e = await actual(id(i.estudio_id));
  if (e.estado === 'cancelado') throw err('El estudio está cancelado: reábrelo primero.', 409, 'cancelado');
  // fin-13d (H10): con fin-13, «Entregado» solo lo pone un envío (queda su registro en las entregas)
  if (estado === 'entregado' && (await fin13Activo())) throw err('«Entregado» se marca solo al enviar el informe al paciente (queda registrada la entrega).', 409, 'entrega_manual');
  if (estado === 'entregado' && e.estado === 'entregado') throw err('El estudio ya está marcado como entregado.', 409, 'ya_entregado'); // PAC-13
  if (ESTADOS_PACS.indexOf(estado) < ESTADOS_PACS.indexOf(e.estado)) throw err('No se puede retroceder el estado de un estudio.', 409, 'retroceso');
  // pacs-m1 (PAC-6, invariante I2): «Informado» y «Entregado» exigen el informe firmado; «Entregado» a mano deja su entrega
  if ((estado === 'informado' || estado === 'entregado') && !(await uno(`SELECT 1 FROM pacs.informes WHERE estudio_id = :e AND deleted_at IS NULL AND estado_informe = 'final'`, { e: e.id })))
    throw err(estado === 'informado' ? '«Informado» se marca solo al firmar el informe.' : 'Para marcarlo «Entregado», primero firma el informe.', 409, 'sin_firma');
  if (estado === 'entregado') return entregarAMano(q, e, texto(i.destino, 200), p);
  const extra = { completado: ', fecha_realizacion = coalesce(fecha_realizacion, now())',
    informado: ', fecha_informe = now(), fecha_realizacion = coalesce(fecha_realizacion, now())',
    entregado: ', fecha_entrega = now(), fecha_realizacion = coalesce(fecha_realizacion, now())' }[estado as 'completado'] ?? '';
  await ej(`UPDATE pacs.estudios SET estado = :e, actualizado_por = :u ${extra} WHERE id = :id`, { e: estado, u: q.uid, id: e.id });
  await log(q, 'pacs_estado', `Estudio ${e.numero} → ${ESTADO_PACS[estado].l}`, p, e.id);
  return { ok: true, estado, msg: `Estado actualizado a: ${ESTADO_PACS[estado].l}` };
}

export async function cancelar(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_pacs'), 'No tienes permiso para cancelar estudios.');
  const e = await actual(id(i.estudio_id));
  if (e.estado === 'entregado') throw err('No se puede cancelar un estudio ya entregado.', 409, 'entregado');
  if (e.estado === 'cancelado') return { ok: true, estado: 'cancelado' as const, msg: 'El estudio ya estaba cancelado.' };
  const motivo = texto(i.motivo, 300);
  await ej(`UPDATE pacs.estudios SET estado = 'cancelado', actualizado_por = :u,
      observaciones = CASE WHEN :m = '' THEN observaciones ELSE trim(coalesce(observaciones, '') || E'\\n' || 'Cancelado: ' || :m) END WHERE id = :id`, { u: q.uid, m: motivo, id: e.id });
  await log(q, 'pacs_cancelar', `Estudio ${e.numero} cancelado${motivo ? `: ${motivo}` : ''}`, p, e.id);
  return { ok: true, estado: 'cancelado' as const, msg: 'Estudio cancelado.' };
}

export async function reabrir(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para reabrir estudios.');
  const e = await actual(id(i.estudio_id));
  if (e.estado !== 'cancelado') throw err('Solo se pueden reabrir estudios cancelados.', 409, 'no_cancelado');
  await exigirNoAnulado((await uno<{ o: number | null }>('SELECT orden_id::int AS o FROM pacs.estudios WHERE id = :id', { id: e.id }))?.o ?? null, `El estudio ${e.numero}`); // fin-13c / H5
  // Corrige del CRM: allí todo cancelado sin informe volvía a «completado» (aunque nunca tuvo imágenes). Aquí vuelve
  // al paso que le corresponde por lo que tiene: informe → informado; imágenes o fecha de realización → completado; si no, solicitado.
  const t = await uno<{ inf: boolean; hecho: boolean }>(`SELECT EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = e.id AND i.deleted_at IS NULL) AS inf,
      (coalesce(e.total_imagenes, 0) > 0 OR e.fecha_realizacion IS NOT NULL OR EXISTS (SELECT 1 FROM pacs.archivos a WHERE a.estudio_id = e.id AND a.deleted_at IS NULL)) AS hecho
    FROM pacs.estudios e WHERE e.id = :id`, { id: e.id });
  const nuevo: EstadoPacs = t?.inf ? 'informado' : t?.hecho ? 'completado' : 'solicitado';
  await ej('UPDATE pacs.estudios SET estado = :e, actualizado_por = :u WHERE id = :id', { e: nuevo, u: q.uid, id: e.id });
  await log(q, 'pacs_reabrir', `Estudio ${e.numero} reabierto (estado → ${ESTADO_PACS[nuevo].l})`, p, e.id);
  return { ok: true, estado: nuevo, msg: 'Estudio reabierto correctamente.' };
}

export async function eliminar(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_pacs'), 'No tienes permiso para eliminar estudios.');
  const ids = (Array.isArray(i.ids) ? i.ids : [i.estudio_id]).map(id).filter(Boolean).slice(0, 200);
  if (!ids.length) throw err('ID inválido.');
  const fuera = (await sel<{ id: number }>(`UPDATE pacs.estudios SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m
      WHERE id = ANY(:ids) AND deleted_at IS NULL RETURNING id::int`, { u: q.uid, m: texto(i.motivo, 300) || 'Eliminado desde PACS', ids })).map((x) => x.id), borrados = fuera.length;
  if (!borrados) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  await log(q, 'pacs_estudio_papelera', `${borrados} estudio(s) enviado(s) a la papelera`, p, ids.length === 1 ? ids[0] : undefined);
  return { ok: true, eliminados: borrados, ids: fuera, msg: borrados === 1 ? 'Estudio enviado a la papelera.' : `${borrados} estudios enviados a la papelera.` };
}

/** pacs-m1 (PAC-6): entregado a mano (impreso o en persona) queda en las entregas con quién y cuándo, igual que un envío. */
async function entregarAMano(q: Quien, e: { id: number; numero: string }, destino: string, p: Peticion) {
  await tx(async (c) => {
    await ej(`INSERT INTO pacs.entregas (estudio_id, metodo, destino, realizado_por, creado_en) VALUES (:e, 'manual', :d, :u, now())`,
      { e: e.id, d: destino || 'Entregado en mano', u: q.uid }, c);
    await ej(`UPDATE pacs.estudios SET estado = 'entregado', fecha_entrega = now(), fecha_realizacion = coalesce(fecha_realizacion, now()), actualizado_por = :u
      WHERE id = :id`, { u: q.uid, id: e.id }, c);
  });
  await log(q, 'pacs_estado', `Estudio ${e.numero} → Entregado (a mano: ${destino || 'en persona'})`, p, e.id);
  return { ok: true, estado: 'entregado' as const, msg: 'Estudio marcado como entregado.' };
}

/** Restaurar desde la Papelera general (pap-2): vuelve con sus imágenes y su informe. Sin revisar permisos: los revisa quien llama. */
export async function devolverEstudio(q: Quien, estudioId: number, p: Peticion) {
  if (!(await volverDeLaPapelera('pacs.estudios', estudioId))) return false;
  await log(q, 'pacs_estudio_restaurar', `Estudio #${estudioId} de vuelta de la papelera`, p, estudioId);
  return true;
}
