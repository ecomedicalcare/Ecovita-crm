import type { CategoriaPacs, DatosPlantillasPacs, PlantillaAdminPacs } from '@ecovita/shared';
import { MODALIDADES_PACS } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id as idDe, log, puede, s, type Entrada, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';

/**
 * Administrador de plantillas (pacs-plantillas-admin.php): todas las plantillas de todas las modalidades (activas e
 * inactivas, sin las de la papelera), sus categorías y la categoría de cada tipo de estudio; activar/desactivar, enviar a
 * la papelera (deleted_at: se restaura desde Papelera) y el orden. Todo pide puede_editar_pacs, como el CRM.
 */
type F = Record<string, unknown>;
const P = 'puede_editar_pacs';
export const modalidadOk = (m: unknown) => { const x = s(m).trim().toUpperCase(); if (!(MODALIDADES_PACS as readonly string[]).includes(x)) throw err('Modalidad inválida.'); return x; };

export async function listaPlantillas(q: Quien): Promise<DatosPlantillasPacs> {
  exigir(puede(q, P), 'No tienes permiso para administrar plantillas.');
  const [pl, cats, tc] = await Promise.all([
    sel<F>(`SELECT id::int, nombre, modalidad, coalesce(tipo_estudio, '') AS tipo, coalesce(clasificacion, 'normal') AS cl, coalesce(activa, true) AS act, coalesce(orden, 0)::int AS orden,
        to_char(coalesce(actualizado_en, creado_en), 'YYYY-MM-DD HH24:MI:SS') AS a, tecnica_base, hallazgos_base, conclusion_base, recomendaciones_base
      FROM pacs.plantillas_informe WHERE deleted_at IS NULL ORDER BY modalidad, orden NULLS LAST, tipo_estudio, nombre`),
    sel<F>(`SELECT id::int, modalidad, nombre, coalesce(color, '#0891b2') AS color FROM pacs.plantillas_categorias WHERE deleted_at IS NULL ORDER BY nombre`),
    sel<F>(`SELECT modalidad, tipo_estudio, categoria_id::int AS c FROM pacs.tipo_categoria WHERE deleted_at IS NULL AND categoria_id IS NOT NULL`),
  ]);
  const plantillas: PlantillaAdminPacs[] = pl.map((r) => ({ id: Number(r.id), nombre: s(r.nombre), modalidad: s(r.modalidad), tipo: s(r.tipo),
    clasificacion: r.cl === 'patologica' ? 'patologica' : 'normal', activa: !!r.act, orden: Number(r.orden), actualizado: (r.a as string) ?? null,
    tecnica: htmlSeguro(r.tecnica_base), hallazgos: htmlSeguro(r.hallazgos_base), conclusion: htmlSeguro(r.conclusion_base), recomendaciones: htmlSeguro(r.recomendaciones_base) }));
  const tipoCat: DatosPlantillasPacs['tipoCat'] = {};
  for (const r of tc) (tipoCat[s(r.modalidad)] ??= {})[s(r.tipo_estudio)] = Number(r.c);
  return { plantillas, categorias: cats.map((c) => ({ id: Number(c.id), modalidad: s(c.modalidad), nombre: s(c.nombre), color: s(c.color) }) as CategoriaPacs), tipoCat };
}

/** eliminar_plantilla (= desactivar) y reactivar_plantilla del CRM. */
export async function activarPlantilla(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const act = i.activa === true || i.activa === 1 || i.activa === '1';
  const r = await uno<F>('UPDATE pacs.plantillas_informe SET activa = :a WHERE id = :id AND deleted_at IS NULL RETURNING nombre', { a: act, id: idDe(i.plantilla_id) });
  if (!r) throw err('Plantilla no encontrada.', 404, 'no_encontrado');
  await log(q, act ? 'pacs_plantilla_reactivar' : 'pacs_plantilla_desactivar', `Plantilla «${s(r.nombre)}» ${act ? 'reactivada' : 'desactivada'}`, p, idDe(i.plantilla_id));
  return { ok: true, msg: act ? 'Plantilla reactivada.' : 'Plantilla desactivada.' };
}

/** enviar_plantilla_papelera: deleted_at (los informes ya firmados conservan su texto). */
export async function papeleraPlantilla(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const r = await uno<F>(`UPDATE pacs.plantillas_informe SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Enviada a la papelera desde Plantillas'
    WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { u: q.uid, id: idDe(i.plantilla_id) });
  if (!r) throw err('Plantilla no encontrada.', 404, 'no_encontrado');
  await log(q, 'pacs_plantilla_papelera', `Plantilla enviada a la papelera: ${s(r.nombre)}`, p, idDe(i.plantilla_id));
  return { ok: true, msg: 'Plantilla enviada a la papelera. Podrás restaurarla desde Papelera.' };
}

/** reordenar_plantillas: modalidad + ids en el orden nuevo (solo toca plantillas de esa modalidad). */
export async function reordenarPlantillas(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const m = modalidadOk(i.modalidad), ids = [...new Set((Array.isArray(i.ids) ? i.ids : []).map((x) => idDe(x)).filter(Boolean))];
  if (!ids.length || ids.length > 2000) throw err('Orden inválido.');
  await tx(async (c) => {
    await ej(`UPDATE pacs.plantillas_informe pl SET orden = o.n FROM unnest(:ids::bigint[]) WITH ORDINALITY AS o(id, n)
      WHERE pl.id = o.id AND pl.modalidad = :m`, { ids, m }, c);
  });
  await log(q, 'pacs_plantillas_orden', `Orden de plantillas de ${m} actualizado (${ids.length})`, p);
  return { ok: true, msg: 'Orden guardado.' };
}
