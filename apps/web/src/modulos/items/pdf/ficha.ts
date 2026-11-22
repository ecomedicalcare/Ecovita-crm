import type { CentroInv, ItemDet } from '@ecovita/shared';
import { totalItem } from '@ecovita/shared';
import { api } from '@/lib/api';
import { activarDoc } from '@/lib/ventanaDoc';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA, envolver } from '../../evaluaciones/pdf/hoja';
import { esperarImagenes, paginar } from '../../evaluaciones/pdf/paginar';
import { h } from '../../evaluaciones/pdf/piezas';
import { CSS_INV, dop, fh, membrete, num, pieInv } from '../../inventario/pdf/membrete';
import { B, qf } from '../api';
import type { FiltrosItem } from '@ecovita/shared';

/**
 * Ficha del ítem (item-pdf-render.php del CRM) con el membrete del centro: código, tipo, clasificación, unidad, estatus,
 * precio con ITBIS, codificación, inventario (si aplica) y descripción. En pantalla (imprimir), descargar o en ZIP.
 */
const kv = (a: [string, string][]) => `<table class="ev-tb" style="margin-bottom:6px">${a.reduce<string[]>((acc, x, i) => { if (i % 2 === 0) acc.push(`<tr><td class="ev-c ev-l" style="width:18%">${h(x[0])}</td><td class="ev-c" style="width:32%"><b>${h(x[1])}</b></td>${a[i + 1] ? `<td class="ev-c ev-l" style="width:18%">${h(a[i + 1]![0])}</td><td class="ev-c"><b>${h(a[i + 1]![1])}</b></td>` : '<td class="ev-c"></td><td class="ev-c"></td>'}</tr>`); return acc; }, []).join('')}</table>`;
export function documentoFicha(c: CentroInv, it: ItemDet) {
  const prod = it.tipo_item === 'producto';
  const html = `${membrete(c, `<span class="lbl">Ficha de ítem</span><br><strong style="font-size:11pt;color:#0e7490">${h(it.codigo)}</strong><br><span style="font-size:7pt;color:#64748b">${fh(new Date().toISOString())}</span>`)}
<div class="iv-tit" style="color:#0e7490">${h(it.nombre)}</div><div class="iv-tit2">${prod ? 'Producto con inventario' : 'Servicio médico'} &middot; ${it.estatus === 'activo' ? 'Activo' : 'Inactivo'}</div>
<h5 class="ev-t iv-t">DATOS DEL ÍTEM</h5>${kv([['Código', it.codigo], ['Tipo', prod ? 'Producto con inventario' : 'Servicio médico'], ['Categoría', it.categoria || '—'], ['Subcategoría', it.subcategoria || '—'],
  ['Item Unidad', it.unidad || '—'], ['Marca', it.marca || '—'], ['SKU', it.sku || '—'], ['Código de barra', it.codigo_barra || '—'], ['Referencia', it.referencia || '—'], ['Estatus', it.estatus === 'activo' ? 'Activo' : 'Inactivo']])}
<h5 class="ev-t iv-t">PRECIO</h5>${kv([['Precio', dop(it.precio)], ['ITBIS', it.itbis_pct > 0 ? `${num(it.itbis_pct)} %` : 'Exento'], ['Total al paciente', dop(totalItem(it.precio, it.itbis_pct))],
  ...(prod ? [] : [['Duración en la agenda', `${it.duracion_minutos} min`] as [string, string]])])}
${prod ? `<h5 class="ev-t iv-t">INVENTARIO</h5>${kv([['Stock actual', num(it.stock_actual)], ['Stock mínimo', num(it.stock_minimo)], ['Costo promedio', dop(it.costo_promedio)], ['Valor en existencia', dop(it.stock_actual * it.costo_promedio)]])}` : ''}
${it.descripcion ? `<h5 class="ev-t iv-t">DESCRIPCIÓN</h5><p class="ev-just">${h(it.descripcion).replace(/\n/g, '<br>')}</p>` : ''}`;
  return envolver(`${it.codigo} — ${it.nombre}`, html, [pieInv(c), h(it.codigo)], '', CSS_INV);
}
type Resp = { centro: CentroInv; items: ItemDet[] };
const pedir = (q: string) => api<Resp>(`${B}fichas?${q}`, { cache: 'no-store' });
export async function verFicha(id: number) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
  w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando la ficha…</p>');
  try { const r = await pedir(`ids=${id}`); w.document.open(); w.document.write(documentoFicha(r.centro, r.items[0]!)); w.document.close(); await esperarImagenes(w.document); paginar(w.document); activarDoc(w.document); }
  catch (e) { w.close(); throw e; }
}
const bytes = async (c: CentroInv, it: ItemDet) => (await htmlABytes(documentoFicha(c, it), ...CARTA, undefined, paginar)) as Uint8Array<ArrayBuffer>;
const archivo = (it: ItemDet) => `Ficha_${it.codigo}_${it.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 60)}.pdf`;
export async function descargarFicha(id: number) {
  const r = await pedir(`ids=${id}`), it = r.items[0]!;
  guardar(new Blob([await bytes(r.centro, it)], { type: 'application/pdf' }), archivo(it));
}
/** ZIP de fichas: de la selección (ids) o de todo el filtro actual (máx. 200). */
export async function zipFichas(ids: number[], f: FiltrosItem | null, avance: (hechos: number, total: number) => void) {
  const r = await pedir(ids.length ? `ids=${ids.join(',')}` : `filtro=1&${qf(f!)}`);
  const { zipSync } = await import('fflate'), z: Record<string, Uint8Array> = {};
  for (const [k, it] of r.items.entries()) { avance(k, r.items.length); z[archivo(it)] = await bytes(r.centro, it); }
  avance(r.items.length, r.items.length);
  guardar(new Blob([zipSync(z, { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `Fichas_Items_${new Date().toISOString().slice(0, 10)}.zip`);
  return r.items.length;
}
