import { NOMBRE_AGRUPAR, type ReporteNomina } from '@ecovita/shared';
import { imprimirDoc } from '../../agenda/imprimir';
import { imprimirReporteNomDatos, type FiltroRepNom } from '../api';
import { dia } from '../textos';
import { nombreMes } from './TablaCosto';

/** nom-9 (D7): el reporte en carta, para imprimir o guardar en PDF. La API lo deja en la bitácora antes de entregarlo. */
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const CSS = `@page { size: letter; margin: 14mm; } * { box-sizing: border-box; } body { margin: 0; color: #111; font: 10.5px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
h1 { font-size: 15px; margin: 0 0 2mm; } p { margin: 0 0 3mm; color: #444; } table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: .04em; color: #555; border-bottom: 1px solid #111; padding: 1.5mm 1mm; }
td { padding: 1.5mm 1mm; border-bottom: 1px dotted #999; } .n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
tr.t td { font-weight: 700; border-bottom: 0; border-top: 1.5px solid #111; }`;
const fila = (cs: (string | number)[], total = false) => `<tr${total ? ' class="t"' : ''}>${cs.map((c, i) => `<td${i ? ' class="n"' : ''}>${typeof c === 'number' ? rd(c) : e(c)}</td>`).join('')}</tr>`;

function cuerpo(r: ReporteNomina): [string, string, string[], string[]] {
  if (r.tipo === 'costo') {
    const c = r.costo, rango = r.desde === r.hasta ? nombreMes(r.hasta) : `${nombreMes(r.desde)} a ${nombreMes(r.hasta)}`;
    return [`Costo de la nómina por ${NOMBRE_AGRUPAR[c.por].toLowerCase()}`, `${rango} · ${c.recibos} ${c.recibos === 1 ? 'recibo' : 'recibos'} de nóminas aprobadas.`,
      [NOMBRE_AGRUPAR[c.por], 'Personas', 'Salario', 'Otros pagos', 'Aportes clínica', 'Costo total'],
      [...c.filas.map((f) => fila([f.nombre, String(f.personas), f.salario, f.otros + f.especiales + f.prestaciones, f.aportes, f.costo])),
        fila(['Total', String(c.total.personas), c.total.salario, c.total.otros + c.total.especiales + c.total.prestaciones, c.total.aportes, c.total.costo], true)]];
  }
  if (r.tipo === 'provisiones') {
    const p = r.provisiones, t = p.total;
    return ['Provisiones de la nómina', `Al ${dia(p.corte)}. Solo es un reporte: el gasto se registra al aprobar cada nómina. Preaviso y cesantía, de referencia.`,
      ['Empleado', 'Regalía', 'Vacaciones', 'Preaviso (ref.)', 'Cesantía (ref.)'],
      [...p.filas.map((f) => fila([f.nombre, f.regalia, f.vacaciones, f.preaviso, f.cesantia])), fila(['Total', t.regalia, t.vacaciones, t.preaviso, t.cesantia], true)]];
  }
  if (r.tipo === 'vacaciones')
    return ['Vacaciones por empleado', `Al cierre de ${nombreMes(r.hasta)}.`, ['Empleado', 'Ganados', 'Tomados', 'Por tomar', 'Vencidos'],
      r.vacaciones.map((f) => fila([f.nombre, String(f.derecho), String(f.tomados), String(f.disponible), String(f.vencidos)]))];
  return ['Vencimientos de la formación', 'Vencidos y por vencer en los próximos 60 días.', ['Empleado', 'Qué vence', 'Vence'],
    r.vencimientos.map((f) => fila([f.nombre, `${f.descripcion}${f.numero ? ` (${f.numero})` : ''}`, dia(f.vence)]))];
}

export async function imprimirReporteNom(f: FiltroRepNom) {
  const [titulo, nota, cab, filas] = cuerpo(await imprimirReporteNomDatos(f));
  imprimirDoc(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>${CSS}</style></head><body>
<h1>${e(titulo)}</h1><p>${e(nota)}</p>
<table><thead><tr>${cab.map((c, i) => `<th${i ? ' class="n"' : ''}>${e(c)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table>
</body></html>`);
}
