import { ESTADOS_OC, type CentroInv, type OrdenCompraDet } from '@ecovita/shared';
import { h } from '../../evaluaciones/pdf/piezas';
import { envolver } from '../../evaluaciones/pdf/hoja';
import { CSS_INV, dop, fdo, fh, membrete, num, pieInv } from './membrete';

/** Orden de compra en carta (inventario-3): proveedor, entrega, líneas con cantidad, costo y subtotal, total y firma. */
export function documentoOrden(c: CentroInv, o: OrdenCompraDet) {
  const col = '#0e7490', e = ESTADOS_OC[o.estado];
  const kv: [string, string][] = [['Proveedor', o.proveedor], ['RNC', o.proveedor_rnc || '—'], ['Teléfono', o.proveedor_tel || '—'], ['Correo', o.proveedor_correo || '—'],
    ['Entregar en', o.almacen || 'Almacén central'], ['Fecha esperada', o.fecha_esperada ? fdo(o.fecha_esperada) : 'A convenir'], ['Preparó', o.creado_por || '—'], ['Estado', e.l]];
  const parcial = o.lineas.some((l) => l.recibida > 0);
  const filas = o.lineas.map((l, i) => `<tr><td class="ev-c c">${i + 1}</td><td class="ev-c">${h(l.codigo)}</td><td class="ev-c"><b>${h(l.nombre)}</b></td>
<td class="ev-c r">${num(l.cantidad)} ${h(l.unidad)}</td>${parcial ? `<td class="ev-c r">${num(l.recibida)}</td>` : ''}<td class="ev-c r">${dop(l.costo_unitario)}</td><td class="ev-c r">${dop(l.subtotal)}</td></tr>`);
  const html = `${membrete(c, `<span class="lbl">Orden de compra No.</span><br><strong style="font-size:11pt;color:${col}">${h(o.numero)}</strong><br><span style="font-size:7pt;color:#64748b">${fh(o.enviada_en ?? o.creado_en)}</span>`)}
<div class="iv-tit" style="color:${col}">ORDEN DE COMPRA</div><div class="iv-tit2">${h(o.proveedor)}${o.estado === 'cancelada' ? ` &middot; CANCELADA: ${h(o.motivo_cancelacion)}` : ''}</div>
<table class="ev-tb" style="margin-bottom:6px">${kv.reduce<string[]>((acc, x, i) => { if (i % 2 === 0) acc.push(`<tr><td class="ev-c ev-l" style="width:16%">${h(x[0])}</td><td class="ev-c" style="width:34%"><b>${h(x[1])}</b></td><td class="ev-c ev-l" style="width:16%">${h(kv[i + 1]![0])}</td><td class="ev-c"><b>${h(kv[i + 1]![1])}</b></td></tr>`); return acc; }, []).join('')}</table>
<h5 class="ev-t iv-t">ARTÍCULOS (${o.lineas.length})</h5>
<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c c" style="width:6%">#</td><td class="ev-c" style="width:12%">Código</td><td class="ev-c">Artículo</td><td class="ev-c r">Cantidad</td>${parcial ? '<td class="ev-c r">Recibido</td>' : ''}<td class="ev-c r">Costo</td><td class="ev-c r">Subtotal</td></tr></thead>
<tbody>${filas.join('')}<tr class="tot"><td class="ev-c"></td><td class="ev-c"></td><td class="ev-c">TOTAL</td><td class="ev-c r">${num(o.lineas.reduce((s, l) => s + l.cantidad, 0))}</td>${parcial ? '<td class="ev-c"></td>' : ''}<td class="ev-c"></td><td class="ev-c r">${dop(o.total)}</td></tr></tbody></table>
${o.notas ? `<h5 class="ev-t iv-t">NOTAS PARA EL PROVEEDOR</h5><p class="ev-just">${h(o.notas).replace(/\n/g, '<br>')}</p>` : ''}
<p class="iv-nota">Favor incluir el número de esta orden en la factura y el conduce. Precios en pesos dominicanos; impuestos según la factura del proveedor.</p>
<table class="iv-firmas"><tr><td><div class="ev-linea"></div><b>${h(o.creado_por || ' ')}</b><br><span class="lbl">Autoriza (${h(c.nombre)})</span></td><td><div class="ev-linea"></div><b>&nbsp;</b><br><span class="lbl">Recibe la orden (${h(o.proveedor)})</span></td></tr></table>`;
  return envolver(`${o.numero} — ${c.nombre}`, html, [pieInv(c), h(o.numero)], '', CSS_INV);
}
