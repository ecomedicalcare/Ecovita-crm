import type { DatosEmpresa, FiltrosEmp } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, permisosEmp, type Quien } from './acceso';
import { dondeEmp } from './lista';

/** crear_empresa, editar_empresa, toggle_activo_empresa, eliminar_empresa, eliminar_masivo_empresas, eliminar_todo_empresas. */
const nulo = (v: string) => (v.trim() === '' ? null : v.trim());

/** RNC repetido en otra empresa (sin guiones ni espacios), como validarEmpresaPost. */
async function rncLibre(rnc: string, id: number) {
  if (!rnc) return;
  const d = await uno<{ nombre: string }>(`SELECT nombre FROM ocupacional.empresas WHERE regexp_replace(coalesce(rnc, ''), '[-\\s]', '', 'g') = regexp_replace(:rnc, '[-\\s]', '', 'g')
    AND id <> :id AND deleted_at IS NULL LIMIT 1`, { rnc, id });
  if (d) throw new HttpError(409, `Ese RNC ya está registrado en «${d.nombre}».`, 'rnc_repetido');
}
const valores = (d: DatosEmpresa) => ({
  nombre: d.nombre, nc: nulo(d.nombre_comercial), rnc: nulo(d.rnc), sector: nulo(d.sector), cant: d.cantidad_empleados, tel: nulo(d.telefono), email: nulo(d.email),
  cn: nulo(d.contacto_nombre), cc: nulo(d.contacto_cargo), ce: nulo(d.contacto_email), ct: nulo(d.contacto_telefono), dir: nulo(d.direccion), notas: nulo(d.notas),
});

export async function crearEmp(q: Quien, d: DatosEmpresa, p: Peticion) {
  exigir(permisosEmp(q).crear, 'Solo el superadministrador registra empresas.');
  await rncLibre(d.rnc, 0);
  const r = await uno<{ id: number }>(`INSERT INTO ocupacional.empresas (nombre, nombre_comercial, rnc, sector, cantidad_empleados, telefono, email, contacto_nombre,
      contacto_cargo, contacto_email, contacto_telefono, direccion, notas, activo, creado_por)
    VALUES (:nombre, :nc, :rnc, :sector, :cant, :tel, :email, :cn, :cc, :ce, :ct, :dir, :notas, true, :yo) RETURNING id::int`, { ...valores(d), yo: q.uid });
  await registrarLog(q.uid, 'crear', 'empresas', `Empresa «${d.nombre}» creada`, p, { referencia: r!.id });
  return { id: r!.id, mensaje: `Empresa «${d.nombre}» registrada.` };
}

export async function editarEmp(q: Quien, id: number, d: DatosEmpresa, p: Peticion) {
  exigir(permisosEmp(q).editar, 'Solo el superadministrador edita empresas.');
  await rncLibre(d.rnc, id);
  const n = await ej(`UPDATE ocupacional.empresas SET nombre = :nombre, nombre_comercial = :nc, rnc = :rnc, sector = :sector, cantidad_empleados = :cant, telefono = :tel,
      email = :email, contacto_nombre = :cn, contacto_cargo = :cc, contacto_email = :ce, contacto_telefono = :ct, direccion = :dir, notas = :notas
    WHERE id = :id AND deleted_at IS NULL`, { ...valores(d), id });
  if (!n) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  await registrarLog(q.uid, 'editar', 'empresas', `Empresa #${id} actualizada`, p, { referencia: id });
  return { id, mensaje: 'Datos de la empresa guardados.' };
}

export async function alternarActivo(q: Quien, id: number, p: Peticion) {
  exigir(permisosEmp(q).editar, 'Solo el superadministrador activa o desactiva empresas.');
  const r = await uno<{ activo: boolean; nombre: string }>(`UPDATE ocupacional.empresas SET activo = NOT coalesce(activo, true) WHERE id = :id AND deleted_at IS NULL
    RETURNING activo, nombre`, { id });
  if (!r) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  await registrarLog(q.uid, 'toggle_activo', 'empresas', `Empresa #${id} → ${r.activo ? 'activa' : 'inactiva'}`, p, { referencia: id });
  return { activo: r.activo, mensaje: r.activo ? `«${r.nombre}» activada.` : `«${r.nombre}» desactivada.` };
}

/** A la papelera: una (con motivo), la selección o todo lo que coincide con el filtro (todas las páginas). */
export async function eliminarEmp(q: Quien, o: { ids?: number[]; todo?: Omit<FiltrosEmp, 'orden' | 'p'>; motivo: string }, p: Peticion) {
  exigir(permisosEmp(q).eliminar, 'Solo el superadministrador elimina empresas.');
  let w: string, r: Record<string, unknown>;
  if (o.todo) ({ w, r } = dondeEmp(o.todo));
  else {
    const ids = [...new Set((o.ids ?? []).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 1000);
    if (!ids.length) throw new HttpError(400, 'No se eligió ninguna empresa.', 'sin_ids');
    (w = 'e.id = ANY(:ids::bigint[]) AND e.deleted_at IS NULL'), (r = { ids });
  }
  const borradas = await sel<{ id: number }>(`UPDATE ocupacional.empresas e SET deleted_at = now(), deleted_by = :yo, motivo_borrado = :mot WHERE ${w} RETURNING e.id::int`,
    { ...r, yo: q.uid, mot: o.motivo.slice(0, 300) || null });
  const n = borradas.length;
  await registrarLog(q.uid, o.todo ? 'eliminar_todo' : n > 1 ? 'eliminar_masivo' : 'eliminar', 'empresas',
    `${n} empresa(s) a la papelera${o.todo ? ` (filtro ${JSON.stringify(o.todo)})` : `: ${borradas.map((b) => b.id).join(', ')}`}${o.motivo ? ` · ${o.motivo}` : ''}`, p);
  return { eliminadas: n, ids: borradas.map((b) => b.id), mensaje: n === 1 ? 'Empresa movida a la papelera.' : `${n} empresas movidas a la papelera.` };
}
