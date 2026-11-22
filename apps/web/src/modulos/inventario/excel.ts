import { ESTADOS_INV, VISTAS_INV, type ArticuloInv, type CentroInv, type EstadoInv, type FiltrosInv } from '@ecovita/shared';
import { api } from '@/lib/api';
import { HojaX, logoPng, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { guardar } from '../docmed/pdf/bytes';
import { B, qf } from './api';
import { AC, ACD, ACL, CAB, FMT_E, FMT_F, FMT_M, GR, LN, TOT, fechaHoy, hojaCategorias, horaHoy } from './excel-categorias';

/**
 * Excel de existencias (exportar_excel del CRM, Ronda 12): logo y datos del centro, título, fecha y quién lo generó, filtros,
 * tarjetas de resumen, encabezado con color e inmovilizado, autofiltro, números y fechas reales, estado con color, valor con
 * fórmula, total con SUBTOTAL (se ajusta al filtrar), nota de cómo se calcula y hoja «Por categoría». Impresión horizontal
 * ajustada al ancho. Los datos y el logo del centro vienen de la configuración (clinic_*); luego, del módulo Configuraciones.
 */
type Fila = ArticuloInv & { c30: number };
interface Resp { centro: CentroInv; filas: Fila[]; ajustes: { dias_vencer: number; factor: number }; usuario: string; almacen: string }

const COLS: [string, number][] = [['Código', 12], ['Artículo', 38], ['Categoría', 25], ['Área', 22], ['Presentación', 18], ['Marca', 14], ['Unidad', 10],
  ['Stock', 10], ['Mínimo', 10], ['Máximo', 10], ['Sugerido pedir', 11], ['Costo prom. (RD$)', 13], ['Valor (RD$)', 15], ['Consumo 30 días', 11],
  ['Cobertura (días)', 11], ['Estado', 14], ['Ubicación', 28], ['Proveedor', 22], ['Lote', 12], ['Vence', 12], ['Estatus', 11]];
const ESTADO_X: Record<EstadoInv, [string, string]> = { agotado: ['#B91C1C', '#FEE2E2'], critico: ['#C2410C', '#FFEDD5'], bajo: ['#B45309', '#FEF3C7'],
  exceso: ['#1D4ED8', '#DBEAFE'], ok: ['#047857', '#D1FAE5'], sin_registro: ['#475569', '#F1F5F9'] };
const N = COLS.length, FH = 9, MITAD = 12;
const ent = (x: number | null) => x !== null && Math.abs(x - Math.round(x)) < 1e-4;

function filtrosTxt(f: FiltrosInv, r: Resp): string[] {
  const vista = VISTAS_INV.find(([v]) => v === f.vista)?.[1] ?? 'Todos';
  return [`Vista: ${f.vista === 'todos' || f.vista === 'movimientos' ? 'Artículos activos' : f.vista === 'vencer' ? `Por vencer (${r.ajustes.dias_vencer} días)` : vista}`,
    ...(r.almacen ? [`Almacén: ${r.almacen}`] : []), ...(f.categoria ? [`Categoría: ${f.categoria}`] : []), ...(f.area ? [`Área: ${f.area}`] : []),
    ...(f.q.trim() ? [`Búsqueda: «${f.q.trim()}»`] : [])];
}

function membrete(h: HojaX, r: Resp, d: Date, fil: string[]) {
  const c = r.centro, c0 = h.logo ? 2 : 1, der = (t: string, s: EstiloX, fila: number) => h.celda(fila, MITAD + 1, t, { ...s, h: 'right', v: 'center' }).unir(fila, MITAD + 1, fila, N);
  h.alto(1, 24).alto(2, 16).alto(3, 16).alto(4, 5).alto(5, 20);
  h.celda(1, c0, `${c.nombre}${c.comercial ? ` · ${c.comercial}` : ''}`, { b: true, sz: 16, color: '#0F172A', v: 'center' }).unir(1, c0, 1, MITAD);
  h.celda(2, c0, c.slogan || 'Inventario médico', { b: true, sz: 10, color: AC, v: 'center' }).unir(2, c0, 2, MITAD);
  h.celda(3, c0, [c.rnc && `RNC ${c.rnc}`, c.direccion, c.telefono && `Tel. ${c.telefono}`, c.email].filter(Boolean).join('   ·   '), { sz: 9, color: GR, v: 'center' }).unir(3, c0, 3, MITAD);
  der('EXISTENCIAS DE INVENTARIO', { b: true, sz: 14, color: AC }, 1);
  der(`Valorizadas al ${fechaHoy(d)} · ${horaHoy(d)}`, { sz: 10, color: '#334155' }, 2);
  der(r.usuario ? `Generado por ${r.usuario}` : '', { sz: 9, color: GR }, 3);
  h.unir(4, 1, 4, N, { bg: AC });
  h.celda(5, 1, `Filtros  ›  ${fil.join('   ·   ')}`, { sz: 9, i: true, color: '#475569', v: 'center' }).unir(5, 1, 5, N);
}

function tarjetas(h: HojaX, filas: Fila[], dv: number) {
  const k = { valor: 0, bajo: 0, agot: 0, sin: 0, vence: 0 };
  for (const f of filas) {
    k.valor += f.valor;
    if (f.estado === 'critico' || f.estado === 'bajo') k.bajo++;
    if (f.estado === 'agotado') k.agot++;
    if (f.estado === 'sin_registro') k.sin++;
    if (f.dias_vence !== null && f.dias_vence <= dv && f.stock_actual > 0) k.vence++;
  }
  const xs: [number, number, string, number, string, string][] = [[1, 2, 'ARTÍCULOS', filas.length, FMT_E, ACD], [3, 4, 'VALOR TOTAL (RD$)', Math.round(k.valor * 100) / 100, FMT_M, ACD],
    [5, 7, 'BAJO MÍNIMO / POR REPONER', k.bajo, FMT_E, k.bajo ? '#C2410C' : ACD], [8, 11, 'AGOTADOS', k.agot, FMT_E, k.agot ? '#B91C1C' : ACD],
    [12, 14, `POR VENCER (${dv} DÍAS)`, k.vence, FMT_E, k.vence ? '#B45309' : ACD], [15, 17, 'SIN REGISTRAR', k.sin, FMT_E, '#475569']];
  h.alto(6, 16).alto(7, 26).alto(8, 8);
  const bt: EstiloX = { bg: ACL, borde: true, bordeColor: '#FFFFFF', bordeEstilo: 'medium' };
  for (const [a, b, lab, val, fmt, color] of xs) {
    h.celda(6, a, lab, { ...bt, sz: 8, b: true, color: '#6D28D9', h: 'center', v: 'bottom' }).unir(6, a, 6, b, bt);
    h.celda(7, a, val, { ...bt, sz: 15, b: true, color, h: 'center', v: 'top', fmt }).unir(7, a, 7, b, bt);
  }
  return k.valor;
}

function filaArt(h: HojaX, r: number, f: Fila, i: number, dv: number) {
  const b: EstiloX = { bg: i % 2 ? '#FAF9FF' : '#FFFFFF', borde: 'abajo', bordeColor: LN, sz: 9.5, v: 'center' };
  const qty = (x: number | null, extra: EstiloX = {}): EstiloX => ({ ...b, ...extra, h: 'right', fmt: ent(x) ? FMT_E : FMT_M });
  const alerta = f.estado === 'agotado' || f.estado === 'critico', [ec, eb] = ESTADO_X[f.estado] ?? ESTADO_X.ok;
  const vence: EstiloX = { ...b, h: 'center', fmt: FMT_F, ...(f.fecha_vencimiento && f.dias_vence !== null && f.dias_vence < 0 ? { color: '#B91C1C', b: true }
    : f.fecha_vencimiento && f.dias_vence !== null && f.dias_vence <= dv ? { color: '#B45309', b: true } : {}) };
  const sug = f.estado === 'sin_registro' || !f.sugerido ? null : f.sugerido;
  h.alto(r, f.nombre.length > 44 ? 29 : 17).fila(r, [
    f.codigo, f.nombre, f.categoria, f.area, f.presentacion, f.marca, f.unidad, f.stock_actual, f.stock_minimo, f.stock_maximo, sug, f.costo_unitario,
    { f: `H${r}*L${r}`, v: f.valor }, f.c30 || null, f.cobertura, ESTADOS_INV[f.estado].l, f.ubicacion, f.proveedor, f.lote, { fecha: f.fecha_vencimiento },
    f.estatus ? f.estatus[0]!.toUpperCase() + f.estatus.slice(1) : '',
  ], [
    { ...b, b: true, color: '#334155' }, { ...b, b: true, color: '#0F172A', wrap: true }, { ...b, color: f.cat_color }, b, { ...b, color: '#475569' }, { ...b, color: '#475569' },
    { ...b, h: 'center' }, qty(f.stock_actual, { b: true, ...(alerta ? { color: '#B91C1C' } : {}) }), qty(f.stock_minimo, { color: '#475569' }), qty(f.stock_maximo, { color: '#475569' }),
    qty(sug, sug ? { b: true, color: '#6D28D9' } : {}), { ...b, h: 'right', fmt: FMT_M }, { ...b, h: 'right', fmt: FMT_M, b: true }, qty(f.c30), { ...b, h: 'right', fmt: FMT_E },
    { bg: eb, color: ec, b: true, sz: 9, h: 'center', v: 'center', borde: true, bordeColor: '#FFFFFF' }, b, b, { ...b, color: '#475569' }, vence,
    { ...b, h: 'center', color: f.estatus === 'activo' ? '#047857' : '#94A3B8' },
  ]);
}

export async function excelInv(f: FiltrosInv): Promise<void> {
  const r = await api<Resp>(`${B}excel?${qf(f)}`, { cache: 'no-store' }), d = new Date(), dv = r.ajustes.dias_vencer;
  const h = new HojaX('Existencias'), fil = filtrosTxt(f, r);
  h.anchos = COLS.map(([, w]) => w);
  h.logo = await logoPng(r.centro.logo, 84, 64);
  membrete(h, r, d, fil);
  const valor = tarjetas(h, r.filas, dv);
  h.alto(FH, 32);
  COLS.forEach(([t], i) => h.celda(FH, i + 1, t, CAB));
  r.filas.forEach((x, i) => filaArt(h, FH + 1 + i, x, i, dv));
  let ult = FH + r.filas.length;
  if (!r.filas.length) { ult = FH + 1; h.celda(ult, 1, 'No hay artículos con estos filtros.', { i: true, color: GR, h: 'center' }).unir(ult, 1, ult, N); }
  const t = ult + 1;
  h.alto(t, 22).celda(t, 1, `TOTAL  ·  ${r.filas.length} artículo${r.filas.length === 1 ? '' : 's'}`, TOT).unir(t, 1, t, 11, TOT);
  h.celda(t, 12, 'Valor', { ...TOT, h: 'right' }).celda(t, 13, r.filas.length ? { f: `SUBTOTAL(9,M${FH + 1}:M${ult})`, v: Math.round(valor * 100) / 100 } : 0, { ...TOT, h: 'right', fmt: FMT_M });
  for (let c = 14; c <= N; c++) h.celda(t, c, null, TOT);
  const fr = String(Math.round(r.ajustes.factor * 100) / 100);
  h.alto(t + 2, 28).celda(t + 2, 1, `Estado: «Bajo mínimo» si el stock llega al mínimo; «Por reponer» hasta ${fr}× el mínimo; «Sin registrar» = nunca tuvo existencias. `
    + 'Sugerido pedir = hasta el máximo (o 2× el mínimo). Cobertura = días que alcanza al consumo de los últimos 30 días. Valor = stock × costo promedio.',
  { sz: 8, i: true, color: GR, wrap: true, v: 'top' }).unir(t + 2, 1, t + 2, N);
  if (r.filas.length) h.autofiltro(`A${FH}:U${ult}`);
  h.inmovilizar(FH, 2).titulosImpresion(FH, FH).pie(`${r.centro.nombre} — Existencias de inventario — ${fechaHoy(d)} ${horaHoy(d)}`);
  const blob = await libroX([h, hojaCategorias(r.filas, r.centro, fil, d)], r.centro.nombre);
  const p = (n: number) => String(n).padStart(2, '0');
  guardar(blob, `inventario_existencias_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.xlsx`);
}
