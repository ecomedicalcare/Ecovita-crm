import { METODOS_COBRO, tieneAlgunPermiso, type CxP, type MetodoCobro } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { CTE_DINERO } from '../agenda/dinero';
import { hoyRd, type Quien } from '../agenda/comun';
import { itbis } from '../contabilidad/reportes2';
import { res } from '../contabilidad/reportes';
import { avisosNcf } from '../fiscal/avisosNcf';
import { ajustesEcf } from '../fiscal/ecf/estado';
import { rangoRep } from '../reportes/rango';
import { totales } from '../reportes/comercial';
import { dinero } from '../tesoreria/comun';
import { cuentasPorCobrar, cuentasPorPagar } from '../tesoreria/antiguedad';
import { base } from '../tesoreria/pulso';
import { metodoDe } from '../ventas/desdeCita';
import type { Periodo } from './fechas';

/**
 * eco-2 (Carlos, 25-dic-2026) · El dinero que Eco dice al momento. Ninguna cuenta es propia: usa la del reporte o la
 * pantalla donde esa cifra ya sale, para que Eco y Ecognia digan lo mismo. Solo lectura. El permiso del tema lo revisa
 * responder.ts; aquí, además, lo de meses anteriores pide «Ver reportes», como en la pantalla de Reportes.
 */
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const de = (c: number, uno1: string, varios: string) => `${c.toLocaleString('en-US')} ${c === 1 ? uno1 : varios}`;
const n = (v: unknown) => Number(v ?? 0);
/** Con espacio duro, para que «RD$» no quede solo al final de una línea. */
const pesos = (v: number) => `${v < 0 ? '−' : ''}${dinero(Math.abs(v)).replace(' ', '\u00a0')}`;
const corta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const esteMes = (): Periodo => ({ desde: `${hoyRd().slice(0, 8)}01`, hasta: hoyRd(), dicho: 'este mes' });
const SOLO_MES = 'Con tu usuario puedo decirte lo de este mes. Lo de otras fechas está en Reportes, y hace falta el permiso «Ver reportes».';

/** El período pedido (sin él, este mes), o lo que hay que contestar en vez de una cifra. */
function periodo(q: Quien, p: Periodo | null, historico = false): Periodo | string {
  const x = p ?? esteMes(), hoy = hoyRd();
  if (x.desde > hoy) return `${mayuscula(x.dicho)} todavía no ha llegado: no hay cifras que contar.`;
  if (historico && x.desde < `${hoy.slice(0, 8)}01` && !tieneAlgunPermiso(q.claims.permisos, q.claims.rol, ['puede_ver_reportes', 'puede_ver_contabilidad'])) return SOLO_MES;
  return { ...x, hasta: x.hasta < hoy ? x.hasta : hoy };
}
const RANGO: Record<string, string> = { hoy: 'hoy', 'este mes': 'mes', 'el mes pasado': 'mes_ant', 'este trimestre': 'trim', 'este año': 'anio' };

/** «¿Cuánto vendí este mes?»: lo de Reportes › Comercial, con las notas de crédito restadas y contra el período anterior. */
export async function facturado(q: Quien, p: Periodo | null): Promise<string> {
  const x = periodo(q, p, true);
  if (typeof x === 'string') return x;
  const r = rangoRep(RANGO[x.dicho] ?? 'custom', x.desde, x.hasta), [a, b] = await Promise.all([totales(r.desde, r.hasta_calc), totales(r.prev_desde, r.prev_hasta)]);
  const antes = b.total ? `\nEn el período anterior (${r.prev_desde === r.prev_hasta ? corta(r.prev_desde) : `del ${corta(r.prev_desde)} al ${corta(r.prev_hasta)}`}) fueron ${pesos(b.total)}${a.total ? `: ${cambio(a.total, b.total)}` : ''}.` : '';
  if (!a.facturas && !a.notas) return `No hay facturas emitidas ${x.dicho}.${antes}`;
  return `${mayuscula(x.dicho)}: **${pesos(a.total)}** facturados en ${de(a.facturas, 'factura', 'facturas')}.${Math.abs(a.total - a.neto) >= 0.01 ? ` Sin ITBIS son ${pesos(a.neto)}.` : ''}${a.notas ? ` Ya resté ${pesos(a.notas)} en notas de crédito.` : ''}${antes}`;
}
function cambio(a: number, b: number): string {
  const pct = Math.round(((a - b) / Math.abs(b)) * 100);
  return pct === 0 ? 'va igual' : `va ${Math.abs(pct)} % ${pct > 0 ? 'arriba' : 'abajo'}`;
}

/** «¿Cuánto se cobró hoy?»: la misma cuenta del recibo de cierre (agenda/dinero.ts), con las anulaciones restadas. */
export async function cobrado(q: Quien, p: Periodo | null): Promise<string> {
  const x = periodo(q, p, true);
  if (typeof x === 'string') return x;
  const filas = await sel<{ metodo: string | null; tp: string | null; monto: number; cobros: number }>(`WITH ${CTE_DINERO}
    SELECT metodo, tp, sum(m)::float AS monto, count(*) FILTER (WHERE m > 0)::int AS cobros FROM mv GROUP BY metodo, tp`, { d: x.desde, h: x.hasta });
  const por = new Map<MetodoCobro, number>();
  for (const f of filas) { const k = (f.metodo as MetodoCobro | null) ?? (f.tp ? metodoDe(f.tp) : 'otro'); por.set(k, (por.get(k) ?? 0) + n(f.monto)); }
  const total = [...por.values()].reduce((s, v) => s + v, 0), cobros = filas.reduce((s, f) => s + n(f.cobros), 0);
  if (!cobros && !Math.round(total)) return `No hay cobros registrados ${x.dicho}.`;
  const partes = METODOS_COBRO.flatMap(([k, t]) => { const v = por.get(k) ?? 0; return Math.abs(v) >= 0.01 ? [`${t} ${pesos(v)}`] : []; });
  return `${mayuscula(x.dicho)}: **${pesos(total)}** cobrados en ${de(cobros, 'cobro', 'cobros')}.${partes.length > 1 ? `\n${partes.join(' · ')}.` : partes.length ? ` Todo en ${partes[0]!.split(' ')[0]!.toLowerCase()}.` : ''}`;
}

const cumplido = (c: CxP) => c.total - c.tramos.por_vencer;
/** Cuánto de lo pendiente ya pasó su fecha de pago, dicho sin repetir el total. */
const atraso = (c: CxP) => { const v = cumplido(c); return v < 0.01 ? 'Nada ha cumplido su fecha de pago.' : v >= c.total - 0.01 ? 'Todo ya cumplió su fecha de pago.' : `De eso, ${pesos(v)} ya cumplió su fecha de pago.`; };
const mayores = (c: CxP) => c.proveedores.slice(0, 3).map((x) => `${x.proveedor} (${pesos(x.total)})`).join(', ');
/** «¿Quién me debe?»: Tesorería › Por cobrar. Nombra a personas: se ve, pero no se lee en voz alta. */
export async function porCobrar(q: Quien): Promise<string> {
  const c = await cuentasPorCobrar(q, null);
  if (!c.total) return 'Nadie te debe: todas las facturas emitidas están pagadas.';
  const facturas = c.proveedores.reduce((s, x) => s + x.n, 0);
  return `Te deben **${pesos(c.total)}** en ${de(facturas, 'factura', 'facturas')}. ${atraso(c)}${c.tramos.d90 ? ` Con más de 90 días hay ${pesos(c.tramos.d90)}.` : ''}\n${c.proveedores.length > 3 ? 'Los que más deben' : 'Quién debe'}: ${mayores(c)}.`;
}
/** «¿Cuánto debo?»: Tesorería › Por pagar (gastos pendientes y facturas de proveedor). */
export async function porPagar(q: Quien): Promise<string> {
  const c = await cuentasPorPagar(q, null);
  if (!c.total) return 'No debes nada: no hay gastos ni facturas de proveedor pendientes.';
  return `Debes **${pesos(c.total)}** en ${de(c.proveedores.reduce((s, x) => s + x.n, 0), 'documento', 'documentos')}. ${atraso(c)}\n${c.proveedores.length > 3 ? 'A quienes más debes' : 'A quién'}: ${mayores(c)}.`;
}

/** Lo que hay hoy en cajas y bancos (la celda «Disponible hoy» de Tesorería). */
export async function disponible(): Promise<string> {
  const b = await base(), total = b.efectivo + b.bancos;
  if (!b.cajas_n && !b.bancos_n) return 'Todavía no hay cajas ni bancos registrados en Tesorería.';
  const partes = [...(b.bancos_n ? [`${pesos(b.bancos)} en ${de(b.bancos_n, 'banco', 'bancos')}`] : []), ...(b.cajas_n ? [`${pesos(b.efectivo)} en ${de(b.cajas_n, 'caja', 'cajas')}`] : [])];
  return `Hay **${pesos(total)}** disponibles: ${partes.join(' y ')}.${b.efectivo < 0 || b.bancos < 0 ? ' Ojo: hay saldo en negativo.' : ''}`;
}

/** «¿Cuánto he gastado?»: gastos y facturas de proveedor vigentes, la cuenta de «Gastos del mes» en Contabilidad. */
export async function gastado(q: Quien, p: Periodo | null): Promise<string> {
  const x = periodo(q, p);
  if (typeof x === 'string') return x;
  const g = await uno<{ gastos: number; gn: number; compras: number; cn: number }>(`SELECT g.t::float AS gastos, g.n::int AS gn, c.t::float AS compras, c.n::int AS cn
    FROM (SELECT coalesce(sum(total), 0) AS t, count(*) AS n FROM contabilidad.gastos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND coalesce(estado, '') <> 'anulado' AND fecha BETWEEN :d::date AND :h::date) g,
      (SELECT coalesce(sum(total), 0) AS t, count(*) AS n FROM compras.facturas WHERE deleted_at IS NULL AND estado <> 'anulada' AND fecha BETWEEN :d::date AND :h::date) c`, { d: x.desde, h: x.hasta });
  const total = n(g?.gastos) + n(g?.compras);
  if (!n(g?.gn) && !n(g?.cn)) return `No hay gastos registrados ${x.dicho}.`;
  const partes = [...(n(g?.gn) ? [`${pesos(n(g?.gastos))} en ${de(n(g?.gn), 'gasto', 'gastos')}`] : []), ...(n(g?.cn) ? [`${pesos(n(g?.compras))} en ${de(n(g?.cn), 'factura de proveedor', 'facturas de proveedor')}`] : [])];
  return `${mayuscula(x.dicho)}: **${pesos(total)}** en gastos${partes.length > 1 ? `: ${partes.join(' y ')}` : partes[0]!.slice(partes[0]!.indexOf(' en ')).replace(' en ', ', ')}.`;
}

/** «¿Cuánto gané?»: el estado de resultados de Contabilidad (solo asientos confirmados). */
export async function ganancia(q: Quien, p: Periodo | null): Promise<string> {
  const x = periodo(q, p);
  if (typeof x === 'string') return x;
  const r = await res(x.desde, x.hasta);
  if (!r.ingresos && !r.costos && !r.gastos) return `Contabilidad no tiene asientos confirmados ${x.dicho}, así que todavía no puedo decirte la ganancia.`;
  const u = r.utilidad_neta;
  return `${mayuscula(x.dicho)} ${u < 0 ? 'hay una pérdida' : 'la ganancia es'} de **${pesos(Math.abs(u))}**${r.margen !== null && u > 0 ? ` (${r.margen} % de los ingresos)` : ''}.\nIngresos ${pesos(r.ingresos)} · Costos ${pesos(r.costos)} · Gastos ${pesos(r.gastos)}.\nCuenta solo los asientos confirmados.`;
}

/** «¿Cuánto ITBIS me toca pagar?»: Contabilidad › Reportes › ITBIS. */
export async function itbisDe(q: Quien, p: Periodo | null): Promise<string> {
  const x = periodo(q, p);
  if (typeof x === 'string') return x;
  const { total: t } = await itbis(q, new URLSearchParams({ desde: x.desde, hasta: x.hasta }));
  if (!t.facturado && !t.adelantado && !t.retenido) return `No hay ITBIS facturado ni adelantado ${x.dicho}.`;
  const va = t.a_pagar ? `el ITBIS por pagar va en **${pesos(t.a_pagar)}**` : 'no hay ITBIS por pagar: lo adelantado cubre lo facturado';
  return `${mayuscula(x.dicho)}, ${va}.\nFacturado ${pesos(t.facturado)} · Adelantado en compras y gastos ${pesos(t.adelantado)}${t.retenido ? ` · Retenido a proveedores ${pesos(t.retenido)}` : ''}.${t.sin_ncf ? `\n${pesos(t.sin_ncf)} de ITBIS no se puede descontar porque el gasto no tiene un NCF válido.` : ''}\nEs una guía para tu contador, no la declaración.`;
}

const PASA: Record<string, (s: string, d: number, v: string | null) => string> = {
  agotada: (s) => `**${s}** se agotó`, vencida: (s, _d, v) => `**${s}** venció${v ? ` el ${corta(v)}` : ''}`,
  por_agotarse: (s, d) => `a **${s}** le ${d === 1 ? 'queda 1 número' : `quedan ${d} números`}`, por_vencer: (s, _d, v) => `**${s}** vence${v ? ` el ${corta(v)}` : ' pronto'}`,
};
/** «¿Cuántos comprobantes me quedan?»: las secuencias activas y las que hay que atender (los avisos de la campanita). */
export async function comprobantes(): Promise<string> {
  const [filas, avisos] = await Promise.all([sel<{ serie: string; nombre: string; quedan: number }>(`SELECT upper(s.serie) AS serie, coalesce(t.nombre, '') AS nombre,
      sum(greatest(s.hasta - greatest(coalesce(s.actual, 0), s.desde - 1), 0))::float AS quedan FROM finanzas.ncf_secuencias s JOIN finanzas.ncf_tipos t ON t.id = s.ncf_tipo_id
    WHERE s.deleted_at IS NULL AND coalesce(s.activo, false) AND (s.vence_el IS NULL OR s.vence_el >= :hoy::date) GROUP BY 1, 2, t.orden ORDER BY t.orden, 1`, { hoy: hoyRd() }), avisosNcf()]);
  const malos = avisos.filter((a) => a.estado !== 'ecf_sin_respuesta');
  if (!filas.length && !malos.length) return 'No hay secuencias de comprobantes activas. Sin ellas no se puede emitir una factura con NCF.';
  const quedan = filas.map((f) => `**${f.serie}**${f.nombre ? ` ${f.nombre}` : ''}: ${n(f.quedan).toLocaleString('en-US')}`).join('\n');
  return `${malos.length ? `Atiende esto: ${malos.slice(0, 5).map((a) => PASA[a.estado]!(a.serie, a.disponibles, a.vence)).join('; ')}.` : 'Todo en orden con tus comprobantes.'}${quedan ? `\nNúmeros que quedan:\n${quedan}` : ''}`;
}

/** Los e-CF que alguien debe mirar: rechazados sin corregir y los que llevan más de 48 h sin respuesta de la DGII. */
export async function ecfPorRevisar(ambiente: string): Promise<{ rechazados: string[]; atascados: string[] }> {
  const f = await sel<{ encf: string; estado: string }>(`SELECT e.encf, e.estado FROM finanzas.ecf_envios e JOIN ventas.documentos d ON d.id = e.documento_id
    WHERE d.deleted_at IS NULL AND e.ambiente = :ambiente AND (e.estado = 'rechazado' OR (e.estado IN ('pendiente', 'error', 'en_proceso') AND e.creado_en < now() - interval '48 hours')) ORDER BY e.creado_en DESC LIMIT 200`, { ambiente });
  return { rechazados: f.filter((x) => x.estado === 'rechazado').map((x) => x.encf), atascados: f.filter((x) => x.estado !== 'rechazado').map((x) => x.encf) };
}
/** «¿Cómo van los e-CF?»: cuántos aceptó la DGII en el período y cuáles hay que atender, sean de cuando sean. Solo el ambiente en uso, como el panel. */
export async function estadoEcf(q: Quien, p: Periodo | null): Promise<string> {
  const x = periodo(q, p, true);
  if (typeof x === 'string') return x;
  const a = await ajustesEcf(), [filas, r] = await Promise.all([sel<{ estado: string; n: number }>(`SELECT estado, count(*)::int AS n FROM finanzas.ecf_envios
    WHERE ambiente = :amb AND (creado_en AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date GROUP BY estado`, { d: x.desde, h: x.hasta, amb: a.ambiente }), ecfPorRevisar(a.ambiente)]);
  const cu = (...e: string[]) => filas.filter((f) => e.includes(f.estado)).reduce((s, f) => s + n(f.n), 0), total = filas.reduce((s, f) => s + n(f.n), 0);
  const modo = a.modo !== 'electronico' ? 'La facturación electrónica no está activada: las facturas salen con NCF de papel.' : a.ambiente !== 'produccion' ? 'Estás en ambiente de pruebas: estos e-CF no tienen validez fiscal.' : '';
  if (!total && !r.rechazados.length && !r.atascados.length) return [modo, `No hay facturas electrónicas enviadas ${x.dicho}.`].filter(Boolean).join(' ');
  const partes = [[cu('aceptado', 'aceptado_condicional'), 'aceptada', 'aceptadas'], [cu('pendiente', 'en_proceso', 'error'), 'en camino', 'en camino'], [cu('rechazado'), 'rechazada', 'rechazadas'], [cu('anulado'), 'anulada', 'anuladas']] as const;
  const lista = (l: string[]) => `${l.slice(0, 3).join(', ')}${l.length > 3 ? ` y ${l.length - 3} más` : ''}`;
  return [total ? `${mayuscula(x.dicho)}: **${de(total, 'factura electrónica', 'facturas electrónicas')}** (${partes.flatMap(([c, s, v]) => (c ? [`${c} ${c === 1 ? s : v}`] : [])).join(', ')}).` : `No hay facturas electrónicas enviadas ${x.dicho}.`,
    r.rechazados.length ? `Por corregir: ${lista(r.rechazados)}.` : '', r.atascados.length ? `Más de 48 horas sin respuesta de la DGII: ${lista(r.atascados)}.` : '',
    !r.rechazados.length && !r.atascados.length ? 'Nada por atender.' : '', modo].filter(Boolean).join('\n');
}
