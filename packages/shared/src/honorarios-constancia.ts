import { z } from 'zod';
import { CSS_VOLANTE } from './nomina-volante.js';
import { nombreMesLiq } from './honorarios-liquidacion.js';
import type { ImpresionLiqHonorario } from './honorarios-liq-html.js';

/**
 * Constancia anual de retención (hon-4a2, P6 aprobada por Carlos el 17-dic-2026): una por médico y año, media carta,
 * liquidación por liquidación con lo bruto, el ISR retenido, el neto y el NCF. Cuenta lo pagado en el año: cada
 * liquidación entra en el año de su primer pago, como en el IR-17. La firma quien la emite.
 */
export const constanciaSchema = z.object({
  medico_id: z.number().int().positive(),
  anio: z.number({ message: 'Escriba el año.' }).int().min(2020, 'Escriba un año desde 2020.').max(2100, 'Escriba un año válido.'),
});
export type ConstanciaEntrada = z.infer<typeof constanciaSchema>;

export interface FilaConstancia { numero: string; mes: string; fecha_pago: string; ncf: string | null; bruto: number; retencion: number; neto: number }
export interface ConstanciaRetencion {
  medico_id: number; medico: string; persona: 'fisica' | 'sociedad'; rnc: string | null; cedula: string | null; anio: number;
  filas: FilaConstancia[]; totales: { bruto: number; retencion: number; neto: number };
  clinica: ImpresionLiqHonorario['clinica']; emite: string; emitida: string;
}
/** Los médicos con liquidaciones pagadas en el año, para elegir a quién emitirle la constancia. */
export interface MedicoConstancia { medico_id: number; medico: string; liquidaciones: number; retencion: number; correo: boolean; enviada: string | null }
export interface DatosConstancias { anio: number; medicos: MedicoConstancia[]; gestiona: boolean }

const r2 = (n: number) => Math.round(n * 100) / 100;
export const totalesConstancia = (f: Pick<FilaConstancia, 'bruto' | 'retencion' | 'neto'>[]) => ({
  bruto: r2(f.reduce((t, x) => t + x.bruto, 0)), retencion: r2(f.reduce((t, x) => t + x.retencion, 0)), neto: r2(f.reduce((t, x) => t + x.neto, 0)),
});
/** P6: en enero se avisa que toca emitir las del año anterior. */
export const anioConstancias = (hoy: string) => Number(hoy.slice(0, 4)) - 1;
export const esMesConstancias = (hoy: string) => hoy.slice(5, 7) === '01';

const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

export function cuerpoConstancia(d: ConstanciaRetencion, logo = ''): string {
  const c = d.clinica, t = d.totales;
  const doc = d.persona === 'sociedad' ? `RNC ${e(d.rnc ?? '')}` : `Cédula ${e(d.cedula ?? d.rnc ?? '')}`;
  const filas = d.filas.map((f) => `<tr><td>${e(nombreMesLiq(f.mes))}<small>${e(f.numero)} · pagada el ${fecha(f.fecha_pago)}${f.ncf ? ` · NCF ${e(f.ncf)}` : ''}</small></td>
    <td class="n">${rd(f.bruto)}</td><td class="n">${f.retencion ? `−${rd(f.retencion)}` : '—'}</td><td class="n">${rd(f.neto)}</td></tr>`).join('');
  return `<div class="vl">
<header class="vl-cab">${logo}<div class="vl-cli"><b>${e(c.nombre)}</b>${c.rnc ? `<small>RNC ${e(c.rnc)}</small>` : ''}${c.direccion ? `<small>${e(c.direccion)}</small>` : ''}${c.telefono ? `<small>Tel. ${e(c.telefono)}</small>` : ''}</div></header>
<h1 class="vl-tit">Constancia de retención de ISR · Año ${d.anio}</h1>
<div class="vl-dat"><div><span>Médico</span>${e(d.medico)}</div><div><span>${d.persona === 'sociedad' ? 'Sociedad' : 'Persona física'}</span>${doc}</div>
<div><span>Concepto</span>Honorarios por servicios independientes</div><div><span>Emitida</span>${fecha(d.emitida)}</div></div>
<table><thead><tr><th>Liquidación</th><th class="n">Bruto</th><th class="n">ISR retenido</th><th class="n">Neto</th></tr></thead><tbody>${filas || '<tr><td colspan="4">Sin pagos en el año</td></tr>'}
<tr class="vl-tot"><td>Total del año</td><td class="n">${rd(t.bruto)}</td><td class="n">${t.retencion ? `−${rd(t.retencion)}` : '—'}</td><td class="n">${rd(t.neto)}</td></tr></tbody></table>
<p class="vl-pago">${t.retencion > 0 ? `${e(c.nombre)} hace constar que en ${d.anio} le retuvo a ${e(d.medico)} ${rd(t.retencion)} de impuesto sobre la renta sobre ${rd(t.bruto)} de honorarios, y que lo declaró y pagó a la DGII a su nombre en el IR-17 de cada mes.`
    : `En ${d.anio} no se le retuvo impuesto sobre la renta${d.persona === 'sociedad' ? ': los honorarios se le pagaron a una sociedad.' : '.'}`}</p>
<p class="vl-firma"><span>${e(d.emite)}</span><small>Por ${e(c.nombre)}</small></p>
<p class="vl-pie">Guarde esta constancia para su declaración jurada de impuesto sobre la renta.</p>
</div>`;
}

export const constanciaHtml = (d: ConstanciaRetencion, logo = '') =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Constancia ${d.anio} · ${e(d.medico)}</title><style>${CSS_VOLANTE}</style></head><body>${cuerpoConstancia(d, logo)}</body></html>`;
