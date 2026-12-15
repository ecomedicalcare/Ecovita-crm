import { titulo, type DetallePeriodo } from '@ecovita/shared';
import { imprimirDoc } from '../../agenda/imprimir';
import { reporteCorrida } from '../api';

/**
 * Reporte de la regalía o de la bonificación por empleado (nom-7, §1 de la propuesta): carta, para imprimir o guardar
 * en PDF. La API deja cada impresión en la bitácora porque lleva salarios.
 */
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const CSS = `@page { size: letter; margin: 14mm; } * { box-sizing: border-box; } body { margin: 0; color: #111; font: 11px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
h1 { font-size: 15px; margin: 0 0 2mm; } p { margin: 0 0 3mm; color: #444; } table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 9.5px; text-transform: uppercase; letter-spacing: .04em; color: #555; border-bottom: 1px solid #111; padding: 1.5mm 1mm; }
td { padding: 1.5mm 1mm; border-bottom: 1px dotted #999; } .n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
tfoot td { font-weight: 700; border-bottom: 0; border-top: 1.5px solid #111; }`;

function html(d: DetallePeriodo): string {
  const p = d.periodo, x = d.especial;
  const fila = (cs: (string | number)[]) => `<tr>${cs.map((c, i) => `<td${i ? ' class="n"' : ''}>${typeof c === 'number' ? rd(c) : e(c)}</td>`).join('')}</tr>`;
  let cab: string[], filas: string[];
  if (x?.regalia) {
    cab = ['Empleado', 'Base del año', '÷ 12', 'Tope', 'A pagar'];
    filas = x.regalia.map((f) => fila([f.nombre, f.base, f.doceavo, f.tope ?? 'Sin tope', f.monto]));
  } else if (x?.bonificacion) {
    cab = ['Empleado', 'Salario', 'Días', 'Su parte', 'Tope', 'Bonificación', 'ISR', 'INFOTEP', 'Neto'];
    filas = x.bonificacion.filas.map((f) => fila([f.nombre, f.salario, String(f.dias), f.parte, f.tope, f.monto, f.isr, f.infotep, Math.round((f.monto - f.isr - f.infotep) * 100) / 100]));
  } else {
    cab = ['Empleado', 'Bruto', 'TSS', 'ISR', 'Otros', 'Neto'];
    filas = d.recibos.map((r) => fila([r.nombre, r.bruto, r.tss, r.isr, r.otros, r.neto]));
  }
  const b = x?.bonificacion;
  const extra = b ? `<p>Utilidad neta ${rd(b.utilidad)} (${b.fuente === 'manual' ? `a mano: ${e(b.nota)}` : 'de Contabilidad'}) · ${b.pct} % = ${rd(b.fondo)} · repartido ${rd(b.repartido)} · sin repartir ${rd(b.sobrante)}.</p>` : '';
  const pie = `<tr><td>Total (${p.empleados} empleados)</td><td class="n" colspan="${cab.length - 1}">Bruto ${rd(p.bruto)} · Neto ${rd(p.neto)}</td></tr>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo(p.nombre))}</title><style>${CSS}</style></head><body>
<h1>${e(titulo(p.nombre))}</h1><p>Estado: ${e(p.estado)}${p.aprobadoPor ? ` · aprobó ${e(p.aprobadoPor)} (${e(p.aprobadoEn)})` : ''}</p>${extra}
<table><thead><tr>${cab.map((c, i) => `<th${i ? ' class="n"' : ''}>${e(c)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody><tfoot>${pie}</tfoot></table>
</body></html>`;
}

export async function imprimirReporte(id: number) {
  imprimirDoc(html(await reporteCorrida(id)));
}
