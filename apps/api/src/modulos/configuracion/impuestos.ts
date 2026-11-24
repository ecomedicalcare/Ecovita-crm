import { TIPOS_IMPUESTO, type Impuesto } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigirCfg, s, type Quien } from './comun';

/**
 * Configuraciones › Finanzas › Impuestos (fin-1, docs/plan-finanzas.md): el catálogo de ITBIS, propina, ISC y retenciones
 * (finanzas.impuestos). Un solo predeterminado de ventas y uno de compras; lo borrado queda con deleted_at; cada cambio
 * va a la bitácora con el antes y el después.
 */
const COLS = `id::int AS id, codigo, nombre, tipo, tasa::float AS tasa, aplica_a, predeterminado_ventas, predeterminado_compras, activo, orden, coalesce(nota, '') AS nota`;
const TIPOS = TIPOS_IMPUESTO.map(([k]) => k) as string[];

export async function listarImpuestos(q: Quien): Promise<{ impuestos: Impuesto[] }> {
  exigirCfg(q, 'impuestos');
  return { impuestos: await sel<Impuesto>(`SELECT ${COLS} FROM finanzas.impuestos WHERE deleted_at IS NULL ORDER BY orden, tasa, nombre`) };
}

const uno1 = (id: number) => uno<Impuesto>(`SELECT ${COLS} FROM finanzas.impuestos WHERE id = :id AND deleted_at IS NULL`, { id });

export async function guardarImpuesto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'impuestos');
  const id = Number(i.id) || 0, codigo = s(i.codigo).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20), nombre = s(i.nombre).trim().slice(0, 80);
  const tipo = s(i.tipo), tasa = Math.round(Number(i.tasa) * 1000) / 1000, aplica = s(i.aplica_a), nota = s(i.nota).trim().slice(0, 200);
  if (!codigo || !nombre) throw err('Escribe el código y el nombre del impuesto.');
  if (!TIPOS.includes(tipo)) throw err('Tipo de impuesto no reconocido.');
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 100) throw err('La tasa debe estar entre 0 y 100 %.');
  if (!['ventas', 'compras', 'ambos'].includes(aplica)) throw err('Indica si aplica a ventas, compras o ambas.');
  const otro = await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.impuestos WHERE lower(codigo) = lower(:c) AND deleted_at IS NULL AND id <> :id`, { c: codigo, id });
  if (otro) throw err(`Ya hay otro impuesto con el código ${codigo}.`);
  const antes = id ? await uno1(id) : null;
  if (id && !antes) throw err('Ese impuesto ya no existe.', 404);
  const v = { codigo, nombre, tipo, tasa, aplica, nota, uid: q.uid, id };
  const nuevo = id
    ? (await ej(`UPDATE finanzas.impuestos SET codigo = :codigo, nombre = :nombre, tipo = :tipo, tasa = :tasa, aplica_a = :aplica, nota = :nota WHERE id = :id`, v), id)
    : (await uno<{ id: number }>(`INSERT INTO finanzas.impuestos (codigo, nombre, tipo, tasa, aplica_a, nota, orden, creado_por)
        VALUES (:codigo, :nombre, :tipo, :tasa, :aplica, :nota, (SELECT coalesce(max(orden), 0) + 1 FROM finanzas.impuestos), :uid) RETURNING id::int AS id`, v))!.id;
  // Un retención o un impuesto que ya no aplica a ventas no puede quedar como predeterminado de ventas (y al revés)
  if (aplica === 'compras' || tipo.startsWith('ret_')) await ej(`UPDATE finanzas.impuestos SET predeterminado_ventas = false WHERE id = :id`, { id: nuevo });
  if (aplica === 'ventas') await ej(`UPDATE finanzas.impuestos SET predeterminado_compras = false WHERE id = :id`, { id: nuevo });
  await registrarLog(q.uid, id ? 'editar_impuesto' : 'crear_impuesto', 'finanzas', `${id ? 'Editó' : 'Creó'} el impuesto ${codigo} (${tasa} %)`, p,
    { antes, nuevos: { codigo, nombre, tipo, tasa, aplica_a: aplica, nota }, referencia: nuevo });
  return { mensaje: id ? 'Impuesto actualizado.' : 'Impuesto agregado.', id: nuevo };
}

/** activar / desactivar / predeterminado de ventas o compras / eliminar (borrado lógico). */
export async function accionImpuesto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'impuestos');
  const id = Number(i.id) || 0, accion = s(i.accion), x = await uno1(id);
  if (!x) throw err('Ese impuesto ya no existe.', 404);
  let msg = '';
  if (accion === 'activo') {
    const on = !!i.valor;
    if (!on && (x.predeterminado_ventas || x.predeterminado_compras)) throw err('Es un predeterminado: elige otro predeterminado antes de desactivarlo.');
    await ej(`UPDATE finanzas.impuestos SET activo = :on WHERE id = :id`, { on, id });
    msg = on ? `${x.nombre} activado.` : `${x.nombre} desactivado: ya no se ofrece al facturar.`;
  } else if (accion === 'pred_ventas' || accion === 'pred_compras') {
    const col = accion === 'pred_ventas' ? 'predeterminado_ventas' : 'predeterminado_compras', lado = accion === 'pred_ventas' ? 'ventas' : 'compras';
    if (!x.activo) throw err('Actívalo antes de hacerlo predeterminado.');
    if (x.aplica_a !== 'ambos' && x.aplica_a !== lado) throw err(`Este impuesto no aplica a ${lado}.`);
    if (lado === 'ventas' && x.tipo.startsWith('ret_')) throw err('Una retención no puede ser el predeterminado de ventas.');
    await tx(async (t) => {
      await ej(`UPDATE finanzas.impuestos SET ${col} = false WHERE ${col} AND deleted_at IS NULL`, {}, t);
      await ej(`UPDATE finanzas.impuestos SET ${col} = true WHERE id = :id`, { id }, t);
    });
    msg = `${x.nombre} es ahora el predeterminado de ${lado}.`;
  } else if (accion === 'eliminar') {
    if (x.predeterminado_ventas || x.predeterminado_compras) throw err('Es un predeterminado: elige otro antes de eliminarlo.');
    await ej(`UPDATE finanzas.impuestos SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { u: q.uid, id });
    msg = `${x.nombre} eliminado.`;
  } else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `impuesto_${accion}`, 'finanzas', `${msg} (${x.codigo})`, p);
  return { mensaje: msg };
}
