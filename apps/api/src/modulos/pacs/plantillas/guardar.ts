import { MODALIDADES_PACS } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';
import { guardarVersion, ligarPareja } from './versiones';

/**
 * guardar_plantilla del CRM (Plantillas de informe y «Guardar como plantilla» desde el informe). La nueva queda al
 * final de su modalidad. El HTML se limpia como el del informe (las plantillas se insertan luego en los informes).
 */
export async function guardarPlantilla(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para editar plantillas.');
  const pid = id(i.plantilla_id), nombre = texto(i.nombre, 120), modalidad = s(i.modalidad || 'ECO').trim().toUpperCase(), tipo = texto(i.tipo_estudio, 150);
  if (!nombre) throw err('El nombre de la plantilla es obligatorio.');
  if (!(MODALIDADES_PACS as readonly string[]).includes(modalidad)) throw err('Modalidad inválida.');
  // inf-3b: pareja_id ausente = no se toca; 0 = sin variante ligada
  const pareja = i.pareja_id === undefined ? undefined : id(i.pareja_id);
  const v = { nombre, m: modalidad, t: tipo, tec: htmlSeguro(i.tecnica_base), hal: htmlSeguro(i.hallazgos_base), con: htmlSeguro(i.conclusion_base),
    rec: htmlSeguro(i.recomendaciones_base), cl: i.clasificacion === 'patologica' ? 'patologica' : 'normal', act: i.activa !== false && i.activa !== 0 && i.activa !== '0', u: q.uid };
  const nuevo = await tx(async (c) => {
    if (pid) {
      if (!(await uno('SELECT 1 FROM pacs.plantillas_informe WHERE id = :id AND deleted_at IS NULL', { id: pid }, c))) throw err('Plantilla no encontrada.', 404, 'no_encontrado');
      // inf-3b: cómo estaba antes del cambio (para «Restaurar»)
      await guardarVersion(c, pid, q.uid, { nombre, cl: v.cl, tec: v.tec, hal: v.hal, con: v.con, rec: v.rec }, 'Antes de editar');
      await ej(`UPDATE pacs.plantillas_informe SET nombre = :nombre, modalidad = :m, tipo_estudio = :t, tecnica_base = :tec, hallazgos_base = :hal, conclusion_base = :con,
          recomendaciones_base = :rec, clasificacion = :cl, activa = :act WHERE id = :id`, { ...v, id: pid }, c);
      if (pareja !== undefined) await ligarPareja(c, pid, pareja, v.cl);
      return pid;
    }
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_tpl_${modalidad}` }, c);
    const r = await uno<{ id: number }>(`INSERT INTO pacs.plantillas_informe (nombre, modalidad, tipo_estudio, tecnica_base, hallazgos_base, conclusion_base, recomendaciones_base,
        clasificacion, activa, creado_por, creado_en, orden)
      VALUES (:nombre, :m, :t, :tec, :hal, :con, :rec, :cl, :act, :u, now(), (SELECT coalesce(max(orden), 0) + 1 FROM pacs.plantillas_informe WHERE modalidad = :m AND deleted_at IS NULL))
      RETURNING id::int`, v, c);
    if (pareja) await ligarPareja(c, Number(r?.id), pareja, v.cl);
    return Number(r?.id);
  });
  await log(q, pid ? 'pacs_plantilla_editar' : 'pacs_plantilla_crear', `Plantilla de informe «${nombre}» (${modalidad}${tipo ? ` · ${tipo}` : ''}) ${pid ? 'actualizada' : 'creada'}`, p, nuevo);
  return { ok: true, msg: pid ? 'Plantilla actualizada.' : 'Plantilla creada.', id: nuevo };
}
