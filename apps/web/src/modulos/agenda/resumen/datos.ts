import type { ResumenAgenda } from '@ecovita/shared';
import { cambioCifra, horaCorta, nf, type Cifra } from '@/kit';
import { dinero } from '../util';

/**
 * Cuentas del panel «Resumen» (auditoría de la Agenda, 29-dic-2026): las cifras de arriba con su cambio frente al
 * período anterior de igual largo y las etiquetas de cada barra de la serie. Sin `montos` (sin «Ver facturas») no se
 * arma ninguna cifra de dinero.
 */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Cambio porcentual redondeado; null si no hay base para comparar. */
export const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);

/** Etiqueta de la barra i de la serie (una hora, un día o un mes desde `desde`). */
export function etiquetaPunto(r: ResumenAgenda, i: number) {
  if (r.paso === 'hora') return horaCorta(i);
  const f = new Date(`${r.desde}T12:00:00Z`);
  if (r.paso === 'dia') { f.setUTCDate(f.getUTCDate() + i); return `${f.getUTCDate()} ${MES[f.getUTCMonth()]}`; }
  f.setUTCDate(1); f.setUTCMonth(f.getUTCMonth() + i);
  return `${MES[f.getUTCMonth()]} ${String(f.getUTCFullYear()).slice(2)}`;
}

/** Inasistencia: canceladas + no vinieron sobre las citas ya cerradas (null si ninguna se cerró). */
export function inasistencia(r: ResumenAgenda) {
  const pe = r.por_estado, cerradas = pe.completada + pe.cancelada + pe.no_show;
  return cerradas ? Math.round(((pe.cancelada + pe.no_show) / cerradas) * 1000) / 10 : null;
}

export function cifras(r: ResumenAgenda, comparado: string): Cifra[] {
  const pe = r.por_estado, inas = inasistencia(r), serie = r.serie.map((s) => s.n);
  const vs = { sufijo: ` vs ${comparado}` };
  const citas: Cifra = {
    icono: 'calendar-check', etiqueta: 'Citas', valor: nf(r.citas), cambio: cambioCifra(pct(r.citas, r.previo.citas), vs),
    nota: `${nf(pe.completada)} completadas · ${nf(pe.pendiente + pe.confirmada)} por atender`, grafico: { tipo: 'barras', v: serie },
  };
  const inasC: Cifra = {
    icono: 'user-x', etiqueta: 'Inasistencia', valor: inas == null ? '—' : `${inas.toLocaleString('es-DO')} %`, alerta: (inas ?? 0) >= 15,
    nota: `${nf(pe.cancelada)} ${pe.cancelada === 1 ? 'cancelada' : 'canceladas'} · ${nf(pe.no_show)} no ${pe.no_show === 1 ? 'vino' : 'vinieron'}`,
    cambio: cambioCifra(r.previo.citas ? (pe.cancelada + pe.no_show) - r.previo.perdidas : null, { unidad: '', sufijo: ` vs ${comparado}`, inv: true }),
  };
  if (!r.montos) return [citas, inasC];
  return [
    { icono: 'coins', etiqueta: 'Agendado', valor: dinero(r.facturado), cambio: cambioCifra(pct(r.facturado, r.previo.facturado), vs),
      nota: `${nf(r.citas_con_costo)} citas confirmadas o completadas`, grafico: { tipo: 'linea', v: r.serie.map((s) => s.ingreso) } },
    { icono: 'wallet', etiqueta: 'Cobrado', valor: dinero(r.cobrado), cambio: cambioCifra(pct(r.cobrado, r.previo.cobrado), vs),
      nota: `${nf(r.cobradas)} cobros`, grafico: { tipo: 'medidor', valor: r.cobrado, total: Math.max(r.facturado, r.cobrado) } },
    { icono: 'hourglass', etiqueta: 'Por cobrar', valor: dinero(r.pendiente_cobro), alerta: r.pendiente_cobro > 0,
      nota: r.por_cobrar ? `${nf(r.por_cobrar)} citas sin cobrar` : 'Todo cobrado' },
    citas, inasC,
    { icono: 'receipt', etiqueta: 'Ticket promedio', valor: dinero(r.promedio), nota: r.cobertura > 0 ? `ARS cubre ${dinero(r.cobertura)}` : 'Por cita con costo' },
  ];
}

/** Datos de operación: pacientes, canal, espera y anticipación (filas de «Pacientes y operación»). */
export function operacion(r: ResumenAgenda) {
  const recurrentes = Math.max(0, r.pacientes - r.nuevos);
  return [
    { clave: 'nuevos', etiqueta: 'Pacientes nuevos', n: r.nuevos, texto: nf(r.nuevos) },
    { clave: 'recurrentes', etiqueta: 'Pacientes que vuelven', n: recurrentes, texto: nf(recurrentes) },
    { clave: 'web', etiqueta: 'Agendadas por la web', n: r.por_origen.web, texto: nf(r.por_origen.web) },
    { clave: 'admin', etiqueta: 'Agendadas por el personal', n: r.por_origen.admin, texto: nf(r.por_origen.admin) },
    { clave: 'urg', etiqueta: 'Urgentes', n: r.urgentes, texto: nf(r.urgentes) },
  ];
}

export const textoEspera = (m: number | null) => (m == null ? '—' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
export const textoAnticipacion = (d: number | null) => (d == null ? '—' : d < 1 ? 'El mismo día' : `${d.toLocaleString('es-DO')} días`);
