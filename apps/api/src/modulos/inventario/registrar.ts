import { subtipoLabel } from '@ecovita/shared';
import { tx, uno, ej, type Cliente } from '@/lib/pg';
import { err, fecha, n, s, texto } from './comun';
import { almacenDe, disponible, entrarLote, salirLotes, sembrar, type Pieza } from './lotes';

/**
 * Núcleo de los comprobantes (iv_registrar del CRM) corregido:
 * - E2: el número sale de `inventario.secuencias` con UPDATE … RETURNING dentro de la transacción (candado por fila): nunca se repite.
 * - E4: un reverso usa el costo y el lote del movimiento original y recalcula el promedio.
 * - E12: costo promedio con 4 decimales. I5: no hay stock negativo (bloqueo en orden de id para no trabarse).
 * - E7: las firmas se guardan una sola vez, en el comprobante.
 * - inventario-2: cada entrada va a un lote de un almacén; cada salida sale de un almacén por FEFO (o del lote elegido) y
 *   queda un movimiento por lote tocado; las transferencias mueven lotes entre almacenes sin cambiar el total ni el costo.
 */
export interface LineaReg { articulo_id: number; cantidad: number; costo_unitario?: number | null; lote?: string; vencimiento?: string; subtipo?: string; revierte_id?: number;
  /** Lote elegido para sacar (salida/transferencia) o el del movimiento que se revierte. */ lote_id?: number;
  /** Conteo físico (E3): lo que el sistema decía al empezar a contar; si cambió, se avisa. */ esperado?: number }
export interface DocReg { tipo: 'entrada' | 'salida' | 'transferencia'; subtipo: string; prefijo?: 'ENT' | 'SAL' | 'AJU' | 'TRF'; referencia?: string; proveedor?: string;
  area_destino?: string; receptor_nombre?: string; notas?: string; firma_responsable?: string | null; firma_receptor?: string | null; almacen_id?: number; almacen_destino_id?: number }
export interface Autor { uid: number; nombre: string }

const FIRMA = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
export const firma = (v: unknown) => (typeof v === 'string' && v.length <= 600_000 && FIRMA.test(v) ? v : null);
const HOY = "(now() AT TIME ZONE 'America/Santo_Domingo')::date";

/** Siguiente número del prefijo y año (ENT-2026-00001). Arranca desde el mayor que ya exista (datos del CRM). */
export async function siguienteNumero(c: Cliente, pre: string): Promise<string> {
  const anio = Number(new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 4)), base = `${pre}-${anio}-`;
  await ej(`INSERT INTO inventario.secuencias (prefijo, anio, ultimo) SELECT :pre, :anio, coalesce(max(substring(numero FROM '\\d+$')::int), 0)
    FROM inventario.documentos WHERE numero LIKE :like ON CONFLICT DO NOTHING`, { pre, anio, like: `${base}%` }, c);
  const r = await uno<{ u: number }>('UPDATE inventario.secuencias SET ultimo = ultimo + 1 WHERE prefijo = :pre AND anio = :anio RETURNING ultimo AS u', { pre, anio }, c);
  return base + String(r!.u).padStart(5, '0');
}

interface Mov { aid: number; numero: string; tipo: 'entrada' | 'salida'; sub: string; cant: number; mot: string; ref: string; autor: Autor; rec: string; costo: number; notas: string;
  area: string; lote: string | null; venc: string | null; antes: number; despues: number; rev: number | null; alm: number; dest: number | null; loteId: number }
const insertar = async (c: Cliente, m: Mov) => (await uno<{ id: number }>(`INSERT INTO inventario.movimientos (articulo_id, grupo, tipo, subtipo, cantidad, motivo, referencia,
    responsable_id, responsable_nombre, receptor_nombre, costo_unitario, notas, area_destino, lote, vencimiento, stock_anterior, stock_resultante, revierte_id, almacen_id, almacen_destino_id, lote_id)
  VALUES (:aid, :numero, :tipo, :sub, :cant, :mot, :ref, :uid, :unm, :rec, round(:costo, 4), :notas, :area, nullif(:lote, ''), :venc::date, :antes, :despues, :rev, :alm, :dest, :loteId) RETURNING id::int`,
{ ...m, uid: m.autor.uid, unm: m.autor.nombre }, c))!.id;

export async function registrarEn(c: Cliente, doc: DocReg, lineas: LineaReg[], autor: Autor) {
  const tipo = doc.tipo, trf = tipo === 'transferencia';
  const ls = lineas.filter((l) => Number(l.articulo_id) > 0);
  if (!ls.length) throw err('Agrega al menos un artículo.');
  if (ls.length > 200) throw err('Máximo 200 líneas por comprobante.');
  const sub = trf ? 'transferencia' : texto(doc.subtipo, 30) || (tipo === 'entrada' ? 'compra' : 'consumo');
  const pre = doc.prefijo ?? (trf ? 'TRF' : tipo === 'entrada' ? 'ENT' : 'SAL');
  const alm = await almacenDe(c, doc.almacen_id), dest = trf ? await almacenDe(c, doc.almacen_destino_id || -1).catch(() => { throw err('Elige el almacén que recibe.'); }) : null;
  if (dest && dest.id === alm.id) throw err('El almacén que recibe debe ser distinto del que entrega.');
  const ref = texto(doc.referencia, 100), area = trf ? dest!.nombre : texto(doc.area_destino, 60), rec = texto(doc.receptor_nombre, 150), notas = s(doc.notas).replace(/<[^>]*>/g, '').trim().slice(0, 2000);
  const numero = await siguienteNumero(c, pre);
  await ej(`INSERT INTO inventario.documentos (numero, tipo, subtipo, referencia, proveedor, area_destino, receptor_nombre, responsable_id, responsable_nombre, notas,
      firma_responsable, firma_receptor, almacen_id, almacen_destino_id) VALUES (:numero, :tipo, :sub, :ref, :prov, :area, :rec, :uid, :unm, :notas, :fr, :fx, :alm, :dest)`,
  { numero, tipo, sub, ref, prov: texto(doc.proveedor, 150), area, rec, uid: autor.uid, unm: autor.nombre, notas, fr: firma(doc.firma_responsable), fx: firma(doc.firma_receptor), alm: alm.id, dest: dest?.id ?? null }, c);
  // Bloqueo en orden de id: dos comprobantes a la vez con los mismos artículos no se traban.
  const ids = [...new Set(ls.map((l) => Number(l.articulo_id)))].sort((a, b) => a - b);
  for (const id of ids) { await ej('SELECT 1 FROM inventario.articulos WHERE id = :id FOR UPDATE', { id }, c); await sembrar(c, id); }
  let total = 0;
  const movs: number[] = [], cambios: string[] = [];
  for (const [i, l] of ls.entries()) {
    const cant = Math.round(n(l.cantidad) * 100) / 100;
    if (!(cant > 0)) throw err(`Línea ${i + 1}: la cantidad debe ser mayor que cero.`);
    const a = await uno<Record<string, unknown>>('SELECT id::int, nombre, unidad, stock_actual, costo_unitario FROM inventario.articulos WHERE id = :id AND deleted_at IS NULL', { id: l.articulo_id }, c);
    if (!a) throw err(`Línea ${i + 1}: el artículo ya no existe.`);
    const aid = Number(a.id), cArt = n(a.costo_unitario), nom = s(a.nombre), uni = s(a.unidad);
    if (l.esperado != null && Math.abs(n(l.esperado) - (await disponible(c, aid, alm.id))) > 0.004) cambios.push(nom);
    const lsub = texto(l.subtipo, 30) || sub, mot = subtipoLabel(trf ? 'salida' : tipo, lsub) + (ref ? ` · ${ref}` : '');
    const costo = l.costo_unitario != null && n(l.costo_unitario) > 0 ? n(l.costo_unitario) : cArt;
    const base = { aid, numero, ref, autor, rec, notas, area, rev: l.revierte_id ?? null, mot };
    if (tipo === 'entrada') {
      const antes = n(a.stock_actual), despues = Math.round((antes + cant) * 100) / 100, lote = texto(l.lote, 60), venc = fecha(l.vencimiento);
      const loteId = await entrarLote(c, { aid, alm: alm.id, lote, venc, cant, costo, loteId: l.lote_id });
      const nuevo = costo > 0 ? (despues > 0 ? (Math.max(antes, 0) * cArt + cant * costo) / despues : costo) : cArt;
      await ej(`UPDATE inventario.articulos SET entradas_total = coalesce(entradas_total, 0) + :c, costo_unitario = round(:cu, 4), ult_entrada = ${HOY}, valor_total = round(stock_actual * :cu, 2) WHERE id = :id`, { c: cant, cu: nuevo, id: aid }, c);
      movs.push(await insertar(c, { ...base, tipo: 'entrada', sub: lsub, cant, costo, lote, venc, antes, despues, alm: alm.id, dest: null, loteId }));
      total += cant * costo;
      continue;
    }
    const piezas: Pieza[] = await salirLotes(c, { aid, alm: alm.id, cant, loteId: l.lote_id, nombre: nom, unidad: uni, almacen: alm.nombre });
    let antes = n(a.stock_actual); // leído antes de sacar: se encadena por pieza
    if (trf) {
      for (const p of piezas) {
        const nl = await entrarLote(c, { aid, alm: dest!.id, lote: p.lote, venc: p.vencimiento, cant: p.cantidad, costo: cArt });
        const t = n(a.stock_actual); // el total del artículo no cambia
        movs.push(await insertar(c, { ...base, tipo: 'salida', sub: 'transferencia', cant: p.cantidad, costo: cArt, lote: p.lote, venc: p.vencimiento, antes: t, despues: t, alm: alm.id, dest: dest!.id, loteId: p.lote_id }));
        movs.push(await insertar(c, { ...base, tipo: 'entrada', sub: 'transferencia', mot: subtipoLabel('entrada', 'transferencia') + (ref ? ` · ${ref}` : ''), cant: p.cantidad, costo: cArt, lote: p.lote,
          venc: p.vencimiento, antes: t, despues: t, alm: dest!.id, dest: alm.id, loteId: nl }));
        total += p.cantidad * cArt;
      }
      continue;
    }
    // Un reverso de entrada saca al costo de esa entrada y deja el promedio como si no hubiera entrado (E4).
    const despuesT = Math.round((antes - cant) * 100) / 100, nuevo = l.revierte_id && despuesT > 0 ? Math.max(0, (antes * cArt - cant * costo) / despuesT) : cArt;
    await ej(`UPDATE inventario.articulos SET salidas_total = coalesce(salidas_total, 0) + :c, costo_unitario = round(:cu, 4), ult_salida = ${HOY}, valor_total = round(stock_actual * :cu, 2) WHERE id = :id`, { c: cant, cu: nuevo, id: aid }, c);
    for (const p of piezas) {
      const despues = Math.round((antes - p.cantidad) * 100) / 100;
      movs.push(await insertar(c, { ...base, tipo: 'salida', sub: lsub, cant: p.cantidad, costo, lote: p.lote, venc: p.vencimiento, antes, despues, alm: alm.id, dest: null, loteId: p.lote_id }));
      antes = despues; total += p.cantidad * costo;
    }
  }
  await ej('UPDATE inventario.documentos SET lineas = :n, total_valor = round(:t, 2) WHERE numero = :numero', { n: ls.length, t: total, numero }, c);
  return { numero, ids: movs, lineas: ls.length, total: Math.round(total * 100) / 100, tipo, cambios };
}

export const registrar = (doc: DocReg, lineas: LineaReg[], autor: Autor) => tx((c) => registrarEn(c, doc, lineas, autor));
