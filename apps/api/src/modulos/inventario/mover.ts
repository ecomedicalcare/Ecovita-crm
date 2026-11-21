import { tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, log, n, s, texto, type Quien } from './comun';
import { registrar, registrarEn, type Autor, type LineaReg } from './registrar';
import { docDe } from './doc';
import { almacenDe, disponible, sembrar } from './lotes';

/** Movimientos: comprobante de entrada/salida, reverso al costo original (E4) y conteo físico protegido (E3). */
const nf = (x: number) => x.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function registrarDocumento(q: Quien, i: Record<string, unknown>, p: Peticion, autor: Autor) {
  exigir(q, 'puede_mover_inventario');
  const { doc, lineas } = docDe(i);
  const r = await registrar(doc, lineas, autor);
  await log(q, r.tipo, `Comprobante ${r.numero}: ${r.lineas} línea(s) · RD$ ${nf(r.total)}`, p, r.ids[0]);
  return { ...r, msg: `${r.tipo === 'entrada' ? 'Entrada' : r.tipo === 'salida' ? 'Salida' : 'Transferencia'} ${r.numero} registrada · ${r.lineas} artículo${r.lineas === 1 ? '' : 's'}.` };
}

export async function revertirMovimiento(q: Quien, i: Record<string, unknown>, p: Peticion, autor: Autor) {
  exigir(q, 'puede_mover_inventario');
  const id = Number(i.id) || 0, motivo = texto(i.motivo, 300);
  if (!motivo) throw err('Escribe por qué se revierte (queda en el kardex).');
  const r = await tx(async (c) => {
    const m = await uno(`SELECT m.*, EXISTS (SELECT 1 FROM inventario.movimientos r WHERE r.revierte_id = m.id AND r.deleted_at IS NULL) AS ya
      FROM inventario.movimientos m WHERE m.id = :id AND m.deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!m) throw err('Movimiento no encontrado.', 404, 'no_encontrado');
    if (m.ya) throw err('Este movimiento ya fue revertido.', 409, 'ya_revertido');
    if (m.revierte_id) throw err('Este movimiento ya es un reverso: no se puede revertir otra vez.', 409, 'es_reverso');
    if (m.subtipo === 'transferencia') throw err('Una transferencia no se revierte: transfiere de vuelta al almacén de origen.', 409, 'es_transferencia');
    const contrario = m.tipo === 'entrada' ? 'salida' : 'entrada';
    // Vuelve al mismo lote y almacén (los movimientos del CRM, sin lote, van al central: FEFO o un lote nuevo).
    return registrarEn(c, { tipo: contrario, subtipo: 'reverso', prefijo: 'AJU', referencia: `Reverso de ${s(m.grupo) || `#${id}`}`, area_destino: s(m.area_destino), notas: motivo,
      almacen_id: Number(m.almacen_id) || undefined },
      [{ articulo_id: Number(m.articulo_id), cantidad: n(m.cantidad), costo_unitario: n(m.costo_unitario), revierte_id: id, lote: s(m.lote), vencimiento: m.vencimiento ? String(m.vencimiento).slice(0, 10) : '',
        lote_id: Number(m.lote_id) || undefined }], autor).catch((e: { codigo?: string }) => {
      if (e?.codigo === 'sin_stock' && m.tipo === 'entrada') throw err('Ya salió parte de lo que entró en ese lote, así que no se puede revertir completo: registra una salida por ajuste con lo que queda.', 409, 'sin_stock');
      throw e;
    });
  });
  await log(q, 'revertir', `Movimiento #${id} revertido con ${r.numero}: ${motivo}`, p, id);
  return { ...r, msg: `Movimiento revertido con el ajuste ${r.numero}.` };
}

/**
 * Conteo físico (E3): cada línea trae lo contado y lo que el sistema decía al empezar (`esperado`). La diferencia se calcula contra
 * esa foto (lo que pasó durante el conteo no se pierde) y todo va en una sola transacción. Si alguien movió un artículo mientras se
 * contaba, se avisa con su nombre.
 */
export async function aplicarConteo(q: Quien, i: Record<string, unknown>, p: Peticion, autor: Autor) {
  exigir(q, 'puede_mover_inventario');
  const notas = texto(i.notas, 500) || 'Conteo físico';
  const almPedido = Number(i.almacen_id) || 0;
  const pedidas = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 500).map((x) => x as Record<string, unknown>)
    .filter((l) => Number(l.articulo_id) > 0 && l.contado !== '' && l.contado != null && Number.isFinite(Number(l.contado)));
  if (!pedidas.length) throw err('Escribe al menos una cantidad contada.');
  const r = await tx(async (c) => {
    const alm = await almacenDe(c, almPedido);
    const mas: LineaReg[] = [], menos: LineaReg[] = [], cambiaron: string[] = [];
    for (const l of [...pedidas].sort((a, b) => Number(a.articulo_id) - Number(b.articulo_id))) {
      const a = await uno('SELECT id, nombre, stock_actual, entradas_total, stock_inicial FROM inventario.articulos WHERE id = :id AND deleted_at IS NULL FOR UPDATE', { id: Number(l.articulo_id) }, c);
      if (!a) continue;
      await sembrar(c, Number(a.id));
      const total = n(a.stock_actual), actual = await disponible(c, Number(a.id), alm.id), esperado = l.esperado == null || l.esperado === '' ? actual : n(l.esperado), contado = Math.max(0, n(l.contado));
      if (Math.abs(esperado - actual) > 0.004) cambiaron.push(s(a.nombre));
      const dif = Math.round((contado - esperado) * 100) / 100;
      if (Math.abs(dif) < 0.005) continue;
      const primera = n(a.entradas_total) <= 0 && n(a.stock_inicial) <= 0 && total <= 0;
      if (dif > 0) mas.push({ articulo_id: Number(a.id), cantidad: dif, subtipo: primera ? 'inicial' : 'ajuste' });
      else menos.push({ articulo_id: Number(a.id), cantidad: Math.min(-dif, actual), subtipo: 'ajuste' });
    }
    const docs = [];
    if (mas.length) docs.push(await registrarEn(c, { tipo: 'entrada', subtipo: 'conteo', prefijo: 'AJU', referencia: `Conteo físico · ${alm.nombre}`, notas, almacen_id: alm.id }, mas, autor));
    const menos2 = menos.filter((l) => l.cantidad > 0);
    if (menos2.length) docs.push(await registrarEn(c, { tipo: 'salida', subtipo: 'conteo', prefijo: 'AJU', referencia: `Conteo físico · ${alm.nombre}`, notas, almacen_id: alm.id }, menos2, autor));
    return { docs, ajustes: mas.length + menos2.length, cambiaron };
  });
  const aviso = r.cambiaron.length ? ` Durante el conteo se movieron ${r.cambiaron.length} artículo(s) (${r.cambiaron.slice(0, 3).join(', ')}${r.cambiaron.length > 3 ? '…' : ''}): el ajuste se calculó sobre lo que había al empezar.` : '';
  if (!r.ajustes) return { ajustes: 0, docs: [], cambiaron: r.cambiaron, msg: `El conteo coincide con el sistema: no hubo que ajustar nada.${aviso}` };
  await log(q, 'ajuste', `Conteo físico: ${r.ajustes} artículo(s) ajustado(s) (${r.docs.map((d) => d.numero).join(', ')})`, p);
  return { ...r, msg: `Conteo aplicado: ${r.ajustes} artículo${r.ajustes === 1 ? '' : 's'} ajustado${r.ajustes === 1 ? '' : 's'} (${r.docs.map((d) => d.numero).join(', ')}).${aviso}` };
}
