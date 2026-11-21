import type { CentroInv, ComprobanteInv } from '@ecovita/shared';
import { h } from '../../evaluaciones/pdf/piezas';
import { envolver } from '../../evaluaciones/pdf/hoja';
import { AC, CSS_INV, dop, fdo, fh, membrete, num, pieInv } from './membrete';

/** Comprobante de entrada, salida o ajuste (inventario-movimiento-pdf.php): datos, líneas con costo y subtotal, total y firmas. */
export function documentoComprobante(c: CentroInv, d: ComprobanteInv) {
  const ent = d.tipo === 'entrada', trf = d.tipo === 'transferencia', aju = d.numero.startsWith('AJU-');
  const tit = trf ? 'TRANSFERENCIA ENTRE ALMACENES' : aju ? 'COMPROBANTE DE AJUSTE' : ent ? 'COMPROBANTE DE ENTRADA' : 'COMPROBANTE DE SALIDA', col = trf ? '#1d4ed8' : aju ? AC : ent ? '#047857' : '#c2410c';
  const kv: [string, string][] = [['Motivo', d.subtipo_l], ['Fecha y hora', fh(d.creado_en)], ['Registró', d.responsable],
    ...(trf ? [['Sale de', d.almacen] as [string, string], ['Recibe', d.almacen_destino] as [string, string]] : d.almacen ? [[ent ? 'Almacén que recibe' : 'Sale de', d.almacen] as [string, string]] : []),
    ...(d.proveedor ? [['Proveedor', d.proveedor] as [string, string]] : []), ...(d.area && !trf ? [[ent ? 'Origen' : 'Área que recibe', d.area] as [string, string]] : []),
    ...(d.receptor ? [[ent ? 'Entregó' : 'Recibió', d.receptor] as [string, string]] : []), ...(d.referencia ? [['Referencia', d.referencia] as [string, string]] : [])];
  const filas = d.lineas.map((l, i) => `<tr><td class="ev-c c">${i + 1}</td><td class="ev-c">${h(l.codigo)}</td><td class="ev-c"><b>${h(l.nombre)}</b>${l.lote || l.vencimiento ? `<br><small>${[l.lote && `Lote ${h(l.lote)}`, l.vencimiento && `Vence ${fdo(l.vencimiento)}`].filter(Boolean).join(' · ')}</small>` : ''}</td>
<td class="ev-c r">${num(l.cantidad)} ${h(l.unidad)}</td><td class="ev-c r">${dop(l.costo)}</td><td class="ev-c r">${dop(l.cantidad * l.costo)}</td><td class="ev-c r">${l.saldo == null ? '—' : num(l.saldo)}</td></tr>`);
  const firma = (img: string | null, l: string, n: string) => `<td>${img ? `<img src="${img}" alt="">` : ''}<div class="ev-linea"></div><b>${h(n || ' ')}</b><br><span class="lbl">${h(l)}</span></td>`;
  const html = `${membrete(c, `<span class="lbl">Comprobante No.</span><br><strong style="font-size:11pt;color:${col}">${h(d.numero)}</strong><br><span style="font-size:7pt;color:#64748b">${fh(d.creado_en)}</span>`)}
<div class="iv-tit" style="color:${col}">${tit}</div><div class="iv-tit2">${h(d.subtipo_l)}${d.referencia ? ` &middot; ${h(d.referencia)}` : ''}</div>
<table class="ev-tb" style="margin-bottom:6px">${kv.reduce<string[]>((acc, x, i) => { if (i % 2 === 0) acc.push(`<tr><td class="ev-c ev-l" style="width:16%">${h(x[0])}</td><td class="ev-c" style="width:34%"><b>${h(x[1])}</b></td>${kv[i + 1] ? `<td class="ev-c ev-l" style="width:16%">${h(kv[i + 1]![0])}</td><td class="ev-c"><b>${h(kv[i + 1]![1])}</b></td>` : '<td class="ev-c"></td><td class="ev-c"></td>'}</tr>`); return acc; }, []).join('')}</table>
<h5 class="ev-t iv-t">ARTÍCULOS (${d.lineas.length})</h5>
<table class="ev-tb partible"><thead><tr class="ev-th"><td class="ev-c c" style="width:6%">#</td><td class="ev-c" style="width:11%">Código</td><td class="ev-c">Artículo</td><td class="ev-c r">Cantidad</td><td class="ev-c r">Costo</td><td class="ev-c r">Subtotal</td><td class="ev-c r">Saldo</td></tr></thead>
<tbody>${filas.join('')}<tr class="tot"><td class="ev-c"></td><td class="ev-c"></td><td class="ev-c">TOTAL</td><td class="ev-c r">${num(d.lineas.reduce((s, l) => s + l.cantidad, 0))}</td><td class="ev-c"></td><td class="ev-c r">${dop(d.total)}</td><td class="ev-c"></td></tr></tbody></table>
${d.notas ? `<h5 class="ev-t iv-t">NOTAS</h5><p class="ev-just">${h(d.notas).replace(/\n/g, '<br>')}</p>` : ''}
<table class="iv-firmas"><tr>${firma(d.firma_responsable, ent ? 'Recibe en almacén' : trf ? `Entrega (${d.almacen})` : 'Entrega (almacén)', d.responsable)}${firma(d.firma_receptor, ent ? 'Entrega' : trf ? `Recibe (${d.almacen_destino})` : 'Recibe', d.receptor)}</tr></table>`;
  return envolver(`${d.numero} — ${c.nombre}`, html, [pieInv(c), h(d.numero)], '', CSS_INV);
}
