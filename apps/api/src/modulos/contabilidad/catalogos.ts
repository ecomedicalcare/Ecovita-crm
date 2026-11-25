import type { CatalogoCtb, ItemCatalogo } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, s, type Quien } from '../tesoreria/comun';

/**
 * Catálogos de la Contabilidad (fin-8a; entidades del CRM): diarios (su código es el prefijo del número de asiento),
 * centros de costo, conceptos (de ingreso, gasto o ambos, con su cuenta por defecto) y tipos de pago (requiere
 * referencia; solo caja, solo banco o cualquiera). Crear, editar, activar / desactivar y eliminar si nunca se usó.
 */
type Def = { tabla: string; nombre: string; codigo: boolean; extra: string; usos: string };
const D: Record<CatalogoCtb, Def> = {
  diarios: { tabla: 'contabilidad.diarios', nombre: 'Diario', codigo: true, extra: `coalesce(t.tipo, '')`, usos: `(SELECT count(*) FROM contabilidad.asientos a WHERE a.diario_id = t.id)` },
  centros: { tabla: 'contabilidad.centros_costo', nombre: 'Centro de costo', codigo: true, extra: `''`,
    usos: `(SELECT count(*) FROM contabilidad.asientos a WHERE a.centro_costo_id = t.id) + (SELECT count(*) FROM contabilidad.gastos g WHERE g.centro_costo_id = t.id)` },
  conceptos: { tabla: 'contabilidad.conceptos', nombre: 'Concepto', codigo: true,
    extra: `coalesce(t.tipo, 'ambos') || '|' || coalesce(t.cuenta_id::text, '') || '|' || coalesce((SELECT codigo || ' — ' || nombre FROM contabilidad.cuentas WHERE id = t.cuenta_id), '')`,
    usos: `(SELECT count(*) FROM contabilidad.gastos g WHERE g.concepto_id = t.id) + (SELECT count(*) FROM contabilidad.asientos a WHERE a.concepto_id = t.id)` },
  tipos_pago: { tabla: 'contabilidad.tipos_pago', nombre: 'Tipo de pago', codigo: false, extra: `coalesce(t.restringe_cuenta, 'cualquiera') || '|' || coalesce(t.requiere_referencia, false)::text`,
    usos: `(SELECT count(*) FROM contabilidad.gastos g WHERE g.tipo_pago_id = t.id)` },
};
const cat = (v: unknown): CatalogoCtb => (v as CatalogoCtb) in D ? (v as CatalogoCtb) : 'diarios';

export async function listarCatalogo(q: Quien, c0: string | null): Promise<{ items: ItemCatalogo[] }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const d = D[cat(c0)];
  return { items: await sel<ItemCatalogo>(`SELECT t.id::int AS id, ${d.codigo ? `coalesce(t.codigo, '')` : `''`} AS codigo, t.nombre, coalesce(t.estatus, 'activo') = 'activo' AS activo,
    ${d.extra} AS extra, (${d.usos})::int AS usos FROM ${d.tabla} t WHERE t.deleted_at IS NULL ORDER BY ${d.codigo ? 't.codigo, ' : ''}t.nombre`) };
}

export async function guardarCatalogo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const c = cat(i.catalogo), d = D[c], id = Number(i.id) || 0;
  exigir(q, id ? 'puede_editar_contabilidad' : 'puede_crear_contabilidad', 'No tienes permiso.');
  const nombre = s(i.nombre).trim().slice(0, 120), codigo = s(i.codigo).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  if (nombre.length < 2) throw err('Escribe el nombre.');
  if (d.codigo && !codigo) throw err(c === 'diarios' ? 'Escribe el código del diario (es el prefijo del número de asiento, ej. DG).' : 'Escribe el código.');
  if (d.codigo && (await uno(`SELECT 1 AS x FROM ${d.tabla} WHERE upper(codigo) = :codigo AND id <> :id AND deleted_at IS NULL`, { codigo, id }))) throw err(`Ya existe un ${d.nombre.toLowerCase()} con el código ${codigo}.`);
  if (await uno(`SELECT 1 AS x FROM ${d.tabla} WHERE lower(nombre) = lower(:nombre) AND id <> :id AND deleted_at IS NULL`, { nombre, id })) throw err(`Ya existe uno con el nombre «${nombre}».`);
  const v: Record<string, unknown> = { nombre, codigo, id };
  let cols = 'nombre = :nombre' + (d.codigo ? ', codigo = :codigo' : '');
  if (c === 'diarios') { v.tipo = s(i.tipo).slice(0, 30) || 'general'; cols += ', tipo = :tipo'; }
  if (c === 'conceptos') { v.tipo = ['ingreso', 'gasto', 'ambos'].includes(s(i.tipo)) ? s(i.tipo) : 'gasto'; v.cuenta = Number(i.cuenta_id) || null; cols += ', tipo = :tipo, cuenta_id = :cuenta'; }
  if (c === 'tipos_pago') { v.rc = ['caja', 'banco'].includes(s(i.restringe)) ? s(i.restringe) : 'cualquiera'; v.rr = i.requiere_referencia === true; cols += ', restringe_cuenta = :rc, requiere_referencia = :rr'; }
  if (c === 'conceptos' && v.cuenta && !(await uno(`SELECT 1 AS x FROM contabilidad.cuentas WHERE id = :cuenta AND deleted_at IS NULL AND coalesce(permite_movimiento, true)`, v)))
    throw err('La cuenta elegida no existe o es de agrupación.');
  let nid = id;
  if (id) await ej(`UPDATE ${d.tabla} SET ${cols} WHERE id = :id`, v);
  else {
    const campos = cols.split(', ').map((x) => x.split(' = ')), r = await uno<{ id: number }>(`INSERT INTO ${d.tabla} (${campos.map((x) => x[0]).join(', ')}, estatus, creado_en)
      VALUES (${campos.map((x) => x[1]).join(', ')}, 'activo', now()) RETURNING id::int AS id`, v);
    nid = r!.id;
  }
  await registrarLog(q.uid, `catalogo_${c}`, 'contabilidad', `${id ? 'Editó' : 'Creó'} ${d.nombre.toLowerCase()} «${nombre}»`, p, { referencia: nid });
  return { id: nid, mensaje: `${d.nombre} ${id ? 'actualizado' : 'creado'}.` };
}

export async function accionCatalogo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso.');
  const c = cat(i.catalogo), d = D[c], id = Number(i.id) || 0, a = s(i.accion);
  const x = await uno<{ nombre: string; usos: number }>(`SELECT t.nombre, (${d.usos})::int AS usos FROM ${d.tabla} t WHERE t.id = :id AND t.deleted_at IS NULL`, { id });
  if (!x) throw err('Ya no existe.', 404, 'no_encontrado');
  if (a === 'activar' || a === 'desactivar') await ej(`UPDATE ${d.tabla} SET estatus = :e WHERE id = :id`, { e: a === 'activar' ? 'activo' : 'inactivo', id });
  else if (a === 'eliminar') {
    if (x.usos) throw err(`Ya se usó ${x.usos} vez(es): desactívalo en vez de eliminarlo.`);
    if (c === 'diarios' && (await uno(`SELECT 1 AS x FROM sistema.configuracion WHERE clave LIKE '%diario%' AND valor = :v`, { v: String(id) }))) throw err('Ese diario está elegido en Configuraciones › Contabilidad: cámbialo allí primero.');
    await ej(`UPDATE ${d.tabla} SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid });
  } else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `catalogo_${c}_${a}`, 'contabilidad', `${a} ${d.nombre.toLowerCase()} «${x.nombre}»`, p, { referencia: id });
  return { mensaje: a === 'eliminar' ? 'Eliminado.' : a === 'activar' ? 'Activado.' : 'Desactivado.' };
}
