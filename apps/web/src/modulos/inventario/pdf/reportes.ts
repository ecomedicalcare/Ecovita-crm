import { ESTADOS_INV, type ArticuloInv, type ReporteInv, type TipoRepInv } from '@ecovita/shared';
import { h } from '../../evaluaciones/pdf/piezas';
import { envolver } from '../../evaluaciones/pdf/hoja';
import { AC, CSS_INV, dop, fdo, fh, kpis, membrete, num, pieInv } from './membrete';

/**
 * Reportes del inventario (inventario-pdf.php, carta con membrete): existencias valorizadas por categoría, reposición (lista
 * de compras con lo sugerido), movimientos del período, consumo por área, vencimientos y la hoja de conteo (ciega opcional).
 */
export const TITULOS: Record<TipoRepInv, [string, string]> = {
  existencias: ['EXISTENCIAS VALORIZADAS', 'Inventario por categoría con costo promedio y valor'], reposicion: ['LISTA DE COMPRAS', 'Artículos por reponer con la cantidad sugerida (hasta el máximo)'],
  movimientos: ['MOVIMIENTOS DEL INVENTARIO', 'Entradas, salidas y ajustes del período'], consumo: ['CONSUMO POR ÁREA', 'Salidas de consumo y uso en estudios del período'],
  vencimientos: ['VENCIMIENTOS', 'Artículos con existencias vencidos o por vencer'], conteo: ['HOJA DE CONTEO FÍSICO', 'Escriba la cantidad contada de cada artículo'],
};
const t = (x: string) => `<h5 class="ev-t iv-t">${x}</h5>`;
const tabla = (cab: [string, string?][], filas: string[], tot = '') => `<table class="ev-tb partible"><thead><tr class="ev-th">${cab.map(([c, cl]) => `<td class="ev-c${cl ? ` ${cl}` : ''}">${c}</td>`).join('')}</tr></thead><tbody>${filas.join('')}${tot}</tbody></table>`;
const td = (x: string, cl = '') => `<td class="ev-c${cl ? ` ${cl}` : ''}">${x}</td>`;
const art = (a: ArticuloInv) => `<b>${h(a.nombre)}</b><br><small>${h([a.presentacion, a.marca].filter(Boolean).join(' · '))}</small>`;
const est = (a: ArticuloInv) => { const e = ESTADOS_INV[a.estado]; return `<span class="iv-est" style="color:${e.c}">${h(e.l)}</span>`; };
const porCat = (xs: ArticuloInv[]) => { const m = new Map<string, ArticuloInv[]>(); for (const a of xs) m.set(a.categoria || 'Sin categoría', [...(m.get(a.categoria || 'Sin categoría') ?? []), a]); return [...m]; };

function cuerpo(r: ReporteInv): string {
  const as = r.articulos ?? [];
  if (r.tipo === 'existencias') {
    const v = as.reduce((s, a) => s + a.valor, 0);
    return kpis([['Artículos', num(as.length)], ['Valor total', dop(v), AC], ['Agotados', num(as.filter((a) => a.estado === 'agotado').length), '#dc2626'], ['Por reponer', num(as.filter((a) => a.estado === 'critico' || a.estado === 'bajo').length), '#d97706']])
      + porCat(as).map(([c, xs]) => `${t(`${h(c.toUpperCase())} &middot; ${xs.length} &middot; ${dop(xs.reduce((s, a) => s + a.valor, 0))}`)}${tabla([['Código'], ['Artículo'], ['Ubicación'], ['Existencia', 'r'], ['Mín.', 'r'], ['Costo prom.', 'r'], ['Valor', 'r'], ['Estado']],
        xs.map((a) => `<tr>${td(h(a.codigo))}${td(art(a))}${td(h(a.ubicacion))}${td(`${num(a.stock_actual)} ${h(a.unidad)}`, 'r')}${td(num(a.stock_minimo), 'r')}${td(dop(a.costo_unitario), 'r')}${td(dop(a.valor), 'r')}${td(est(a))}</tr>`))}`).join('');
  }
  if (r.tipo === 'reposicion') {
    const est$ = as.reduce((s, a) => s + a.sugerido * a.costo_unitario, 0);
    const grupos = new Map<string, ArticuloInv[]>(); for (const a of as) grupos.set(a.proveedor || 'Sin proveedor habitual', [...(grupos.get(a.proveedor || 'Sin proveedor habitual') ?? []), a]);
    return kpis([['Artículos a pedir', num(as.length)], ['Agotados', num(as.filter((a) => a.estado === 'agotado').length), '#dc2626'], ['Costo estimado', dop(est$), AC]])
      + [...grupos].map(([p, xs]) => `${t(h(p.toUpperCase()))}${tabla([['✓', 'c'], ['Código'], ['Artículo'], ['Hay', 'r'], ['Mín.', 'r'], ['Pedir', 'r'], ['Estimado', 'r']],
        xs.map((a) => `<tr>${td('<div class="iv-caja" style="width:4mm;margin:auto"></div>', 'c')}${td(h(a.codigo))}${td(art(a))}${td(`${num(a.stock_actual)} ${h(a.unidad)}`, 'r')}${td(num(a.stock_minimo), 'r')}${td(`<b>${num(a.sugerido)}</b>`, 'r')}${td(dop(a.sugerido * a.costo_unitario), 'r')}</tr>`),
        `<tr class="tot">${td('')}${td('')}${td('Subtotal')}${td('')}${td('')}${td('')}${td(dop(xs.reduce((s, a) => s + a.sugerido * a.costo_unitario, 0)), 'r')}</tr>`)}`).join('');
  }
  if (r.tipo === 'vencimientos') { // por lote y almacén (E1)
    const ls = r.lotes ?? [];
    return kpis([['Lotes vencidos', num(ls.filter((l) => (l.dias_vence ?? 0) < 0).length), '#dc2626'], [`Vencen en ${r.dias ?? 60} días`, num(ls.filter((l) => (l.dias_vence ?? 0) >= 0).length), '#d97706'], ['Valor en riesgo', dop(ls.reduce((s, l) => s + l.cantidad * l.costo, 0)), AC]])
      + tabla([['Vence'], ['Situación'], ['Código'], ['Artículo'], ['Almacén'], ['Lote'], ['Cantidad', 'r'], ['Valor', 'r']], ls.map((l) => { const d = l.dias_vence ?? 0;
        return `<tr>${td(fdo(l.vencimiento))}${td(`<span class="iv-est" style="color:${d < 0 ? '#dc2626' : d <= 30 ? '#ea580c' : '#d97706'}">${d < 0 ? `Vencido hace ${-d} d` : d === 0 ? 'Vence hoy' : `En ${d} días`}</span>`)}${td(h(l.codigo))}${td(`<b>${h(l.nombre)}</b><br><small>${h(l.presentacion)}</small>`)}${td(h(l.almacen))}${td(h(l.lote) || '—')}${td(`${num(l.cantidad)} ${h(l.unidad)}`, 'r')}${td(dop(l.cantidad * l.costo), 'r')}</tr>`; }));
  }
  if (r.tipo === 'conteo') {
    return `<p style="font-size:8pt;margin-bottom:4px">Contado por: ______________________________ &nbsp; Fecha: ____/____/________ &nbsp; Revisado por: ______________________________</p>`
      + porCat(as).map(([c, xs]) => `${t(h(c.toUpperCase()))}${tabla([['Código'], ['Artículo'], ['Ubicación'], ['Unidad'], ...(r.ciego ? [] : [['Sistema', 'r'] as [string, string]]), ['Contado', 'c'], ['Observación']],
        xs.map((a) => `<tr>${td(h(a.codigo))}${td(art(a))}${td(h(a.ubicacion))}${td(h(a.unidad))}${r.ciego ? '' : td(num(a.stock_actual), 'r')}${td('<div class="iv-caja"></div>', 'c')}${td('<div class="iv-caja"></div>')}</tr>`))}`).join('');
  }
  if (r.tipo === 'movimientos') {
    const ms = r.movimientos ?? [], e = ms.filter((m) => m.tipo === 'entrada').reduce((s, m) => s + m.valor, 0), sa = ms.filter((m) => m.tipo === 'salida').reduce((s, m) => s + m.valor, 0);
    return kpis([['Movimientos', num(ms.length)], ['Entradas', dop(e), '#059669'], ['Salidas', dop(sa), '#ea580c'], ['Neto', dop(e - sa), AC]])
      + tabla([['Fecha'], ['Comprobante'], ['Motivo'], ['Artículo'], ['Cantidad', 'r'], ['Destino / origen'], ['Saldo', 'r'], ['Valor', 'r'], ['Responsable']], ms.map((m) =>
        `<tr>${td(fh(m.creado_en))}${td(h(m.grupo))}${td(h(m.subtipo_l))}${td(`<b>${h(m.nombre)}</b><br><small>${h(m.codigo)}</small>`)}${td(`<b style="color:${m.tipo === 'entrada' ? '#047857' : '#c2410c'}">${m.tipo === 'entrada' ? '+' : '−'}${num(m.cantidad)}</b>`, 'r')}${td(h(m.area || (m.tipo === 'entrada' ? 'Almacén' : '')) + (m.receptor ? `<br><small>${h(m.receptor)}</small>` : ''))}${td(m.saldo == null ? '—' : num(m.saldo), 'r')}${td(dop(m.valor), 'r')}${td(h(m.responsable))}</tr>`));
  }
  const cs = r.consumo ?? [], tot = cs.reduce((s, x) => s + x.valor, 0), dias = Math.max(1, Math.round((Date.parse(r.hasta) - Date.parse(r.desde)) / 864e5) + 1);
  const areas = new Map<string, typeof cs>(); for (const x of cs) areas.set(x.area, [...(areas.get(x.area) ?? []), x]);
  const orden = [...areas].sort((a, b) => b[1].reduce((s, x) => s + x.valor, 0) - a[1].reduce((s, x) => s + x.valor, 0)), max = Math.max(1, ...orden.map(([, xs]) => xs.reduce((s, x) => s + x.valor, 0)));
  return kpis([['Consumo total', dop(tot), AC], ['Promedio diario', dop(tot / dias)], ['Áreas', num(areas.size)]])
    + tabla([['Área'], ['Participación'], ['Artículos', 'r'], ['Valor', 'r'], ['%', 'r']], orden.map(([a, xs]) => { const v = xs.reduce((s, x) => s + x.valor, 0);
      return `<tr>${td(`<b>${h(a)}</b>`)}${td(`<div class="iv-bar"><i style="width:${Math.round((v / max) * 100)}%"></i></div>`)}${td(num(xs.length), 'r')}${td(dop(v), 'r')}${td(tot ? `${Math.round((v / tot) * 1000) / 10}%` : '0%', 'r')}</tr>`; }))
    + orden.map(([a, xs]) => `${t(`${h(a.toUpperCase())} &middot; ${dop(xs.reduce((s, x) => s + x.valor, 0))}`)}${tabla([['Código'], ['Artículo'], ['Cantidad', 'r'], ['Salidas', 'r'], ['Valor', 'r']],
      xs.map((x) => `<tr>${td(h(x.codigo))}${td(`<b>${h(x.nombre)}</b>`)}${td(`${num(x.cant)} ${h(x.unidad)}`, 'r')}${td(num(x.n), 'r')}${td(dop(x.valor), 'r')}</tr>`))}`).join('');
}

export function documentoReporte(r: ReporteInv) {
  const [tit, sub] = TITULOS[r.tipo], f = r.filtros, conFechas = r.tipo === 'movimientos' || r.tipo === 'consumo';
  const filtros = [r.almacen && `Almacén: ${r.almacen}`, f.categoria && `Categoría: ${f.categoria}`, f.area && `Área: ${f.area}`, f.ubicacion && `Ubicación: ${f.ubicacion}`, f.q && `Búsqueda: «${f.q}»`, r.tipo === 'conteo' && r.ciego && 'Conteo ciego'].filter(Boolean).join(' · ');
  const vacio = !(r.articulos?.length || r.movimientos?.length || r.consumo?.length || r.lotes?.length);
  const html = `${membrete(r.centro, `<span class="lbl">Reporte de inventario</span><br><strong style="font-size:9pt;color:#0f172a">${h(tit)}</strong><br><span style="font-size:7pt;color:#64748b">Generado: ${fh(r.generado)}</span>`)}
<div class="iv-tit">${h(tit)}</div><div class="iv-tit2">${h(sub)}${conFechas ? ` &middot; del ${fdo(r.desde)} al ${fdo(r.hasta)}` : ''}${filtros ? `<br>${h(filtros)}` : ''}</div>
${vacio ? '<p style="text-align:center;color:#64748b;padding:12mm 0">No hay datos para este reporte con los filtros elegidos.</p>' : cuerpo(r)}
<p class="iv-nota">Costos en pesos dominicanos (RD$), costo promedio ponderado. Ecognia · Inventario médico.</p>`;
  return envolver(`${tit[0]}${tit.slice(1).toLowerCase()} — ${r.centro.nombre}`, html, [pieInv(r.centro), h(tit)], '', CSS_INV);
}
