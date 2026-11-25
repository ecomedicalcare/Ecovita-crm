import { TIPOS_CUENTA_CTB, type CuentaCtb, type TipoCuentaCtb } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { recargarConfig } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { err, exigir, r2, s, type Quien } from '../tesoreria/comun';
import { AJUSTES_BASE, CATALOGO_RD, DIARIOS_BASE, datosCuenta } from './catalogoBase';

/**
 * Plan de cuentas (fin-8a; entidad «cuenta» del CRM): árbol por código con el saldo de cada cuenta (saldo inicial con su
 * naturaleza + asientos confirmados) y el de sus grupos sumado, crear / editar (código único, tipo y naturaleza, padre,
 * si recibe movimientos), activar / desactivar, eliminar si nunca tuvo movimientos, y cargar el catálogo base de RD.
 */
export const SALDO_CTA = (hasta = 'current_date') => `(coalesce(c.saldo_inicial, 0) + coalesce((SELECT sum(CASE WHEN c.naturaleza = 'acreedora' THEN d.haber - d.debe ELSE d.debe - d.haber END)
  FROM contabilidad.asientos_detalle d JOIN contabilidad.asientos a ON a.id = d.asiento_id WHERE d.cuenta_id = c.id AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND d.deleted_at IS NULL AND a.fecha <= ${hasta}), 0))`;
export const FILA_CTA = `c.id::int AS id, coalesce(c.codigo, '') AS codigo, c.nombre, coalesce(c.tipo, 'activo') AS tipo, coalesce(c.naturaleza, 'deudora') AS naturaleza,
  c.cuenta_padre_id::int AS padre_id, coalesce(c.nivel, 1) AS nivel, coalesce(c.permite_movimiento, true) AS movimiento, coalesce(c.saldo_inicial, 0)::float AS saldo_inicial,
  coalesce(c.estatus, 'activo') = 'activo' AS activa, ${SALDO_CTA()}::float AS saldo,
  (SELECT count(*)::int FROM contabilidad.asientos_detalle d WHERE d.cuenta_id = c.id AND d.deleted_at IS NULL) AS lineas,
  (SELECT count(*)::int FROM contabilidad.cuentas h WHERE h.cuenta_padre_id = c.id AND h.deleted_at IS NULL) AS hijos`;

export async function planCuentas(q: Quien): Promise<{ items: CuentaCtb[] }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const items = await sel<CuentaCtb>(`SELECT ${FILA_CTA} FROM contabilidad.cuentas c WHERE c.deleted_at IS NULL ORDER BY c.codigo, c.nombre`);
  // Los grupos muestran la suma de sus hijas (de abajo hacia arriba)
  const porId = new Map(items.map((c) => [c.id, c]));
  // Una subcuenta «contra» (naturaleza distinta de la del grupo: depreciación acumulada, descuentos) resta en vez de sumar
  for (const c of [...items].sort((a, b) => b.codigo.length - a.codigo.length)) {
    const pa = c.padre_id ? porId.get(c.padre_id) : undefined;
    if (pa && !pa.movimiento) pa.saldo = r2(pa.saldo + (pa.naturaleza === c.naturaleza ? c.saldo : -c.saldo));
  }
  return { items };
}

export async function guardarCuenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0;
  exigir(q, id ? 'puede_editar_contabilidad' : 'puede_crear_contabilidad', 'No tienes permiso para el plan de cuentas.');
  const codigo = s(i.codigo).trim().replace(/\s+/g, '').slice(0, 20), nombre = s(i.nombre).trim().slice(0, 150);
  const tipo = (TIPOS_CUENTA_CTB.find(([k]) => k === i.tipo)?.[0] ?? '') as TipoCuentaCtb | '';
  const naturaleza = i.naturaleza === 'acreedora' ? 'acreedora' : 'deudora', padre = Number(i.padre_id) || null, mov = i.movimiento !== false;
  if (!/^[0-9A-Za-z.-]+$/.test(codigo)) throw err('Escribe el código (números, puntos o guiones).');
  if (nombre.length < 2) throw err('Escribe el nombre de la cuenta.');
  if (!tipo) throw err('Elige el tipo de cuenta.');
  if (await uno(`SELECT 1 AS x FROM contabilidad.cuentas WHERE lower(codigo) = lower(:codigo) AND id <> :id AND deleted_at IS NULL`, { codigo, id })) throw err(`Ya existe una cuenta con el código ${codigo}.`);
  let nivel = 1;
  if (padre) {
    const pa = await uno<{ nivel: number; tipo: string; mov: boolean }>(`SELECT coalesce(nivel, 1) AS nivel, tipo, coalesce(permite_movimiento, true) AS mov FROM contabilidad.cuentas WHERE id = :padre AND deleted_at IS NULL`, { padre });
    if (!pa) throw err('La cuenta padre no existe.');
    if (padre === id) throw err('Una cuenta no puede ser su propio padre.');
    if (pa.tipo !== tipo) throw err('La cuenta debe ser del mismo tipo que su cuenta padre.');
    nivel = pa.nivel + 1;
  }
  const r = await tx(async (c) => {
    if (id) {
      const a = await uno<{ lineas: number; tipo: string; mov: boolean }>(`SELECT (SELECT count(*)::int FROM contabilidad.asientos_detalle d WHERE d.cuenta_id = c.id AND d.deleted_at IS NULL) AS lineas, tipo,
        coalesce(permite_movimiento, true) AS mov FROM contabilidad.cuentas c WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
      if (!a) throw err('Esa cuenta ya no existe.', 404, 'no_encontrado');
      if (a.lineas && a.tipo !== tipo) throw err('La cuenta ya tiene movimientos: no se le cambia el tipo.');
      if (a.lineas && !mov) throw err('La cuenta ya tiene movimientos: no puede volverse de agrupación.');
      await ej(`UPDATE contabilidad.cuentas SET codigo = :codigo, nombre = :nombre, tipo = :tipo, naturaleza = :nat, cuenta_padre_id = :padre, nivel = :nivel, permite_movimiento = :mov,
        saldo_inicial = :si WHERE id = :id`, { codigo, nombre, tipo, nat: naturaleza, padre, nivel, mov, si: r2(Number(i.saldo_inicial) || 0), id }, c);
      return id;
    }
    if (padre) await ej(`UPDATE contabilidad.cuentas SET permite_movimiento = false WHERE id = :padre AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos_detalle d WHERE d.cuenta_id = :padre)`, { padre }, c);
    return (await uno<{ id: number }>(`INSERT INTO contabilidad.cuentas (codigo, nombre, tipo, naturaleza, cuenta_padre_id, nivel, permite_movimiento, saldo_inicial, estatus, creado_por, creado_en)
      VALUES (:codigo, :nombre, :tipo, :nat, :padre, :nivel, :mov, :si, 'activo', :u, now()) RETURNING id::int AS id`, { codigo, nombre, tipo, nat: naturaleza, padre, nivel, mov, si: r2(Number(i.saldo_inicial) || 0), u: q.uid }, c))!.id;
  });
  await registrarLog(q.uid, id ? 'editar_cuenta' : 'crear_cuenta', 'contabilidad', `${id ? 'Editó' : 'Creó'} la cuenta ${codigo} — ${nombre}`, p, { referencia: r });
  return { id: r, mensaje: id ? 'Cuenta actualizada.' : 'Cuenta creada.' };
}

export async function accionCuenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para el plan de cuentas.');
  const id = Number(i.id) || 0, a = s(i.accion);
  const c = await uno<{ codigo: string; nombre: string; lineas: number; hijos: number; usada: boolean }>(`SELECT codigo, nombre,
      (SELECT count(*)::int FROM contabilidad.asientos_detalle d WHERE d.cuenta_id = c.id AND d.deleted_at IS NULL) AS lineas,
      (SELECT count(*)::int FROM contabilidad.cuentas h WHERE h.cuenta_padre_id = c.id AND h.deleted_at IS NULL) AS hijos,
      EXISTS (SELECT 1 FROM sistema.configuracion k WHERE k.valor = c.id::text AND (k.clave LIKE '%cuenta%')) AS usada
    FROM contabilidad.cuentas c WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!c) throw err('Esa cuenta ya no existe.', 404, 'no_encontrado');
  if (a === 'desactivar' || a === 'activar') await ej(`UPDATE contabilidad.cuentas SET estatus = :e WHERE id = :id`, { e: a === 'activar' ? 'activo' : 'inactivo', id });
  else if (a === 'eliminar') {
    if (c.lineas) throw err('La cuenta tiene movimientos: desactívala en vez de eliminarla.');
    if (c.hijos) throw err('La cuenta tiene subcuentas: elimínalas o muévelas primero.');
    if (c.usada) throw err('La cuenta está elegida en Configuraciones › Contabilidad o Compras: cámbiala allí primero.');
    await ej(`UPDATE contabilidad.cuentas SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid });
  } else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `${a}_cuenta`, 'contabilidad', `${a === 'eliminar' ? 'Eliminó' : a === 'activar' ? 'Activó' : 'Desactivó'} la cuenta ${c.codigo} — ${c.nombre}`, p, { referencia: id });
  return { mensaje: a === 'eliminar' ? 'Cuenta eliminada.' : a === 'activar' ? 'Cuenta activada.' : 'Cuenta desactivada: ya no se elige en asientos nuevos.' };
}

/** Carga el catálogo base de RD (sin pisar códigos existentes), los diarios base y llena los ajustes automáticos vacíos. */
export async function cargarCatalogoBase(q: Quien, p: Peticion) {
  exigir(q, 'puede_crear_contabilidad', 'No tienes permiso para el plan de cuentas.');
  const r = await tx(async (c) => {
    const ids = new Map((await sel<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.cuentas WHERE deleted_at IS NULL`, {}, c)).map((x) => [x.codigo, x.id]));
    let cuentas = 0, diarios = 0, ajustes = 0;
    for (const [codigo, nombre] of CATALOGO_RD) {
      if (ids.has(codigo)) continue;
      const d = datosCuenta(codigo);
      ids.set(codigo, (await uno<{ id: number }>(`INSERT INTO contabilidad.cuentas (codigo, nombre, tipo, naturaleza, cuenta_padre_id, nivel, permite_movimiento, saldo_inicial, estatus, creado_por, creado_en)
        VALUES (:codigo, :nombre, :tipo, :naturaleza, :padre, :nivel, :movimiento, 0, 'activo', :u, now()) RETURNING id::int AS id`, { codigo, nombre, ...d, padre: d.padre ? ids.get(d.padre) ?? null : null, u: q.uid }, c))!.id);
      cuentas++;
    }
    const dids = new Map((await sel<{ id: number; codigo: string }>(`SELECT id::int AS id, upper(codigo) AS codigo FROM contabilidad.diarios WHERE deleted_at IS NULL`, {}, c)).map((x) => [x.codigo, x.id]));
    for (const [codigo, nombre, tipo] of DIARIOS_BASE) {
      if (dids.has(codigo)) continue;
      dids.set(codigo, (await uno<{ id: number }>(`INSERT INTO contabilidad.diarios (codigo, nombre, tipo, estatus, creado_en) VALUES (:codigo, :nombre, :tipo, 'activo', now()) RETURNING id::int AS id`, { codigo, nombre, tipo }, c))!.id);
      diarios++;
    }
    for (const [clave, v] of AJUSTES_BASE) {
      const val = v.startsWith('d:') ? dids.get(v.slice(2)) : ids.get(v.slice(2));
      if (!val || (await uno(`SELECT 1 AS x FROM sistema.configuracion WHERE clave = :clave AND coalesce(nullif(valor, ''), '0') <> '0'`, { clave }, c))) continue;
      await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria) VALUES (:clave, :val, 'string', 'contabilidad') ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { clave, val: String(val) }, c);
      ajustes++;
    }
    return { cuentas, diarios, ajustes };
  });
  recargarConfig(); // los ajustes automáticos recién elegidos se ven al instante (la caché dura 60 s)
  await registrarLog(q.uid, 'catalogo_base', 'contabilidad', `Cargó el catálogo base: ${r.cuentas} cuentas, ${r.diarios} diarios y ${r.ajustes} ajustes automáticos`, p);
  return { ...r, mensaje: `Listo: ${r.cuentas} cuentas, ${r.diarios} diarios y ${r.ajustes} cuentas automáticas elegidas. Revísalo con tu contador.` };
}
