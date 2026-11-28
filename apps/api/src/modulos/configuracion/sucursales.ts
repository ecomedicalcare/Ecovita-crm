import type { DatosSucursales } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigirCfg, s, type Quien } from './comun';

/**
 * Configuraciones › Finanzas › Sucursales y vendedores (fac-1, docs/plan-facturacion-sucursales.md). Lo borrado va con
 * deleted_at; lo que ya está en facturas no se borra (se desactiva), para que el impreso y los reportes no pierdan el dato.
 */
const TAB = 'sucursales';
const txt = (v: unknown, n: number) => s(v).trim().slice(0, n);

export async function leerSucursales(q: Quien): Promise<DatosSucursales> {
  exigirCfg(q, TAB);
  const [sucursales, tipos, vendedores, usuarios, almacenes, centros] = await Promise.all([
    sel<DatosSucursales['sucursales'][number]>(`SELECT s.id::int AS id, coalesce(s.codigo, '') AS codigo, s.nombre, coalesce(s.direccion, '') AS direccion, coalesce(s.telefono, '') AS telefono,
        coalesce(s.correo, '') AS correo, s.almacen_id::int AS almacen_id, coalesce(a.nombre, '') AS almacen, s.centro_costo_id::int AS centro_costo_id, coalesce(c.nombre, '') AS centro_costo,
        s.principal, s.activo, (SELECT count(*)::int FROM ventas.documentos d WHERE d.sucursal_id = s.id AND d.deleted_at IS NULL) AS facturas
      FROM finanzas.sucursales s LEFT JOIN inventario.almacenes a ON a.id = s.almacen_id LEFT JOIN contabilidad.centros_costo c ON c.id = s.centro_costo_id
      WHERE s.deleted_at IS NULL ORDER BY s.principal DESC, s.orden, s.nombre`),
    sel<DatosSucursales['tipos'][number]>(`SELECT t.id::int AS id, t.nombre, t.activo,
        (SELECT count(*)::int FROM finanzas.vendedores v WHERE v.tipo_id = t.id AND v.deleted_at IS NULL) AS vendedores
      FROM finanzas.tipos_vendedor t WHERE t.deleted_at IS NULL ORDER BY t.orden, t.nombre`),
    sel<DatosSucursales['vendedores'][number]>(`SELECT v.id::int AS id, v.usuario_id::int AS usuario_id, coalesce(u.nombre, '') AS usuario, v.nombre, v.tipo_id::int AS tipo_id,
        coalesce(t.nombre, '') AS tipo, v.sucursal_id::int AS sucursal_id, coalesce(su.nombre, '') AS sucursal, v.activo,
        (SELECT count(*)::int FROM ventas.documentos d WHERE d.vendedor_id = v.id AND d.deleted_at IS NULL) AS facturas
      FROM finanzas.vendedores v LEFT JOIN seguridad.usuarios u ON u.id = v.usuario_id LEFT JOIN finanzas.tipos_vendedor t ON t.id = v.tipo_id
        LEFT JOIN finanzas.sucursales su ON su.id = v.sucursal_id
      WHERE v.deleted_at IS NULL ORDER BY v.activo DESC, v.nombre`),
    sel<{ id: number; nombre: string }>(`SELECT id::int AS id, coalesce(nullif(btrim(nombre), ''), usuario) AS nombre FROM seguridad.usuarios
      WHERE deleted_at IS NULL AND coalesce(activo, true) ORDER BY 2`),
    sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM inventario.almacenes WHERE deleted_at IS NULL AND activo ORDER BY orden, nombre`),
    sel<{ id: number; nombre: string }>(`SELECT id::int AS id, coalesce(codigo || ' · ', '') || coalesce(nombre, '') AS nombre FROM contabilidad.centros_costo
      WHERE deleted_at IS NULL ORDER BY codigo NULLS LAST, nombre`),
  ]);
  return { sucursales, tipos, vendedores, usuarios, almacenes, centros };
}

export async function guardarSucursal(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, TAB);
  const id = Number(i.id) || 0;
  const v = { id, codigo: txt(i.codigo, 20) || null, nombre: txt(i.nombre, 120), dir: txt(i.direccion, 250) || null, tel: txt(i.telefono, 40) || null,
    correo: txt(i.correo, 150) || null, alm: Number(i.almacen_id) || null, cc: Number(i.centro_costo_id) || null, principal: !!i.principal, uid: q.uid };
  if (!v.nombre) throw err('Escribe el nombre de la sucursal.');
  const rep = await uno(`SELECT 1 FROM finanzas.sucursales WHERE lower(nombre) = lower(:nombre) AND id <> :id AND deleted_at IS NULL`, v);
  if (rep) throw err('Ya hay una sucursal con ese nombre.');
  await tx(async (t) => {
    if (v.principal) await ej(`UPDATE finanzas.sucursales SET principal = false WHERE principal AND id <> :id`, v, t);
    if (id) {
      const ya = await uno<{ principal: boolean }>(`SELECT principal FROM finanzas.sucursales WHERE id = :id AND deleted_at IS NULL`, v, t);
      if (!ya) throw err('Esa sucursal ya no existe.', 404);
      if (ya.principal && !v.principal) throw err('Siempre hay una sucursal principal: marca otra como principal en vez de quitarle la marca a esta.');
      await ej(`UPDATE finanzas.sucursales SET codigo = :codigo, nombre = :nombre, direccion = :dir, telefono = :tel, correo = :correo, almacen_id = :alm,
        centro_costo_id = :cc, principal = :principal, actualizado_en = now() WHERE id = :id`, v, t);
    } else await ej(`INSERT INTO finanzas.sucursales (codigo, nombre, direccion, telefono, correo, almacen_id, centro_costo_id, principal, creado_por)
      VALUES (:codigo, :nombre, :dir, :tel, :correo, :alm, :cc, :principal, :uid)`, v, t);
  });
  await registrarLog(q.uid, id ? 'sucursal_editar' : 'sucursal_nueva', 'finanzas', `${id ? 'Editó' : 'Agregó'} la sucursal ${v.nombre}`, p, { nuevos: v });
  return { mensaje: id ? 'Sucursal actualizada.' : `Sucursal «${v.nombre}» agregada.` };
}

export async function guardarTipoVendedor(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, TAB);
  const id = Number(i.id) || 0, nombre = txt(i.nombre, 60);
  if (!nombre) throw err('Escribe el nombre del tipo de vendedor.');
  if (await uno(`SELECT 1 FROM finanzas.tipos_vendedor WHERE lower(nombre) = lower(:nombre) AND id <> :id AND deleted_at IS NULL`, { nombre, id })) throw err('Ese tipo ya existe.');
  if (id) await ej(`UPDATE finanzas.tipos_vendedor SET nombre = :nombre WHERE id = :id AND deleted_at IS NULL`, { nombre, id });
  else await ej(`INSERT INTO finanzas.tipos_vendedor (nombre, orden) VALUES (:nombre, (SELECT coalesce(max(orden), 0) + 1 FROM finanzas.tipos_vendedor))`, { nombre });
  await registrarLog(q.uid, 'tipo_vendedor', 'finanzas', `${id ? 'Renombró' : 'Agregó'} el tipo de vendedor ${nombre}`, p);
  return { mensaje: id ? 'Tipo actualizado.' : `Tipo «${nombre}» agregado.` };
}

export async function guardarVendedor(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, TAB);
  const id = Number(i.id) || 0, usuario = Number(i.usuario_id) || null;
  let nombre = txt(i.nombre, 120);
  if (usuario && !nombre) nombre = (await uno<{ n: string }>(`SELECT coalesce(nullif(btrim(nombre), ''), usuario) AS n FROM seguridad.usuarios WHERE id = :u`, { u: usuario }))?.n ?? '';
  if (!nombre) throw err('Elige el usuario o escribe el nombre del vendedor.');
  const v = { id, usuario, nombre, tipo: Number(i.tipo_id) || null, suc: Number(i.sucursal_id) || null, uid: q.uid };
  if (usuario && (await uno(`SELECT 1 FROM finanzas.vendedores WHERE usuario_id = :usuario AND id <> :id AND deleted_at IS NULL`, v))) throw err('Ese usuario ya es vendedor: edítalo en la lista.');
  if (id) await ej(`UPDATE finanzas.vendedores SET usuario_id = :usuario, nombre = :nombre, tipo_id = :tipo, sucursal_id = :suc, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL`, v);
  else await ej(`INSERT INTO finanzas.vendedores (usuario_id, nombre, tipo_id, sucursal_id, creado_por) VALUES (:usuario, :nombre, :tipo, :suc, :uid)`, v);
  await registrarLog(q.uid, id ? 'vendedor_editar' : 'vendedor_nuevo', 'finanzas', `${id ? 'Editó' : 'Agregó'} el vendedor ${nombre}`, p, { nuevos: v });
  return { mensaje: id ? 'Vendedor actualizado.' : `Vendedor «${nombre}» agregado.` };
}

const TABLAS = { sucursal: ['finanzas.sucursales', 'sucursal_id', 'la sucursal'], tipo: ['finanzas.tipos_vendedor', '', 'el tipo'], vendedor: ['finanzas.vendedores', 'vendedor_id', 'el vendedor'] } as const;

/** Activar / desactivar o eliminar (solo si nunca se usó en una factura; la principal no se toca). */
export async function accionSucursales(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, TAB);
  const que = s(i.que) as keyof typeof TABLAS, id = Number(i.id) || 0, a = s(i.accion);
  const def = TABLAS[que];
  if (!def) throw err('Acción no reconocida.');
  const [tabla, col, art] = def;
  const x = await uno<{ activo: boolean; principal?: boolean }>(`SELECT activo${que === 'sucursal' ? ', principal' : ''} FROM ${tabla} WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!x) throw err(`${art[0]!.toUpperCase()}${art.slice(1)} ya no existe.`, 404);
  if (x.principal) throw err('La sucursal principal no se desactiva ni se elimina: marca otra como principal primero.');
  let msg: string;
  if (a === 'alternar') { await ej(`UPDATE ${tabla} SET activo = NOT activo WHERE id = :id`, { id }); msg = x.activo ? 'Desactivado: ya no sale al facturar.' : 'Activado.'; }
  else if (a === 'eliminar') {
    const usado = col ? await uno(`SELECT 1 FROM ventas.documentos WHERE ${col} = :id LIMIT 1`, { id })
      : await uno(`SELECT 1 FROM finanzas.vendedores WHERE tipo_id = :id AND deleted_at IS NULL LIMIT 1`, { id });
    if (usado) throw err(`Ya se usó ${col ? 'en facturas' : 'en vendedores'}: desactívalo en vez de eliminarlo.`);
    await ej(`UPDATE ${tabla} SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }); msg = 'Eliminado.';
  } else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `${que}_${a}`, 'finanzas', `${msg} (${art}, id ${id})`, p);
  return { mensaje: msg };
}
