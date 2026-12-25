import { cargoSchema, centroCostoSchema, departamentoSchema, eliminarEstructuraSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { duplicado, exigirEditar, idDe, validar, type Quien } from './comun';

/**
 * Estructura de la nómina (nom-1): departamentos, cargos con su escala salarial por nivel y centros de costo. No se borra
 * lo que tiene empleados activos: primero se les cambia el departamento, el cargo o el centro.
 */
const M = 'nomina';

export async function guardarDepartamento(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(departamentoSchema, i);
  try {
    const ok = d.id
      ? await ej(`UPDATE nomina.departamentos SET nombre = :n WHERE id = :id AND deleted_at IS NULL`, { n: d.nombre, id: d.id })
      : await ej(`INSERT INTO nomina.departamentos (nombre) VALUES (:n)`, { n: d.nombre });
    if (!ok) throw new HttpError(404, 'Ese departamento ya no existe: actualiza la lista.', 'no_encontrado');
  } catch (e) { duplicado(e, 'Ya hay un departamento con ese nombre.', 'nombre'); }
  await registrarLog(q.uid, 'departamento', M, `Departamento «${d.nombre}» guardado`, p);
  return { mensaje: 'Departamento guardado.' };
}

export async function guardarCentro(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(centroCostoSchema, i);
  try {
    const r = { c: d.codigo, n: d.nombre, id: d.id ?? 0 };
    const ok = d.id
      ? await ej(`UPDATE nomina.centros_costo SET codigo = :c, nombre = :n WHERE id = :id AND deleted_at IS NULL`, r)
      : await ej(`INSERT INTO nomina.centros_costo (codigo, nombre) VALUES (:c, :n)`, r);
    if (!ok) throw new HttpError(404, 'Ese centro de costo ya no existe: actualiza la lista.', 'no_encontrado');
  } catch (e) { duplicado(e, 'Ya hay un centro de costo con ese código.', 'codigo'); }
  await registrarLog(q.uid, 'centro_costo', M, `Centro de costo «${d.codigo} ${d.nombre}» guardado`, p);
  return { mensaje: 'Centro de costo guardado.' };
}

/** El cargo con sus niveles: los que no vienen se quitan (si ningún empleado activo los usa). */
export async function guardarCargo(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(cargoSchema, i);
  const nombres = d.niveles.map((n) => n.nivel.toLowerCase());
  if (new Set(nombres).size !== nombres.length) throw new HttpError(400, 'Hay dos niveles con el mismo nombre.', 'niveles');
  try {
    await tx(async (c) => {
      if (d.departamento_id && !(await uno(`SELECT 1 FROM nomina.departamentos WHERE id = :d AND deleted_at IS NULL`, { d: d.departamento_id }, c)))
        throw new HttpError(400, 'El departamento ya no existe.', 'departamento_id');
      const id = d.id
        ? (await uno<{ id: number }>(`UPDATE nomina.cargos SET nombre = :n, departamento_id = :d WHERE id = :id AND deleted_at IS NULL RETURNING id::int`,
          { n: d.nombre, d: d.departamento_id, id: d.id }, c))?.id
        : (await uno<{ id: number }>(`INSERT INTO nomina.cargos (nombre, departamento_id) VALUES (:n, :d) RETURNING id::int`,
          { n: d.nombre, d: d.departamento_id }, c))?.id;
      if (!id) throw new HttpError(404, 'Ese cargo ya no existe: actualiza la lista.', 'no_encontrado');
      const quedan = d.niveles.filter((n) => n.id).map((n) => n.id!);
      const usados = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.empleados WHERE deleted_at IS NULL AND estado = 'activo'
        AND nivel_id IN (SELECT id FROM nomina.cargo_niveles WHERE cargo_id = :c AND deleted_at IS NULL AND NOT (id = ANY(:q::bigint[])))`,
      { c: id, q: quedan }, c);
      if (usados?.n) throw new HttpError(409, 'Un nivel que quitaste lo tienen empleados activos: cámbiales el nivel primero.', 'niveles');
      await ej(`UPDATE nomina.cargo_niveles SET deleted_at = now() WHERE cargo_id = :c AND deleted_at IS NULL AND NOT (id = ANY(:q::bigint[]))`,
        { c: id, q: quedan }, c);
      for (const n of d.niveles) {
        const r = { c: id, id: n.id ?? 0, nv: n.nivel, mi: n.minimo, ma: n.maximo };
        if (n.id) await ej(`UPDATE nomina.cargo_niveles SET nivel = :nv, minimo = :mi, maximo = :ma WHERE id = :id AND cargo_id = :c AND deleted_at IS NULL`, r, c);
        else await ej(`INSERT INTO nomina.cargo_niveles (cargo_id, nivel, minimo, maximo) VALUES (:c, :nv, :mi, :ma)`, r, c);
      }
    });
  } catch (e) { duplicado(e, 'Ya hay un cargo con ese nombre.', 'nombre'); }
  await registrarLog(q.uid, 'cargo', M, `Cargo «${d.nombre}» guardado con ${d.niveles.length} nivel(es)`, p);
  return { mensaje: 'Cargo guardado.' };
}

const TABLAS = {
  departamento: ['nomina.departamentos', 'departamento_id', 'departamento'],
  cargo: ['nomina.cargos', 'cargo_id', 'cargo'],
  centro: ['nomina.centros_costo', 'centro_costo_id', 'centro de costo'],
} as const;

export async function eliminarEstructura(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const { id, tipo: t } = validar(eliminarEstructuraSchema, i);
  const [tabla, col, nombre] = TABLAS[t];
  const usan = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.empleados WHERE ${col} = :id AND estado = 'activo' AND deleted_at IS NULL`, { id });
  if (usan?.n) throw new HttpError(409, `Este ${nombre} lo tienen ${usan.n} empleado(s) activo(s): cámbialos primero.`, 'en_uso');
  if (t === 'departamento') {
    const cargos = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.cargos WHERE departamento_id = :id AND deleted_at IS NULL`, { id });
    if (cargos?.n) throw new HttpError(409, `Este departamento tiene ${cargos.n} cargo(s): muévelos primero.`, 'en_uso');
  }
  const ok = await ej(`UPDATE ${tabla} SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!ok) throw new HttpError(404, 'Ese registro ya no existe: actualiza la lista.', 'no_encontrado');
  await registrarLog(q.uid, 'eliminar', M, `${nombre[0]!.toUpperCase()}${nombre.slice(1)} ${id} eliminado`, p, { referencia: id });
  return { mensaje: 'Eliminado.' };
}
