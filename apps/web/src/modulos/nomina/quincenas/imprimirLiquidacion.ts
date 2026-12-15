import { NOMBRE_CAUSA, type DatosMarco, type DetalleLiquidacion, type DetallePeriodo } from '@ecovita/shared';
import { leerConsulta } from '@/lib/consulta';
import { imprimirDoc } from '../../agenda/imprimir';
import { reporteCorrida } from '../api';

/**
 * Documentos de la liquidación (nom-8, D7 de docs/propuesta-nom-salidas.md, Carlos 15-dic-2026), media carta para
 * imprimir o guardar en PDF: la comunicación a Trabajo (desahucio o despido) y el recibo de descargo que firma el
 * empleado. La API deja cada impresión en la bitácora porque llevan salarios. La copia firmada se sube a la ficha.
 */
export type DocLiquidacion = 'dgt' | 'descargo';
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const larga = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}`;
const CSS = `@page { size: 5.5in 8.5in; margin: 12mm; } * { box-sizing: border-box; } body { margin: 0; color: #111; font: 10.5px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
h1 { font-size: 13px; margin: 0 0 3mm; text-align: center; letter-spacing: .03em; text-transform: uppercase; } p { margin: 0 0 2.5mm; text-align: justify; }
.cab { text-align: center; margin-bottom: 5mm; } .cab b { font-size: 12px; } table { width: 100%; border-collapse: collapse; margin: 2mm 0 3mm; }
td { padding: 1mm; border-bottom: 1px dotted #999; vertical-align: top; } .n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
tr.t td { font-weight: 700; border-top: 1.5px solid #111; border-bottom: 0; } .firmas { display: flex; gap: 10mm; margin-top: 16mm; }
.firmas div { flex: 1; border-top: 1px solid #111; padding-top: 1mm; text-align: center; font-size: 9.5px; }`;

function cabecera() {
  const c = leerConsulta<DatosMarco>('/api/marco')?.clinica;
  return { nombre: c?.nombreCom || 'La clínica', rnc: c?.rnc ?? '', html: `<div class="cab"><b>${e(c?.nombreCom || 'La clínica')}</b>${c?.rnc ? `<br>RNC ${e(c.rnc)}` : ''}</div>` };
}
const doc = (titulo: string, cuerpo: string) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>${CSS}</style></head><body>${cuerpo}</body></html>`;
const quien = (l: DetalleLiquidacion) => `${e(l.nombre)}, cédula ${e(l.documento)}${l.cargo ? `, que ocupaba el puesto de ${e(l.cargo)}` : ''}`;

function dgt(l: DetalleLiquidacion, hoy: string) {
  const c = cabecera(), despido = l.causa === 'despido';
  return doc(`Comunicación a Trabajo · ${l.nombre}`, `${c.html}<p>Santo Domingo, ${larga(hoy)}</p>
<p>Señores<br><b>Ministerio de Trabajo</b><br>Representación Local de Trabajo<br>Su despacho</p>
<p><b>Asunto:</b> comunicación de ${despido ? 'despido' : 'desahucio'} (Código de Trabajo, art. ${despido ? '91' : '77'}).</p>
<p>Por medio de la presente, ${e(c.nombre)}${c.rnc ? `, RNC ${e(c.rnc)},` : ''} les comunica que el ${larga(l.aviso)} puso término por ${despido ? 'despido' : 'desahucio'}
al contrato de trabajo de ${quien(l)}, con fecha de ingreso del ${larga(l.ingreso)} y último día de trabajo el ${larga(l.salida)}.</p>
${despido ? `<p>La causa del despido es la siguiente: ${e(l.motivo)}.</p>` : ''}
<p>Atentamente,</p><div class="firmas"><div>Por ${e(c.nombre)}<br>Nombre, cargo y sello</div></div>`);
}

function descargo(d: DetallePeriodo, l: DetalleLiquidacion, hoy: string) {
  const c = cabecera(), r = d.recibos[0];
  const filas = l.renglones.map((x) => `<tr><td>${e(x.nombre)}${x.dias !== null ? ` (${x.dias} días)` : ''}</td><td class="n">${rd(x.monto)}</td></tr>`);
  if (r?.tss) filas.push(`<tr><td>Retención de la TSS (AFP y SFS)</td><td class="n">${rd(-r.tss)}</td></tr>`);
  if (r?.isr) filas.push(`<tr><td>Retención del ISR</td><td class="n">${rd(-r.isr)}</td></tr>`);
  const neto = r?.neto ?? d.periodo.neto;
  return doc(`Recibo de descargo · ${l.nombre}`, `${c.html}<h1>Recibo de descargo</h1>
<p>Yo, ${quien(l)}, declaro haber recibido de ${e(c.nombre)}${c.rnc ? `, RNC ${e(c.rnc)},` : ''} la suma de <b>${rd(neto)}</b> por mi liquidación
por ${e(NOMBRE_CAUSA[l.causa].toLowerCase())}, con último día de trabajo el ${larga(l.salida)}, según este desglose:</p>
<table><tbody>${filas.join('')}<tr class="t"><td>Neto recibido</td><td class="n">${rd(neto)}</td></tr></tbody></table>
<p>Con este pago otorgo recibo de descargo por los conceptos aquí indicados.${l.pendientes.length ? ` Queda pendiente: ${l.pendientes.map((t) => e(t.replace(/\.$/, ''))).join('; ')}.` : ''}</p>
<p>Santo Domingo, ${larga(hoy)}.</p>
<div class="firmas"><div>${e(l.nombre)}<br>Cédula ${e(l.documento)}</div><div>Por ${e(c.nombre)}</div></div>`);
}

export async function imprimirLiquidacion(id: number, cual: DocLiquidacion) {
  const d = await reporteCorrida(id, cual), l = d.liquidacion;
  if (!l) throw new Error('No es una liquidación.');
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });
  imprimirDoc(cual === 'dgt' ? dgt(l, hoy) : descargo(d, l, hoy));
}
