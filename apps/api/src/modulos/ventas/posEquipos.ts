import { createHash, randomBytes } from 'node:crypto';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgNum, cfgTexto } from '../acceso/config';
import { ULTIMO } from '../fiscal/ncf';
import { registrarLog } from '../perfil/registro';
import { HOY, err, exigir, s, type Quien } from './comun';

/**
 * Equipos del POS sin conexión (pos-3, docs/plan-pos.md §3). Quien tiene «Anular facturas» activa el equipo desde el
 * propio POS: recibe un token que solo vive en ese equipo (aquí se guarda su hash) y se puede revocar. Con la sesión de un
 * cajero («Facturar») y ese token, el equipo pide sus bloques: números internos de factura y, en el modo «serie_b»
 * (modelo 4.2 de la DGII), NCF de serie B de consumo y de crédito fiscal. Se toman con la secuencia bloqueada, como un NCF.
 */
const hash = (t: string) => createHash('sha256').update(t).digest('hex');
export type ModoOffline = 'diferido' | 'serie_b';
export const modoOffline = async (): Promise<ModoOffline> => ((await cfgTexto('pos_offline_modo', 'diferido')) === 'serie_b' ? 'serie_b' : 'diferido');

export async function equipoDe(token: unknown, c?: Cliente) {
  const t = s(token).trim();
  if (t.length < 20) throw err('Este equipo no está activado para cobrar sin conexión.', 403, 'sin_equipo');
  const e = await uno<{ id: number; nombre: string }>(`UPDATE ventas.pos_equipos SET ultima_conexion = now() WHERE token_hash = :h AND estado = 'activo' AND deleted_at IS NULL
    RETURNING id::int AS id, nombre`, { h: hash(t) }, c);
  if (!e) throw err('Este equipo fue revocado o no existe: actívalo de nuevo.', 403, 'sin_equipo');
  return e;
}

export async function registrarEquipo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'Solo quien puede anular facturas activa equipos sin conexión.');
  const nombre = s(i.nombre).trim().slice(0, 60);
  if (nombre.length < 3) throw err('Ponle un nombre al equipo (por ejemplo «Recepción 1»).');
  const token = randomBytes(32).toString('base64url');
  const r = (await uno<{ id: number }>(`INSERT INTO ventas.pos_equipos (nombre, token_hash, creado_por) VALUES (:n, :h, :u) RETURNING id::int AS id`, { n: nombre, h: hash(token), u: q.uid }))!;
  await registrarLog(q.uid, 'pos_equipo_activar', 'ventas', `Activó el equipo «${nombre}» para cobrar sin conexión`, p, { referencia: r.id });
  return { id: r.id, nombre, token, mensaje: `Equipo «${nombre}» activado para cobrar sin conexión.` };
}

export async function listarEquipos(q: Quien) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para ver los equipos.');
  return sel<{ id: number; nombre: string; estado: string; ultima_conexion: string | null; disponibles: number }>(`SELECT e.id::int AS id, e.nombre, e.estado,
      e.ultima_conexion::text AS ultima_conexion, coalesce((SELECT sum(b.hasta - coalesce(b.usado_hasta, b.desde - 1)) FROM ventas.pos_bloques b
        WHERE b.equipo_id = e.id AND b.tipo = 'interno' AND b.estado = 'activo'), 0)::int AS disponibles
    FROM ventas.pos_equipos e WHERE e.deleted_at IS NULL ORDER BY e.estado, e.nombre`);
}

export async function revocarEquipo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para revocar equipos.');
  const r = await uno<{ nombre: string }>(`UPDATE ventas.pos_equipos SET estado = 'revocado', revocado_por = :u, revocado_en = now() WHERE id = :id AND estado = 'activo'
    RETURNING nombre`, { id: Number(i.id) || 0, u: q.uid });
  if (!r) throw err('Ese equipo no existe o ya estaba revocado.', 404, 'no_encontrado');
  await ej(`UPDATE ventas.pos_bloques SET estado = 'cerrado' WHERE equipo_id = :id AND estado = 'activo'`, { id: Number(i.id) });
  await registrarLog(q.uid, 'pos_equipo_revocar', 'ventas', `Revocó el equipo «${r.nombre}» (ya no cobra sin conexión)`, p, { referencia: Number(i.id) });
  return { mensaje: `Equipo «${r.nombre}» revocado.` };
}

export interface BloquePos { id: number; tipo: 'interno' | 'ncf'; anio: number | null; codigo: string; serie: string; desde: number; hasta: number; usado_hasta: number | null; vence_el: string | null }
const BL = `SELECT b.id::int AS id, b.tipo, b.anio, coalesce(upper(t.codigo), '') AS codigo, coalesce(b.serie, '') AS serie, b.desde::float AS desde, b.hasta::float AS hasta,
  b.usado_hasta::float AS usado_hasta, b.vence_el::text AS vence_el FROM ventas.pos_bloques b LEFT JOIN finanzas.ncf_tipos t ON t.id = b.ncf_tipo_id`;

/** Reserva números internos de factura del año (los salta en la numeración de la nube). */
async function bloqueInterno(c: Cliente, equipo: number, n: number, uid: number) {
  const r = (await uno<{ anio: number; ultimo: number }>(`INSERT INTO ventas.numeracion (tipo, anio, ultimo) VALUES ('factura', extract(year FROM ${HOY})::int, :n)
    ON CONFLICT (tipo, anio) DO UPDATE SET ultimo = ventas.numeracion.ultimo + :n RETURNING anio, ultimo::float AS ultimo`, { n }, c))!;
  await ej(`INSERT INTO ventas.pos_bloques (equipo_id, tipo, anio, desde, hasta, creado_por) VALUES (:e, 'interno', :a, :d, :h, :u)`,
    { e: equipo, a: r.anio, d: r.ultimo - n + 1, h: r.ultimo, u: uid }, c);
}

/** Reserva NCF de serie B de un tipo (B02 consumo, B01 crédito fiscal) de la secuencia vigente, con ella bloqueada. */
async function bloqueNcf(c: Cliente, equipo: number, codigo: string, n: number, uid: number) {
  const sq = await uno<{ id: number; tipo: number; serie: string; siguiente: number; hasta: number; vence: string | null }>(`SELECT s.id::int AS id, s.ncf_tipo_id::int AS tipo,
      upper(s.serie) AS serie, (${ULTIMO} + 1)::float AS siguiente, s.hasta::float AS hasta, s.vence_el::text AS vence
    FROM finanzas.ncf_secuencias s JOIN finanzas.ncf_tipos t ON t.id = s.ncf_tipo_id WHERE upper(t.codigo) = :c AND NOT coalesce(t.electronico, false) AND s.activo
      AND s.deleted_at IS NULL AND ${ULTIMO} < s.hasta AND (s.vence_el IS NULL OR s.vence_el >= ${HOY}) ORDER BY s.vence_el NULLS LAST, s.desde LIMIT 1 FOR UPDATE OF s`, { c: codigo }, c);
  if (!sq) return `No hay NCF ${codigo} disponibles para reservar (revisa Configuraciones › Finanzas › Comprobantes).`;
  const fin = Math.min(sq.hasta, sq.siguiente + n - 1);
  await ej(`UPDATE finanzas.ncf_secuencias SET actual = :f WHERE id = :id`, { f: fin, id: sq.id }, c);
  await ej(`INSERT INTO ventas.pos_bloques (equipo_id, tipo, ncf_tipo_id, secuencia_id, serie, desde, hasta, vence_el, creado_por) VALUES (:e, 'ncf', :t, :s, :se, :d, :h, :v::date, :u)`,
    { e: equipo, t: sq.tipo, s: sq.id, se: sq.serie, d: sq.siguiente, h: fin, v: sq.vence, u: uid }, c);
  return '';
}

/**
 * El equipo informa hasta dónde usó cada bloque y recibe los vigentes; si a un tipo le queda menos de una cuarta parte
 * (o cambió el año, o no tiene), se le reserva uno nuevo. En el modo «diferido» no se reservan NCF: el e-CF se emite al subir.
 */
export async function pedirBloques(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const modo = await modoOffline(), tam = await cfgNum('pos_bloque_tamano', 200, 20, 2000), avisos: string[] = [];
  const r = await tx(async (c) => {
    const e = await equipoDe(i.token, c);
    for (const u of (Array.isArray(i.usados) ? i.usados : []).slice(0, 20) as Record<string, unknown>[])
      await ej(`UPDATE ventas.pos_bloques SET usado_hasta = greatest(coalesce(usado_hasta, 0), :u), estado = CASE WHEN :u >= hasta THEN 'agotado' ELSE estado END
        WHERE id = :id AND equipo_id = :e AND estado = 'activo' AND :u BETWEEN desde - 1 AND hasta`, { id: Number(u.id) || 0, u: Number(u.usado_hasta) || 0, e: e.id }, c);
    await ej(`UPDATE ventas.pos_bloques SET estado = 'cerrado' WHERE equipo_id = :e AND estado = 'activo' AND tipo = 'interno' AND anio <> extract(year FROM ${HOY})::int`, { e: e.id }, c);
    if (modo === 'diferido') await ej(`UPDATE ventas.pos_bloques SET estado = 'cerrado' WHERE equipo_id = :e AND estado = 'activo' AND tipo = 'ncf'`, { e: e.id }, c);
    const libres = async (w: string) => Number((await uno<{ n: number }>(`SELECT coalesce(sum(b.hasta - coalesce(b.usado_hasta, b.desde - 1)), 0)::float AS n
      FROM ventas.pos_bloques b LEFT JOIN finanzas.ncf_tipos t ON t.id = b.ncf_tipo_id WHERE b.equipo_id = :e AND b.estado = 'activo' AND ${w}`, { e: e.id }, c))?.n ?? 0);
    if ((await libres(`b.tipo = 'interno'`)) < tam / 4) await bloqueInterno(c, e.id, tam, q.uid);
    if (modo === 'serie_b') for (const cod of ['B02', 'B01'])
      if ((await libres(`b.tipo = 'ncf' AND upper(t.codigo) = '${cod}'`)) < tam / 4) { const a = await bloqueNcf(c, e.id, cod, tam, q.uid); if (a) avisos.push(a); }
    return { equipo: e, bloques: await sel<BloquePos>(`${BL} WHERE b.equipo_id = :e AND b.estado = 'activo' ORDER BY b.tipo, b.desde`, { e: e.id }, c) };
  });
  await registrarLog(q.uid, 'pos_bloques', 'ventas', `Equipo «${r.equipo.nombre}»: bloques al día (${r.bloques.length})`, p, { referencia: r.equipo.id });
  return { modo, prefijo: (await cfgTexto('fact_prefijo_interno', 'FAC')).toUpperCase() || 'FAC', equipo: r.equipo, bloques: r.bloques, avisos };
}
