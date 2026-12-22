import type { VersionPlantillaPacs } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id as idDe, log, puede, s, type Entrada, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';

/**
 * inf-3b (migración 134): versiones de una plantilla y su variante ligada. Antes de cada cambio se guarda cómo estaba
 * (solo si el texto, el nombre o la clasificación cambian); «Restaurar» vuelve a una versión y guarda también la actual,
 * así que nunca se pierde nada. La pareja es normal ↔ patológica y se liga en los dos sentidos.
 */
type F = Record<string, unknown>;
const P = 'puede_editar_pacs';
const COLS = 'nombre, clasificacion, tecnica_base, hallazgos_base, conclusion_base, recomendaciones_base';
export interface Nuevo { nombre: string; cl: string; tec: string; hal: string; con: string; rec: string }

/** Guarda cómo está la plantilla ahora si lo nuevo es distinto. Devuelve si guardó. */
export async function guardarVersion(c: Cliente, pid: number, uid: number, nuevo: Nuevo | null, motivo: string) {
  const a = await uno<F>(`SELECT ${COLS} FROM pacs.plantillas_informe WHERE id = :id FOR UPDATE`, { id: pid }, c);
  if (!a) return false;
  if (nuevo && s(a.nombre) === nuevo.nombre && s(a.clasificacion || 'normal') === nuevo.cl && htmlSeguro(a.tecnica_base) === nuevo.tec
    && htmlSeguro(a.hallazgos_base) === nuevo.hal && htmlSeguro(a.conclusion_base) === nuevo.con && htmlSeguro(a.recomendaciones_base) === nuevo.rec) return false;
  await ej(`INSERT INTO pacs.plantillas_versiones (plantilla_id, version, ${COLS}, motivo, creado_por)
    SELECT :id, coalesce((SELECT max(version) FROM pacs.plantillas_versiones WHERE plantilla_id = :id), 0) + 1, ${COLS}, :mot, :u
    FROM pacs.plantillas_informe WHERE id = :id`, { id: pid, mot: motivo, u: uid }, c);
  return true;
}

/** Liga la plantilla con su pareja (o la deja sin pareja con 0). La pareja tiene que ser de la otra clasificación. */
export async function ligarPareja(c: Cliente, pid: number, pareja: number, cl: string) {
  await ej('UPDATE pacs.plantillas_informe SET pareja_id = NULL WHERE (pareja_id = :id OR id = :id) AND id <> :par', { id: pid, par: pareja || 0 }, c);
  if (!pareja) return;
  if (pareja === pid) throw err('Una plantilla no puede ser su propia variante.');
  const o = await uno<F>('SELECT coalesce(clasificacion, \'normal\') AS cl, pareja_id FROM pacs.plantillas_informe WHERE id = :p AND deleted_at IS NULL', { p: pareja }, c);
  if (!o) throw err('La variante elegida no existe.', 404, 'no_encontrado');
  if (s(o.cl) === cl) throw err(`La variante tiene que ser ${cl === 'patologica' ? 'normal' : 'patológica'}.`);
  if (o.pareja_id && Number(o.pareja_id) !== pid) await ej('UPDATE pacs.plantillas_informe SET pareja_id = NULL WHERE id = :x', { x: o.pareja_id }, c);
  await ej('UPDATE pacs.plantillas_informe SET pareja_id = CASE WHEN id = :id THEN :par ELSE :id END WHERE id IN (:id, :par)', { id: pid, par: pareja }, c);
}

export async function versionesPlantilla(q: Quien, idp: unknown): Promise<{ versiones: VersionPlantillaPacs[] }> {
  exigir(puede(q, P), 'No tienes permiso para ver las versiones de las plantillas.');
  const r = await sel<F>(`SELECT v.id::int, v.version, v.nombre, coalesce(v.clasificacion, 'normal') AS cl, v.motivo, coalesce(u.nombre, '') AS autor,
      to_char(v.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS fecha, v.tecnica_base, v.hallazgos_base, v.conclusion_base, v.recomendaciones_base
    FROM pacs.plantillas_versiones v LEFT JOIN seguridad.usuarios u ON u.id = v.creado_por WHERE v.plantilla_id = :id ORDER BY v.version DESC LIMIT 50`, { id: idDe(idp) });
  return { versiones: r.map((x) => ({ id: Number(x.id), version: Number(x.version), nombre: s(x.nombre), clasificacion: x.cl === 'patologica' ? 'patologica' : 'normal',
    motivo: (x.motivo as string) || null, autor: s(x.autor), fecha: s(x.fecha), tecnica: htmlSeguro(x.tecnica_base), hallazgos: htmlSeguro(x.hallazgos_base),
    conclusion: htmlSeguro(x.conclusion_base), recomendaciones: htmlSeguro(x.recomendaciones_base) })) };
}

export async function restaurarPlantilla(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para editar plantillas.');
  const pid = idDe(i.plantilla_id), vid = idDe(i.version_id);
  const v = await tx(async (c) => {
    const ver = await uno<F>(`SELECT version, ${COLS} FROM pacs.plantillas_versiones WHERE id = :v AND plantilla_id = :id`, { v: vid, id: pid }, c);
    if (!ver) throw err('Versión no encontrada.', 404, 'no_encontrado');
    await guardarVersion(c, pid, q.uid, null, `Antes de restaurar la versión ${Number(ver.version)}`);
    await ej(`UPDATE pacs.plantillas_informe SET nombre = :n, tecnica_base = :t, hallazgos_base = :h, conclusion_base = :c, recomendaciones_base = :r
      WHERE id = :id AND deleted_at IS NULL`, { n: ver.nombre, t: ver.tecnica_base, h: ver.hallazgos_base, c: ver.conclusion_base, r: ver.recomendaciones_base, id: pid }, c);
    return Number(ver.version);
  });
  await log(q, 'pacs_plantilla_restaurar', `Plantilla de informe restaurada a la versión ${v}`, p, pid);
  return { ok: true, msg: `Se restauró la versión ${v}.` };
}
