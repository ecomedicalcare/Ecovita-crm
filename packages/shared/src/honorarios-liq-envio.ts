import { z } from 'zod';
import { CSS_VOLANTE } from './nomina-volante.js';
import { nombreMesLiq } from './honorarios-liquidacion.js';
import type { ImpresionLiqHonorario } from './honorarios-liq-html.js';
import type { ConstanciaRetencion } from './honorarios-constancia.js';

/**
 * hon-3b2 (L11, L12 y el envío de L6, aprobadas por Carlos el 16-dic-2026): Configuraciones › Honorarios, el comprobante
 * de pago con la constancia de retención y el envío al médico por un enlace privado de un solo uso (como el volante).
 */
export const configHonorariosSchema = z.object({
  cuenta_id: z.number().int().positive().nullable(),
  concepto_id: z.number().int().positive().nullable(),
  dia_pago: z.number({ message: 'Escriba un día del 0 al 31.' }).int().min(0, 'Escriba un día del 0 al 31.').max(31, 'Escriba un día del 0 al 31.'),
});
export type ConfigHonorarios = z.infer<typeof configHonorariosSchema>;
export interface DatosCfgHonorarios {
  config: ConfigHonorarios; editar: boolean;
  cuentas: { id: number; codigo: string; nombre: string }[]; conceptos: { id: number; nombre: string }[];
}

export const DOCS_HONORARIO = ['liquidacion', 'pago'] as const;
export type DocHonorario = (typeof DOCS_HONORARIO)[number];
export const enviarLiqSchema = z.object({ id: z.number().int().positive(), doc: z.enum(DOCS_HONORARIO) });
export type EnviarLiqEntrada = z.input<typeof enviarLiqSchema>;

export interface PagoLiq { fecha: string; monto: number; origen: string; forma: string; referencia: string }
/** El comprobante de pago: la liquidación con sus pagos vigentes y quién los registró. */
export interface ComprobantePagoLiq extends ImpresionLiqHonorario { pagos: PagoLiq[]; cedula: string | null }
/** Lo que abre el médico con el enlace del correo. */
export type DocumentoHonorario = { doc: 'liquidacion'; datos: ImpresionLiqHonorario } | { doc: 'pago'; datos: ComprobantePagoLiq }
  | { doc: 'constancia'; datos: ConstanciaRetencion };

const FORMAS: Record<string, string> = { '01': 'Efectivo', '02': 'Cheque o transferencia', '03': 'Tarjeta', '04': 'Crédito', '05': 'Permuta', '06': 'Nota de crédito', '07': 'Mixto' };
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** L12: el comprobante de pago con la constancia de retención, media carta. */
export function cuerpoPagoLiq(d: ComprobantePagoLiq, logo = ''): string {
  const c = d.clinica, pagado = d.pagos.reduce((t, p) => t + p.monto, 0), saldo = Math.round((d.neto - pagado) * 100) / 100;
  const doc = d.persona === 'sociedad' ? `RNC ${e(d.rnc ?? '')}` : `Cédula ${e(d.cedula ?? d.rnc ?? '')}`;
  const pagos = d.pagos.map((p) => `<tr><td>${fecha(p.fecha)}<small>${e(FORMAS[p.forma] ?? p.forma)} · ${e(p.origen)}${p.referencia ? ` · Ref. ${e(p.referencia)}` : ''}</small></td>
    <td class="n">${rd(p.monto)}</td></tr>`).join('');
  return `<div class="vl">
<header class="vl-cab">${logo}<div class="vl-cli"><b>${e(c.nombre)}</b>${c.rnc ? `<small>RNC ${e(c.rnc)}</small>` : ''}${c.direccion ? `<small>${e(c.direccion)}</small>` : ''}${c.telefono ? `<small>Tel. ${e(c.telefono)}</small>` : ''}</div></header>
<h1 class="vl-tit">Comprobante de pago de honorarios · ${e(nombreMesLiq(d.mes))}</h1>
<div class="vl-dat"><div><span>Médico</span>${e(d.medico)}</div><div><span>${d.persona === 'sociedad' ? 'Sociedad' : 'Persona física'}</span>${doc}</div>
<div><span>Liquidación</span>${e(d.numero)}</div><div><span>Comprobante (NCF)</span>${e(d.ncf ?? '—')}</div></div>
<table><tbody><tr><td>Honorario bruto</td><td class="n">${rd(d.bruto)}</td></tr>
<tr><td>ISR retenido${d.retencion_pct ? ` (${d.retencion_pct} %)` : ''}</td><td class="n">−${rd(d.retencion)}</td></tr>
<tr class="vl-tot vl-neto"><td>Neto</td><td class="n">${rd(d.neto)}</td></tr></tbody></table>
<table><thead><tr><th>Pagos</th><th class="n">Monto</th></tr></thead><tbody>${pagos || '<tr><td>Sin pagos todavía</td><td class="n">—</td></tr>'}
<tr class="vl-tot"><td>Total pagado</td><td class="n">${rd(pagado)}</td></tr>${saldo > 0.004 ? `<tr><td>Saldo pendiente</td><td class="n">${rd(saldo)}</td></tr>` : ''}</tbody></table>
<p class="vl-pago">${d.retencion > 0 ? `<b>Constancia de retención.</b> ${e(c.nombre)} le retuvo ${rd(d.retencion)} de impuesto sobre la renta (${d.retencion_pct} % sobre ${rd(d.bruto)} de honorarios por servicios independientes), que declara y paga a la DGII a su nombre.`
    : `<b>Sin retención de ISR</b>: ${d.persona === 'sociedad' ? 'los honorarios se le pagan a una sociedad.' : 'no aplica en este pago.'}`}</p>
<p class="vl-pie">Guarde este comprobante para su declaración de impuestos.</p>
</div>`;
}

export const pagoLiqHtml = (d: ComprobantePagoLiq, logo = '') =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Pago ${e(d.numero)} · ${e(d.medico)}</title><style>${CSS_VOLANTE}</style></head><body>${cuerpoPagoLiq(d, logo)}</body></html>`;
