import { redondear2 as r2, type ProduccionRep, type VistaProd } from '@ecovita/shared';
import type { Peticion } from '../acceso/registro';
import { exigir, puede, type Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { extranjeroYDevoluciones, turnos } from './caja';
import { honorariosPeriodo } from './honorarios';
import { margenPorEstudio, porMedico, porMetodo } from './produccion';
import { rangoRep } from './rango';

/**
 * rep-4 · Reportes › Producción y caja: una vista a la vez (por médico, margen por estudio, cierres de caja, cobros por
 * método). Producción y margen piden «Ver facturas» (decisión 5 de ag-2). Los cierres los ve completos quien supervisa
 * caja; el resto, solo los suyos. Cobros por método, con «Ver facturas» o supervisando caja.
 */
const NOTA: Record<VistaProd, string> = {
  medicos: 'Lo cobrado en el período (Ventas, POS y Agenda, sin contar dos veces), repartido por médico y estudio. Es el mismo total del recibo de cierre de la Agenda.',
  margen: 'Cobrado menos el costo de los insumos según la receta de cada estudio en Inventario (costo promedio de hoy) y menos los honorarios médicos: los de las liquidaciones y, lo que no está liquidado, estimado con la regla vigente.',
  turnos: 'Turnos abiertos en el período. «Fuera de tolerancia» = la diferencia pasa lo permitido en Configuraciones › Caja.',
  metodos: 'Los mismos cobros y anulaciones del recibo de cierre, agrupados por método. Lo cobrado en otra moneda cuenta en pesos con la tasa de su factura.',
};
const k = (key: string, t: string, v: number, fmt: 'money' | 'num' | 'pct', icono: string, extra: { nota?: string; tono?: 'ok' | 'mal' } = {}) => ({ k: key, t, v: r2(v), fmt, icono, ...extra });

export async function produccionRep(q: Quien, g: URLSearchParams): Promise<ProduccionRep> {
  const P = { produccion: puede(q, 'puede_ver_facturas'), caja: puede(q, 'puede_ver_facturas') || puede(q, 'puede_supervisar_caja'), todos_los_cajeros: puede(q, 'puede_supervisar_caja') };
  const v = (['medicos', 'margen', 'turnos', 'metodos'].includes(g.get('vista') ?? '') ? g.get('vista') : P.produccion ? 'medicos' : 'turnos') as VistaProd;
  if (v === 'medicos' || v === 'margen') exigir(P.produccion, 'Necesitas «Ver facturas» para ver la producción.');
  else if (v === 'metodos') exigir(P.caja, 'Necesitas «Ver facturas» o «Supervisar caja».');
  const R = rangoRep(g.get('rango'), g.get('desde'), g.get('hasta')), d = R.desde, h = R.hasta_calc;
  const base: ProduccionRep = { vista: v, desde: R.desde, hasta: R.hasta, etiqueta: R.etiqueta, kpis: [], medicos: [], margen: [], turnos: [], metodos: [], extranjero: [],
    devoluciones: { n: 0, total: 0 }, permisos: P, nota: NOTA[v] };
  // hon-4c (P10): honorarios del período solo para quien ve los honorarios médicos (H11)
  const verHon = puede(q, 'puede_ver_honorarios');
  const hon = (v === 'medicos' || v === 'margen') && verHon ? await honorariosPeriodo(d, h) : null;
  const sinHon = verHon ? ' Los honorarios son los de lo cobrado aquí; los de lo que paga la ARS están en Nómina › Honorarios.' : ' Los honorarios médicos los ve quien tiene «Ver honorarios médicos».';
  if (v === 'medicos') {
    const medicos = await porMedico(d, h, hon), total = medicos.reduce((a, m) => a + m.total, 0), n = medicos.reduce((a, m) => a + m.n, 0);
    return { ...base, medicos, nota: base.nota + sinHon, kpis: [k('total', 'Total cobrado', total, 'money', 'hand-coins'), k('medicos', 'Médicos con producción', medicos.filter((m) => m.id !== null).length, 'num', 'stethoscope'),
      k('cobros', 'Cobros', n, 'num', 'receipt'), k('ticket', 'Ticket promedio', n ? total / n : 0, 'money', 'calculator')] };
  }
  if (v === 'margen') {
    const margen = await margenPorEstudio(d, h, hon), c = margen.reduce((a, x) => a + x.cobrado, 0), ins = margen.reduce((a, x) => a + x.insumos, 0);
    const hs = margen.reduce((a, x) => a + (x.honorarios ?? 0), 0), m = c - ins - hs;
    const sin = margen.filter((x) => !x.con_receta).length;
    return { ...base, margen, nota: base.nota + sinHon, kpis: [k('cobrado', 'Cobrado', c, 'money', 'hand-coins'),
      k('insumos', 'Insumos (receta)', ins, 'money', 'package'),
      ...(hon ? [k('honorarios', 'Honorarios médicos', hs, 'money', 'stethoscope', margen.some((x) => x.honorarios_estimado) ? { nota: 'Parte estimada: aún sin liquidar' } : {})] : []),
      k('margen', hon ? 'Margen para la clínica' : 'Margen antes de honorarios', m, 'money', 'piggy-bank'), k('pct', 'Margen', c > 0 ? (m / c) * 100 : 0, 'pct', 'percent',
        sin ? { nota: `${sin} estudio(s) sin receta de insumos` } : {})] };
  }
  if (v === 'turnos') {
    const t = await turnos(d, h, P.todos_los_cajeros ? null : q.uid), cerr = t.filter((x) => x.diferencia !== null);
    const falt = cerr.filter((x) => (x.diferencia ?? 0) < 0).reduce((a, x) => a + (x.diferencia ?? 0), 0), sob = cerr.filter((x) => (x.diferencia ?? 0) > 0).reduce((a, x) => a + (x.diferencia ?? 0), 0);
    const fuera = t.filter((x) => x.fuera).length;
    return { ...base, turnos: t, kpis: [k('turnos', 'Turnos', t.length, 'num', 'banknote', { nota: `${t.filter((x) => x.estado === 'abierta').length} abiertos · ${t.filter((x) => x.estado === 'por_aprobar' || x.estado === 'revision').length} por aprobar` }),
      k('faltante', 'Faltantes', falt, 'money', 'trending-down', falt < 0 ? { tono: 'mal' } : {}), k('sobrante', 'Sobrantes', sob, 'money', 'trending-up'),
      k('fuera', 'Fuera de tolerancia', fuera, 'num', 'triangle-alert', fuera ? { tono: 'mal' } : { tono: 'ok' })] };
  }
  const metodos = await porMetodo(d, h), extra = await extranjeroYDevoluciones(d, h), total = metodos.reduce((a, m) => a + m.total, 0);
  return { ...base, metodos, ...extra, kpis: [k('total', 'Total cobrado', total, 'money', 'hand-coins'), k('metodos', 'Métodos usados', metodos.filter((m) => m.total !== 0).length, 'num', 'credit-card'),
    k('extranjero', 'En otra moneda (en pesos)', extra.extranjero.reduce((a, x) => a + x.pesos, 0), 'money', 'globe'),
    k('devoluciones', 'Devoluciones', extra.devoluciones.total, 'money', 'undo-2', { nota: `${extra.devoluciones.n} nota(s) de crédito` })] };
}

/** CSV de Producción y caja: se arma en la pantalla; aquí queda en la bitácora. */
export async function csvProduccion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  await registrarLog(q.uid, 'exportar_csv', 'reportes', `Exportó a CSV «${String(i.vista ?? '').slice(0, 30)}» · ${String(i.etiqueta ?? '').slice(0, 80)}`, p);
  return { ok: true as const };
}
