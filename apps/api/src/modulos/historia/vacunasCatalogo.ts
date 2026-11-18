import type { VacunaCatalogo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { exigir, log, puede, type Quien } from './comun';
import { txt } from './util';

/**
 * Catálogo de vacunas de la pestaña Vacunas (paso 6 del plan de Documentos médicos). Lo ve quien ve la historia clínica;
 * lo edita quien configura la Historia clínica (Configuraciones por sección › Historia clínica, como perm_cfg_puede('hc')).
 * Borrar es lógico (deleted_at): las vacunas ya registradas en los expedientes guardan su nombre y no cambian.
 */
const COLS = 'id::int, nombre, previene, dosis, refuerzo_meses, notas, orden, activo';
export const puedeCatalogo = (q: Quien) => puede(q, 'puede_configurar_sistema') && puede(q, 'puede_cfg_hc');

export async function catalogoVacunas(todas = false): Promise<VacunaCatalogo[]> {
  return sel<VacunaCatalogo & Record<string, unknown>>(`SELECT ${COLS} FROM clinico.vacunas_catalogo WHERE deleted_at IS NULL ${todas ? '' : 'AND activo'}
    ORDER BY orden, lower(nombre)`).catch(() => []);
}

export async function catalogoGuardar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puedeCatalogo(q), 'Para cambiar el catálogo necesitas «Configuraciones por sección › Historia clínica».');
  const nombre = txt(i.nombre, 100);
  if (!nombre) throw new HttpError(400, 'Escribe el nombre de la vacuna.', 'validacion');
  const meses = i.refuerzo_meses === '' || i.refuerzo_meses == null ? null : Math.round(Number(i.refuerzo_meses));
  if (meses !== null && (!Number.isFinite(meses) || meses < 1 || meses > 600)) throw new HttpError(400, 'El refuerzo va en meses (1 a 600) o se deja vacío.', 'validacion');
  const v = { nombre, previene: txt(i.previene, 160), dosis: txt(i.dosis, 120), meses, notas: txt(i.notas, 500), orden: Math.max(0, Math.min(999, Math.round(Number(i.orden) || 0))),
    activo: i.activo !== false, u: q.uid };
  const id = Number(i.id) || 0;
  const repetida = await uno(`SELECT 1 AS x FROM clinico.vacunas_catalogo WHERE lower(nombre) = lower(:nombre) AND deleted_at IS NULL AND id <> :id`, { nombre, id });
  if (repetida) throw new HttpError(400, `«${nombre}» ya está en el catálogo.`, 'validacion');
  if (id) {
    const n = await ej(`UPDATE clinico.vacunas_catalogo SET nombre = :nombre, previene = :previene, dosis = :dosis, refuerzo_meses = :meses, notas = :notas, orden = :orden,
      activo = :activo, actualizado_en = now(), actualizado_por = :u WHERE id = :id AND deleted_at IS NULL`, { ...v, id });
    if (!n) throw new HttpError(400, 'Esa vacuna ya no está en el catálogo.', 'validacion');
  } else {
    await ej(`INSERT INTO clinico.vacunas_catalogo (nombre, previene, dosis, refuerzo_meses, notas, orden, activo, creado_por)
      VALUES (:nombre, :previene, :dosis, :meses, :notas, :orden, :activo, :u)`, v);
  }
  await log(q, 'vacuna_catalogo', `Catálogo de vacunas: ${id ? 'editó' : 'agregó'} «${nombre}»`, p);
  return { ok: true as const, msg: id ? 'Vacuna del catálogo actualizada.' : 'Vacuna agregada al catálogo.' };
}

export async function catalogoQuitar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puedeCatalogo(q), 'Para cambiar el catálogo necesitas «Configuraciones por sección › Historia clínica».');
  const id = Number(i.id) || 0;
  const r = await uno<{ nombre: string }>(`UPDATE clinico.vacunas_catalogo SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { id, u: q.uid });
  if (!r) throw new HttpError(400, 'Esa vacuna ya no está en el catálogo.', 'validacion');
  await log(q, 'vacuna_catalogo', `Catálogo de vacunas: quitó «${r.nombre}»`, p);
  return { ok: true as const, msg: `«${r.nombre}» salió del catálogo. Las vacunas ya registradas no cambian.` };
}
