import type { DatosDash } from '@ecovita/shared';
import { api } from '@/lib/api';

/**
 * Exportar CSV (dashboard.js › exportarCsv del PHP): KPIs del período, la serie de citas y los KPIs de cada módulo, con
 * BOM para Excel. Solo lleva lo que el usuario ya ve (y nada con el modo privado puesto). Queda en la bitácora.
 */
const NOMBRE_KPI: Record<string, string> = { citas: 'Citas', completadas: 'Completadas', asistencia: 'Asistencia %', cancelacion: 'Cancelación %',
  atendidos: 'Pacientes atendidos', nuevos: 'Pacientes nuevos', ingresos: 'Ingresos', ticket: 'Ticket promedio', gastos: 'Egresos', utilidad: 'Neto' };

export async function exportarCsv(d: DatosDash, privado: boolean) {
  const f: (string | number | null)[][] = [['Dashboard Ecognia', `${d.rango.desde} a ${d.rango.hasta}`], []];
  const kp = Object.entries(d.kpis);
  if (kp.length) { f.push(['INDICADORES', 'Valor', 'Período anterior', 'Variación %']); for (const [k, x] of kp) f.push([NOMBRE_KPI[k] ?? k, privado && x.fmt === 'money' ? '••••' : x.v, privado && x.fmt === 'money' ? '••••' : x.prev, x.delta]); f.push([]); }
  // Como dashboard.js › exportarCSV: bloque FINANZAS y AGENDA con nombres legibles (más la serie)
  const $ = (v: number | null | undefined) => (v == null ? '' : privado ? '••••' : v);
  if (d.finanzas?.ok) {
    const fi = d.finanzas.d;
    f.push(['FINANZAS', 'Valor'], ['Ingresos del período', $(d.kpis.ingresos?.v)], ['Cobrado hoy', $(fi.hoy.v)], ['Ticket promedio', $(d.kpis.ticket?.v)],
      ['Egresos', $(d.kpis.gastos?.v)], ['Neto', $(d.kpis.utilidad?.v)], ['Disponible en cuentas', $(fi.disponible?.total)], ['Descuentos', $(fi.descuentos)],
      ['Proyectado próximos 30 días', $(fi.proyectado.t)], []);
    f.push(['FLUJO POR PERÍODO', 'Ingresos', 'Egresos', 'Citas']);
    d.keys.forEach((k, i) => f.push([k, $(fi.serie.ingresos[i] ?? 0), $(fi.serie.gastos[i] ?? 0), d.agenda?.ok ? d.agenda.d.citas.serie.total[i] ?? 0 : '']));
    f.push([]);
  }
  if (d.agenda?.ok) {
    const a = d.agenda.d, e = a.citas.estados;
    f.push(['AGENDA', 'Valor'], ['Citas del período', e.total], ['Citas hoy', a.hoy.total], ['Completadas', e.completada], ['Canceladas', e.cancelada],
      ['No asistió', e.no_show], ['Inasistencia %', a.inasistencia.v], []);
    f.push(['CITAS', 'Total', 'Período anterior', 'Fuera de lo normal']);
    for (const p of d.agenda.d.puntos) f.push([p.k, p.v, p.previo, p.fuera ?? '']);
    f.push([]);
  }
  if (d.modulos?.ok) for (const m of d.modulos.d) { f.push([m.titulo.toUpperCase()]); for (const k of m.kpis) f.push([k.label, privado && k.fmt === 'money' ? '••••' : k.v]); f.push([]); }
  const celda = (c: string | number | null) => { const s = c == null ? '' : String(c); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = '﻿' + f.map((r) => r.map(celda).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `dashboard-${d.rango.desde}_${d.rango.hasta}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  await api('/api/dashboard/exportar', { method: 'POST', body: JSON.stringify({ desde: d.rango.desde, hasta: d.rango.hasta }) }).catch(() => undefined);
}
