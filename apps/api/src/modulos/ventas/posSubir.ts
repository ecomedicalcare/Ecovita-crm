import { tienePermiso } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { permisosDe } from '@/lib/auth/sesion';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { cobrarVenta } from './cobros';
import { emitirVenta } from './emitir';
import { guardarVenta } from './guardar';
import { borradorDe, pagosDe } from './pos';
import { equipoDe } from './posEquipos';
import { anotarRechazo, resolverRechazo } from './posMonitor';
import { HttpError } from '@/lib/http';
import { err, exigir, s, type Quien } from './comun';

/**
 * Subir una venta hecha sin conexión (pos-4, docs/plan-pos.md §3). La sube cualquier sesión con «Facturar» desde el
 * equipo (su token); se comprueba que:
 * - el número interno, y en serie B el NCF, son de un bloque de ESE equipo y no se usaron;
 * - el cajero existe, está activo y puede facturar.
 * Se convierte en la factura de siempre: emitida con esos números y la hora real, con su asiento, sus cobros (a nombre
 * del cajero, en su turno si lo tiene) y, en el modo «diferido», su e-CF al emitirse.
 * El UUID impide que una venta se suba dos veces.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function yaSubida(uuid: string) {
  return (await uno<{ id: number; numero: string; ncf: string }>(`SELECT id::int AS id, coalesce(numero, '') AS numero, coalesce(ncf, '') AS ncf FROM ventas.documentos
    WHERE uuid_origen = :u AND deleted_at IS NULL AND estado <> 'borrador'`, { u: uuid })) ?? null;
}

export async function subirVenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const v = (i.venta ?? {}) as Record<string, unknown>, venta = (v.venta ?? {}) as Record<string, unknown>, uuid = s(v.uuid).toLowerCase();
  if (!UUID.test(uuid)) throw err('La venta no trae su identificador.');
  const ya = await yaSubida(uuid);
  if (ya) return { ...ya, uuid, repetida: true };
  const e = await equipoDe(i.token);
  try { return await subirDe(q, e, v, venta, uuid, p); }
  catch (x) {
    // pos-4: lo que la API rechaza (no un fallo del servidor) queda «Por revisar» en Ventas › Equipos sin conexión
    if (x instanceof HttpError && x.status < 500 && x.status !== 401) await anotarRechazo(e.id, v, x.message);
    throw x;
  }
}

async function subirDe(q: Quien, e: { id: number; nombre: string }, v: Record<string, unknown>, venta: Record<string, unknown>, uuid: string, p: Peticion) {
  // El número interno tiene que ser de un bloque de este equipo y no estar usado
  const m = /^[A-Z0-9]+-(\d{4})-(\d+)$/.exec(s(v.numero));
  if (!m) throw err(`El número ${s(v.numero)} no es válido.`);
  const anio = Number(m[1]), n = Number(m[2]);
  if (!(await uno(`SELECT 1 AS x FROM ventas.pos_bloques WHERE equipo_id = :e AND tipo = 'interno' AND anio = :a AND :n BETWEEN desde AND hasta`, { e: e.id, a: anio, n }))) throw err(`El número ${s(v.numero)} no es de este equipo.`, 409, 'numero_ajeno');
  if (await uno(`SELECT 1 AS x FROM ventas.documentos WHERE numero = :num AND deleted_at IS NULL`, { num: s(v.numero) })) throw err(`El número ${s(v.numero)} ya se usó.`, 409, 'numero_usado');
  let ncf: { ncf: string; secuenciaId: number | null } | null = null;
  if (s(v.ncf)) {
    const bl = await uno<{ sec: number | null }>(`SELECT b.secuencia_id::int AS sec FROM ventas.pos_bloques b JOIN finanzas.ncf_tipos t ON t.id = b.ncf_tipo_id
      WHERE b.equipo_id = :e AND b.tipo = 'ncf' AND upper(t.codigo) = :c AND substr(:ncf, 4)::bigint BETWEEN b.desde AND b.hasta`, { e: e.id, c: s(v.ncf).slice(0, 3).toUpperCase(), ncf: s(v.ncf) });
    if (!bl) throw err(`El NCF ${s(v.ncf)} no es de este equipo.`, 409, 'ncf_ajeno');
    if (await uno(`SELECT 1 AS x FROM ventas.documentos WHERE ncf = :ncf AND deleted_at IS NULL`, { ncf: s(v.ncf) })) throw err(`El NCF ${s(v.ncf)} ya se usó.`, 409, 'ncf_usado');
    ncf = { ncf: s(v.ncf).toUpperCase(), secuenciaId: bl.sec };
  }
  // El cajero que vendió (entró con su PIN): activo y con «Facturar»
  const caj = (v.cajero ?? {}) as Record<string, unknown>;
  const u = await uno<{ id: number; rol: string; nombre: string }>(`SELECT id::int AS id, rol, coalesce(nombre, usuario) AS nombre FROM seguridad.usuarios WHERE id = :id AND activo AND deleted_at IS NULL`, { id: Number(caj.id) || 0 });
  if (!u || !tienePermiso(await permisosDe(u), u.rol, 'puede_crear_facturas')) throw err('El cajero de esta venta ya no existe o no puede facturar: revísala con un administrador.', 409, 'cajero');
  // flu-1 / H9b: la fecha es la del día en Santo Domingo (no la del ISO en UTC: una venta de las 21:00 no pasa al día siguiente)
  const creado = s(v.creado), cuando = Number.isNaN(Date.parse(creado)) ? null : new Date(creado);
  const fecha = cuando ? cuando.toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' }) : '';
  const credito = s(venta.condicion) === 'credito', pagos = credito ? [] : pagosDe(venta.pagos);
  // Todo a nombre del cajero; los permisos ya se revisaron con la sesión que sube
  const qc: Quien = { uid: u.id, claims: q.claims };
  const g = await borradorDe(uuid, () => guardarVenta(qc, { tipo: 'factura', cliente: venta.cliente, fecha, vence: '', ncf_tipo_id: null, moneda: 'DOP', notas: s(venta.notas), lineas: venta.lineas }, p), e.id);
  if ('repetida' in g) { const r = await yaSubida(uuid); if (r) return { ...r, uuid, repetida: true }; throw err('Esta venta se está subiendo desde otro lado: inténtalo de nuevo.', 409, 'en_curso'); }
  const avisos: string[] = [];
  // ag-4: la cita nace dentro de la emisión con la hora real de la venta. Si la cita elegida sin conexión ya no sirve (se cobró
  // o se canceló mientras tanto), la venta se sube igual con una cita nueva: lo vendido no se pierde.
  const pre = { numero: s(v.numero), ncf, emitidaEn: creado || new Date().toISOString() }, opc = { pos: true, medico: Number(venta.medico_id) || null, elegida: Number(venta.cita_id) || 0 };
  const em = await emitirVenta(qc, g.id, p, pre, opc).catch((x: unknown) => {
    if ((x as { codigo?: string }).codigo === 'cita_elegida' && opc.elegida) { avisos.push(`${(x as Error).message} Se creó una cita nueva.`); return emitirVenta(qc, g.id, p, pre, { ...opc, elegida: 0 }); }
    throw x;
  });
  for (const pg of pagos) {
    try {
      const c = await cobrarVenta(qc, { id: g.id, monto: pg.monto, metodo: pg.metodo, referencia: pg.referencia }, p, { sinConexion: true, fecha: cuando?.toISOString() ?? null });
      if (c.turno_cerrado && !avisos.some((a) => a.includes(c.turno_cerrado))) avisos.push(`Entró al turno ${c.turno_cerrado}, que ya se cerró: revisa su diferencia.`);
    }
    catch (x) { avisos.push((x as Error).message); }
  }
  await registrarLog(q.uid, 'pos_subir', 'ventas', `Subió la venta sin conexión ${em.numero} (${em.ncf}) del equipo «${e.nombre}», cajero ${u.nombre}`, p, { referencia: g.id });
  await resolverRechazo(uuid);
  return { id: g.id, numero: em.numero, ncf: em.ncf, uuid, repetida: false, aviso: avisos.join(' ') };
}
