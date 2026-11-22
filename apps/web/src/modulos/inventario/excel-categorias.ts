import { catInfo, type ArticuloInv, type CentroInv } from '@ecovita/shared';
import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';

/** Colores y formatos del Excel del inventario (los mismos del CRM: violeta del módulo, zebra lila y totales). */
export const AC = '#7C3AED', ACD = '#4C1D95', ACL = '#F5F3FF', GR = '#64748B', LN = '#E2E8F0';
export const FMT_M = '#,##0.00', FMT_E = '#,##0', FMT_F = 'dd/mm/yyyy';
export const CAB: EstiloX = { b: true, sz: 9.5, color: '#FFFFFF', bg: AC, h: 'center', v: 'center', wrap: true, borde: true, bordeColor: '#6D28D9' };
export const TOT: EstiloX = { bg: '#EDE9FE', b: true, sz: 10, color: ACD, borde: 'arriba', bordeColor: AC, bordeEstilo: 'medium', v: 'center' };
export const fechaHoy = (d: Date) => d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const horaHoy = (d: Date) => d.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', hour12: true });

interface Grupo { n: number; con: number; bajo: number; agot: number; valor: number; color: string }

/** Hoja 2 «Por categoría»: artículos, con existencia, por reponer, agotados, valor y % del valor, con totales en fórmula. */
export function hojaCategorias(filas: ArticuloInv[], centro: CentroInv, filtros: string[], d: Date): HojaX {
  const g = new Map<string, Grupo>();
  for (const f of filas) {
    const c = f.categoria || 'Sin categoría';
    const x = g.get(c) ?? { n: 0, con: 0, bajo: 0, agot: 0, valor: 0, color: f.cat_color || catInfo(c).color };
    x.n++; x.valor += f.valor;
    if (f.stock_actual > 0) x.con++;
    if (f.estado === 'critico' || f.estado === 'bajo') x.bajo++;
    if (f.estado === 'agotado') x.agot++;
    g.set(c, x);
  }
  const cats = [...g.entries()].sort((a, b) => b[1].valor - a[1].valor || b[1].n - a[1].n);
  const total = cats.reduce((s, [, v]) => s + v.valor, 0);
  const h = new HojaX('Por categoría').vertical();
  h.anchos = [30, 12, 14, 14, 12, 18, 12];
  h.alto(1, 22).alto(2, 16).alto(3, 16).alto(4, 5).alto(6, 30);
  h.celda(1, 1, centro.nombre, { b: true, sz: 14, color: '#0F172A', v: 'center' }).unir(1, 1, 1, 7);
  h.celda(2, 1, `Existencias por categoría · ${fechaHoy(d)}`, { b: true, sz: 10, color: AC, v: 'center' }).unir(2, 1, 2, 7);
  h.celda(3, 1, filtros.join('   ·   '), { sz: 8.5, i: true, color: GR, v: 'center' }).unir(3, 1, 3, 7);
  h.unir(4, 1, 4, 7, { bg: AC });
  ['Categoría', 'Artículos', 'Con existencia', 'Bajo mínimo / por reponer', 'Agotados', 'Valor (RD$)', '% del valor'].forEach((t, i) => h.celda(6, i + 1, t, CAB));
  const ini = 7, filaTot = ini + cats.length;
  cats.forEach(([c, v], i) => {
    const r = ini + i, b: EstiloX = { bg: i % 2 ? '#FAF9FF' : '#FFFFFF', borde: 'abajo', bordeColor: LN, sz: 10, v: 'center' };
    const ent: EstiloX = { ...b, h: 'right', fmt: FMT_E };
    h.alto(r, 18).fila(r, [c, v.n, v.con, v.bajo, v.agot, Math.round(v.valor * 100) / 100, { f: `IF($F$${filaTot}=0,0,F${r}/$F$${filaTot})`, v: total > 0 ? v.valor / total : 0 }], [
      { ...b, b: true, color: v.color }, ent, ent, v.bajo ? { ...ent, color: '#C2410C', b: true } : ent, v.agot ? { ...ent, color: '#B91C1C', b: true } : ent,
      { ...b, h: 'right', fmt: FMT_M, b: true }, { ...b, h: 'right', fmt: '0.0%', color: '#475569' }]);
  });
  // Sin categorías no hay rango que sumar (el CRM sumaba la propia fila del total: referencia circular)
  const fin = filaTot - 1, suma = (k: string, v: number) => (cats.length ? { f: `SUM(${k}${ini}:${k}${fin})`, v } : v);
  const tr: EstiloX = { ...TOT, h: 'right', fmt: FMT_E };
  h.alto(filaTot, 22).fila(filaTot, ['TOTAL', suma('B', filas.length), suma('C', cats.reduce((s, [, v]) => s + v.con, 0)), suma('D', cats.reduce((s, [, v]) => s + v.bajo, 0)),
    suma('E', cats.reduce((s, [, v]) => s + v.agot, 0)), suma('F', Math.round(total * 100) / 100), { f: `IF(F${filaTot}=0,0,1)`, v: total > 0 ? 1 : 0 }],
  [TOT, tr, tr, tr, tr, { ...TOT, h: 'right', fmt: FMT_M }, { ...TOT, h: 'right', fmt: '0.0%' }]);
  return h.inmovilizar(6, 0).titulosImpresion(6, 6).pie(`${centro.nombre} — Existencias por categoría — ${fechaHoy(d)} ${horaHoy(d)}`);
}
