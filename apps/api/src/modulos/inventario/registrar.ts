import { subtipoLabel, SUBTIPOS_INV } from '@ecovita/shared';
import { tx, uno, ej, type Cliente } from '@/lib/pg';
import { err, fecha, n, s, texto } from './comun';

/**
 * Núcleo de los comprobantes (iv_registrar del CRM) corregido:
 * - E2: el número sale de `inventario.secuencias` con UPDATE … RETURNING dentro de la transacción (candado por fila): nunca se repite.
 * - E4: un reverso usa el costo del movimiento original y recalcula el promedio.
 * - E12: costo promedio con 4 decimales.
 * - I5: no hay stock negativo (SELECT … FOR UPDATE en orden de id para no trabarse).
 * - E7: las firmas se guardan una sola vez, en el comprobante.
 */
export interface LineaReg { articulo_id: number; cantidad: number; costo_unitario?: number | null; lote?: string; vencimiento?: string; subtipo?: string; revierte_id?: number;
  /** Conteo físico (E3): lo que el sistema decía al empezar a contar; si cambió, se avisa. */ esperado?: number }
export interface DocReg { tipo: 'entrada' | 'salida'; subtipo: string; prefijo?: 'ENT' | 'SAL' | 'AJU'; referencia?: string; proveedor?: string; area_destino?: string;
  receptor_nombre?: string; notas?: string; firma_responsable?: string | null; firma_receptor?: string | null }
export interface Autor { uid: number; nombre: string }

const FIRMA = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
export const firma = (v: unknown) => (typeof v === 'string' && v.length <= 600_000 && FIRMA.test(v) ? v : null);
const fmt = (x: number) => String(Math.round(x * 100) / 100);

/** Siguiente número del prefijo y año (ENT-2026-00001). Arranca desde el mayor que ya exista (datos del CRM). */
export async function siguienteNumero(c: Cliente, pre: string): Promise<string> {
  const anio = Number(new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 4)), base = `${pre}-${anio}-`;
  await ej(`INSERT INTO inventario.secuencias (prefijo, anio, ultimo) SELECT :pre, :anio, coalesce(max(substring(numero FROM '\\d+$')::int), 0)
    FROM inventario.documentos WHERE numero LIKE :like ON CONFLICT DO NOTHING`, { pre, anio, like: `${base}%` }, c);
  const r = await uno<{ u: number }>('UPDATE inventario.secuencias SET ultimo = ultimo + 1 WHERE prefijo = :pre AND anio = :anio RETURNING ultimo AS u', { pre, anio }, c);
  return base + String(r!.u).padStart(5, '0');
}

export async function registrarEn(c: Cliente, doc: DocReg, lineas: LineaReg[], autor: Autor) {
  const tipo = doc.tipo === 'salida' ? 'salida' : 'entrada';
  const ls = lineas.filter((l) => Number(l.articulo_id) > 0);
  if (!ls.length) throw err('Agrega al menos un artículo.');
  if (ls.length > 200) throw err('Máximo 200 líneas por comprobante.');
  const sub = texto(doc.subtipo, 30) || (tipo === 'entrada' ? 'compra' : 'consumo');
  const pre = doc.prefijo ?? (tipo === 'entrada' ? 'ENT' : 'SAL');
  const ref = texto(doc.referencia, 100), area = texto(doc.area_destino, 60), rec = texto(doc.receptor_nombre, 150), notas = s(doc.notas).replace(/<[^>]*>/g, '').trim().slice(0, 2000);
  const numero = await siguienteNumero(c, pre);
  await ej(`INSERT INTO inventario.documentos (numero, tipo, subtipo, referencia, proveedor, area_destino, receptor_nombre, responsable_id, responsable_nombre, notas,
      firma_responsable, firma_receptor) VALUES (:numero, :tipo, :sub, :ref, :prov, :area, :rec, :uid, :unm, :notas, :fr, :fx)`,
  { numero, tipo, sub, ref, prov: texto(doc.proveedor, 150), area, rec, uid: autor.uid, unm: autor.nombre, notas, fr: firma(doc.firma_responsable), fx: firma(doc.firma_receptor) }, c);
  // Bloqueo en orden de id: dos comprobantes a la vez con los mismos artículos no se traban.
  const ids = [...new Set(ls.map((l) => Number(l.articulo_id)))].sort((a, b) => a - b);
  for (const id of ids) await ej('SELECT 1 FROM inventario.articulos WHERE id = :id FOR UPDATE', { id }, c);
  let total = 0;
  const movs: number[] = [], cambios: string[] = [];
  for (const [i, l] of ls.entries()) {
    const cant = Math.round(n(l.cantidad) * 100) / 100;
    if (!(cant > 0)) throw err(`Línea ${i + 1}: la cantidad debe ser mayor que cero.`);
    const a = await uno<Record<string, unknown>>(`SELECT id, nombre, unidad, stock_actual, costo_unitario, fecha_vencimiento::text AS fv FROM inventario.articulos
      WHERE id = :id AND deleted_at IS NULL`, { id: l.articulo_id }, c);
    if (!a) throw err(`Línea ${i + 1}: el artículo ya no existe.`);
    const antes = n(a.stock_actual), cArt = n(a.costo_unitario);
    if (l.esperado != null && Math.abs(n(l.esperado) - antes) > 0.004) cambios.push(s(a.nombre));
    const lsub = texto(l.subtipo, 30) || sub, lote = texto(l.lote, 60) || null, venc = fecha(l.vencimiento);
    let despues: number, costo: number;
    if (tipo === 'salida') {
      if (cant > antes + 0.0001) throw err(`«${s(a.nombre)}»: solo hay ${fmt(antes)} ${s(a.unidad)} y se intentan sacar ${fmt(cant)}.`, 409, 'sin_stock');
      despues = Math.round((antes - cant) * 100) / 100;
      costo = l.costo_unitario != null && n(l.costo_unitario) > 0 ? n(l.costo_unitario) : cArt;
      // Un reverso de entrada saca al costo de esa entrada y deja el promedio como si no hubiera entrado (E4).
      const nuevo = l.revierte_id && despues > 0 ? Math.max(0, (antes * cArt - cant * costo) / despues) : cArt;
      await ej(`UPDATE inventario.articulos SET stock_actual = :d, salidas_total = coalesce(salidas_total, 0) + :c, costo_unitario = round(:cu, 4), ult_salida = ${'(now() AT TIME ZONE \'America/Santo_Domingo\')::date'},
        valor_total = round(:d * :cu, 2) WHERE id = :id`, { d: despues, c: cant, cu: nuevo, id: l.articulo_id }, c);
    } else {
      despues = Math.round((antes + cant) * 100) / 100;
      costo = l.costo_unitario != null && n(l.costo_unitario) > 0 ? n(l.costo_unitario) : cArt;
      const nuevo = costo > 0 ? (despues > 0 ? (Math.max(antes, 0) * cArt + cant * costo) / despues : costo) : cArt;
      const fv = s(a.fv) || null, vencArt = venc ? (antes > 0 && fv && fv < venc ? fv : venc) : fv;
      await ej(`UPDATE inventario.articulos SET stock_actual = :d, entradas_total = coalesce(entradas_total, 0) + :c, costo_unitario = round(:cu, 4),
        ult_entrada = (now() AT TIME ZONE 'America/Santo_Domingo')::date, fecha_vencimiento = :fv::date, lote = coalesce(:lote, lote), valor_total = round(:d * :cu, 2) WHERE id = :id`,
      { d: despues, c: cant, cu: nuevo, fv: vencArt, lote, id: l.articulo_id }, c);
    }
    const mot = subtipoLabel(tipo, lsub) + (ref ? ` · ${ref}` : '');
    const m = await uno<{ id: number }>(`INSERT INTO inventario.movimientos (articulo_id, grupo, tipo, subtipo, cantidad, motivo, referencia, responsable_id, responsable_nombre,
        receptor_nombre, costo_unitario, notas, area_destino, lote, vencimiento, stock_anterior, stock_resultante, revierte_id)
      VALUES (:aid, :numero, :tipo, :sub, :cant, :mot, :ref, :uid, :unm, :rec, round(:costo, 4), :notas, :area, :lote, :venc::date, :antes, :despues, :rev) RETURNING id::int`,
    { aid: l.articulo_id, numero, tipo, sub: lsub, cant, mot, ref, uid: autor.uid, unm: autor.nombre, rec, costo, notas, area, lote, venc, antes, despues, rev: l.revierte_id ?? null }, c);
    movs.push(m!.id); total += cant * costo;
  }
  await ej('UPDATE inventario.documentos SET lineas = :n, total_valor = round(:t, 2) WHERE numero = :numero', { n: movs.length, t: total, numero }, c);
  return { numero, ids: movs, lineas: movs.length, total: Math.round(total * 100) / 100, tipo, cambios };
}

export const registrar = (doc: DocReg, lineas: LineaReg[], autor: Autor) => tx((c) => registrarEn(c, doc, lineas, autor));

/** Valida el pedido del navegador (registrar_documento). */
export function docDe(i: Record<string, unknown>): { doc: DocReg; lineas: LineaReg[] } {
  const d = (i.doc ?? i) as Record<string, unknown>;
  const tipo = d.tipo === 'salida' ? 'salida' : d.tipo === 'entrada' ? 'entrada' : null;
  if (!tipo) throw err('Tipo de movimiento inválido.');
  const sub = s(d.subtipo);
  if (!SUBTIPOS_INV[tipo][sub]) throw err('Elige el motivo del movimiento.');
  if (tipo === 'salida' && !texto(d.area_destino) && !['merma', 'vencido', 'devolucion_prov', 'ajuste'].includes(sub)) throw err('Indica el área que recibe la salida.');
  const lineas = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 201).map((x) => {
    const l = x as Record<string, unknown>;
    return { articulo_id: Number(l.articulo_id) || 0, cantidad: n(l.cantidad), costo_unitario: l.costo_unitario === '' || l.costo_unitario == null ? null : n(l.costo_unitario),
      lote: s(l.lote), vencimiento: s(l.vencimiento) };
  });
  return { doc: { tipo, subtipo: sub, referencia: s(d.referencia), proveedor: s(d.proveedor), area_destino: s(d.area_destino), receptor_nombre: s(d.receptor_nombre),
    notas: s(d.notas), firma_responsable: s(d.firma_responsable), firma_receptor: s(d.firma_receptor) }, lineas };
}
