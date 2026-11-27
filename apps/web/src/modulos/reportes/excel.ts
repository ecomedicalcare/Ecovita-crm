import type { DatosRep, ExcelRep } from '@ecovita/shared';
import { HojaX, logoPng, type EstiloX, type ValorX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { guardar } from '../docmed/pdf/bytes';
import { origenTxt } from './PanelCitas';

/**
 * Excel de Reportes (reportes-export.php): una hoja por pestaña que el usuario puede ver (Resumen, Citas, Pacientes, Médicos,
 * Finanzas), cada una con membrete (logo, centro, período y comparación, generado), tablas con encabezado de color, totales
 * y pie «Página x de y». Los números son los mismos de la pantalla (la API los sirve una sola vez).
 */
const AZUL = '#0E7490';
const S: Record<string, EstiloX> = {
  tit: { b: true, sz: 15, color: '#0F172A' }, sub: { sz: 10, color: '#64748B' }, sec: { b: true, sz: 11, color: AZUL },
  th: { b: true, color: '#FFFFFF', bg: AZUL, borde: true, bordeColor: AZUL, h: 'center', wrap: true }, td: { borde: true },
  num: { borde: true, fmt: '#,##0', h: 'right' }, rd: { borde: true, fmt: '"RD$" #,##0.00', h: 'right' }, pct: { borde: true, fmt: '0.0"%"', h: 'right' },
  fec: { borde: true, fmt: 'dd/mm/yyyy', h: 'center' }, totl: { b: true, borde: true, bg: '#F1F5F9' }, tot: { b: true, borde: true, bg: '#F1F5F9', fmt: '#,##0', h: 'right' },
  totrd: { b: true, borde: true, bg: '#F1F5F9', fmt: '"RD$" #,##0.00', h: 'right' },
};
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const POR = { dia: 'día', semana: 'semana', mes: 'mes' } as const;
const NOMBRES: [keyof DatosRep['kpis'], string][] = [['citas', 'Citas agendadas'], ['completadas', 'Citas atendidas'], ['asistencia', 'Asistencia'], ['cancelacion', 'Cancelación'],
  ['atendidos', 'Pacientes atendidos'], ['nuevos', 'Pacientes nuevos'], ['ingresos', 'Ingresos cobrados'], ['ticket', 'Ticket promedio'], ['gastos', 'Gastos'], ['utilidad', 'Utilidad']];

export async function excelReportes(r: ExcelRep) {
  const D = r.datos, R = D.rango, logo = await logoPng(r.centro.logo, 84, 64).catch(() => null), hojas: HojaX[] = [];
  const nueva = (nombre: string, titulo: string, anchos: number[]) => {
    const h = new HojaX(nombre); h.logo = logo; h.anchos = anchos; let f = logo ? 2 : 1;
    if (logo) h.alto(1, 50);
    h.celda(f++, 1, `${r.centro.nombre} · ${titulo}`, S.tit);
    h.celda(f++, 1, `Período: ${R.etiqueta} (${dmy(R.desde)} – ${dmy(R.hasta)}) · Comparado con ${dmy(R.prev_desde)} – ${dmy(R.prev_hasta)} · Generado ${new Date().toLocaleString('es-DO')}${r.usuario ? ` por ${r.usuario}` : ''}`, S.sub);
    h.pie(`${r.centro.nombre} · Reportes`); hojas.push(h); return { h, f: f + 1 };
  };
  const tabla = (h: HojaX, f: number, titulo: string, cab: string[], filas: ValorX[][], fmts: string[], total?: [ValorX[], string[]]) => {
    h.celda(f++, 1, titulo, S.sec); h.fila(f++, cab, cab.map(() => S.th));
    if (!filas.length) { h.celda(f++, 1, 'Sin datos en este período', S.sub); return f + 1; }
    for (const fl of filas) h.fila(f++, fl, fmts.map((k) => S[k]));
    if (total) h.fila(f++, total[0], total[1].map((k) => S[k]));
    return f + 1;
  };
  // Hoja 1 · Resumen
  let { h, f } = nueva('Resumen', 'Reporte general', [34, 18, 18, 14]);
  const fk = (k: { fmt: string }) => (k.fmt === 'money' ? 'rd' : k.fmt === 'pct' ? 'pct' : 'num');
  const ind = NOMBRES.filter(([k]) => D.kpis[k]).map(([k, n]) => { const x = D.kpis[k]!; return { fila: [n, x.v, x.prev, x.delta === null ? 'n/d' : `${x.delta > 0 ? '+' : ''}${x.delta}%`] as ValorX[], f: fk(x) }; });
  h.celda(f++, 1, 'Indicadores', S.sec); h.fila(f++, ['Indicador', 'Este período', 'Período anterior', 'Variación'], Array(4).fill(S.th));
  for (const x of ind) h.fila(f++, x.fila, [S.td, S[x.f], S[x.f], S.td]);
  f++;
  if (D.insights.length) { h.celda(f++, 1, 'Hallazgos', S.sec); for (const i of D.insights) h.celda(f++, 1, `• ${i.txt}`, S.td); }
  // Hoja 2 · Citas
  if (D.citas) {
    const C = D.citas, E = C.estados; ({ h, f } = nueva('Citas', 'Citas', [34, 14, 14, 14, 14, 12]));
    const est: [keyof typeof E, string][] = [['pendiente', 'Pendientes'], ['confirmada', 'Confirmadas'], ['completada', 'Completadas'], ['cancelada', 'Canceladas'], ['no_show', 'No asistieron'], ['otros', 'Otros']];
    f = tabla(h, f, 'Por estado', ['Estado', 'Citas', '% del total'], est.map(([k, l]) => [l, E[k], E.total ? Math.round((E[k] / E.total) * 1000) / 10 : 0]), ['td', 'num', 'pct'],
      [['Total', E.total, 100], ['totl', 'tot', 'pct']]);
    f = tabla(h, f, 'Estudios más pedidos', ['Estudio', 'Citas', 'Completadas', 'Canceladas'], C.estudios.map((x) => [x.k, x.n, x.completadas, x.canceladas]), ['td', 'num', 'num', 'num']);
    f = tabla(h, f, 'Citas por día de la semana', ['Día', 'Citas'], ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((d, i) => [d, C.dia_semana[i] ?? 0]), ['td', 'num']);
    if (C.origen.length) f = tabla(h, f, 'Origen de la cita', ['Origen', 'Citas'], C.origen.map((o) => [origenTxt(o.k), o.n]), ['td', 'num']);
    if (C.anticipacion) f = tabla(h, f, `Anticipación con que se agenda (promedio ${C.anticipacion.promedio} días)`, ['Anticipación', 'Citas'], Object.entries(C.anticipacion.buckets), ['td', 'num']);
    f = tabla(h, f, `Evolución por ${POR[R.agrupar]}`, ['Fecha', 'Pendientes', 'Confirmadas', 'Completadas', 'Canceladas', 'Total'],
      D.keys.map((k, i) => [{ fecha: k }, C.serie.pendiente[i], C.serie.confirmada[i], C.serie.completada[i], C.serie.cancelada[i], C.serie.total[i]]), ['fec', 'num', 'num', 'num', 'num', 'num']);
  }
  // Hoja 3 · Pacientes
  if (D.pacientes) {
    const P = D.pacientes; ({ h, f } = nueva('Pacientes', 'Pacientes', [34, 14]));
    h.fila(f++, ['Pacientes activos en el sistema', P.activos], [S.totl, S.tot]); f++;
    if (P.recurrencia) f = tabla(h, f, 'Atendidos en el período', ['Tipo', 'Pacientes'], [['Primera vez', P.recurrencia.nuevos], ['Ya habían venido', P.recurrencia.recurrentes]], ['td', 'num']);
    f = tabla(h, f, 'Por edad', ['Edad', 'Pacientes'], Object.entries(P.edad), ['td', 'num']);
    f = tabla(h, f, 'Por sexo', ['Sexo', 'Pacientes'], Object.entries(P.sexo), ['td', 'num']);
  }
  // Hoja 4 · Médicos
  if (D.medicos?.lista.length) {
    const F = D.permisos.finanzas; ({ h, f } = nueva('Médicos', 'Rendimiento por médico', [34, 11, 11, 11, 11, 12, 16]));
    f = tabla(h, f, 'Médicos del período', ['Médico', 'Citas', 'Atendidas', 'Canceladas', 'Pacientes', 'Asistencia', ...(F ? ['Cobrado'] : [])],
      D.medicos.lista.map((m) => [m.nombre, m.citas, m.completadas, m.canceladas, m.pacientes, m.asistencia, ...(F ? [m.ingresos ?? 0] : [])]),
      ['td', 'num', 'num', 'num', 'num', 'pct', ...(F ? ['rd'] : [])]);
    if (D.medicos.sin_medico) h.celda(f, 1, `Citas sin médico asignado: ${D.medicos.sin_medico}`, S.sub);
  }
  // Hoja 5 · Finanzas
  if (D.finanzas) {
    const F = D.finanzas; ({ h, f } = nueva('Finanzas', 'Finanzas', [34, 16, 16, 16]));
    h.celda(f++, 1, 'Ingresos = lo cobrado en la Agenda, Ventas y el POS (igual que el recibo de cierre). Gastos = Contabilidad › Gastos vigentes.', S.sub); f++;
    const m = (xs: { k: string; n: number; t: number }[]) => xs.map((x) => [x.k, x.n, x.t]);
    f = tabla(h, f, 'Cobrado por método de pago', ['Método', 'Cobros', 'Total'], m(F.metodos), ['td', 'num', 'rd']);
    f = tabla(h, f, 'Ingresos por servicio (producción por estudio)', ['Servicio', 'Cobros', 'Total'], m(F.servicios), ['td', 'num', 'rd']);
    f = tabla(h, f, 'Gastos por concepto', ['Concepto', 'Registros', 'Total'], m(F.por_concepto), ['td', 'num', 'rd']);
    h.celda(f++, 1, `Flujo por ${POR[R.agrupar]}`, S.sec); h.fila(f++, ['Fecha', 'Ingresos', 'Gastos', 'Neto'], Array(4).fill(S.th));
    const ini = f;
    D.keys.forEach((k, i) => h.fila(f++, [{ fecha: k }, F.serie.ingresos[i], F.serie.gastos[i], F.serie.neto[i]], [S.fec, S.rd, S.rd, S.rd]));
    const fin = f - 1, sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    if (fin >= ini) h.fila(f++, ['Total', { f: `SUM(B${ini}:B${fin})`, v: sum(F.serie.ingresos) }, { f: `SUM(C${ini}:C${fin})`, v: sum(F.serie.gastos) }, { f: `SUM(D${ini}:D${fin})`, v: sum(F.serie.neto) }],
      [S.totl, S.totrd, S.totrd, S.totrd]);
  }
  guardar(await libroX(hojas, r.centro.nombre), `Reportes_${R.desde}_a_${R.hasta}.xlsx`);
}
