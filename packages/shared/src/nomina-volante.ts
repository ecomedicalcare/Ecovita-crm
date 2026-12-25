import { z } from 'zod';
import { nombreQuincena } from './nomina-prestamos.js';
import type { TipoLinea } from './nomina-calculo.js';
import type { PagoRecibo } from './nomina-quincenas.js';

/**
 * Volante de pago (nom-4, D2–D3 de docs/propuesta-nom4.md, Carlos 14-dic-2026): media carta, con el logo de la clínica,
 * lo que se ganó, lo que se descontó línea por línea, el neto y cómo se pagó. El mismo HTML sale al imprimir desde
 * Nómina y en la página del enlace del correo, para que el empleado vea exactamente lo mismo.
 */
export interface VolanteDatos {
  clinica: { nombre: string; rnc: string; direccion: string; telefono: string; logo: string | null };
  empleado: { nombre: string; codigo: string; documento: string; cargo: string };
  quincena: string;
  periodo?: string; // nom-7: «Regalía pascual 2026» o «Bonificación 2025»; sin él, la quincena
  dias: number | null;
  salarioMensual: number;
  bruto: number;
  descuentos: number;
  neto: number;
  lineas: { nombre: string; tipo: TipoLinea; monto: number; explica: string }[];
  pago: PagoRecibo | null;
}

const e = (s: unknown) =>
  String(s ?? '').replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const FORMA = { transferencia: 'Transferencia', cheque: 'Cheque', efectivo: 'Efectivo' } as const;
const fecha = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Estilos del volante: papel media carta (139.7 × 215.9 mm), letra del sistema, solo negro para imprimir bien. */
export const CSS_VOLANTE = `@page { size: 139.7mm 215.9mm; margin: 10mm; }
* { box-sizing: border-box; } html, body { margin: 0; padding: 0; background: #fff; color: #111; }
body { font: 12px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.vl { width: min(100%, 119.7mm); margin: 0 auto; }
.vl-cab { display: flex; gap: 4mm; align-items: center; border-bottom: 1.5px solid #111; padding-bottom: 3mm; }
.vl-cab img { max-height: 16mm; max-width: 38mm; object-fit: contain; }
.vl-cli { flex: 1; min-width: 0; } .vl-cli b { display: block; font-size: 14px; } .vl-cli small { display: block; color: #444; font-size: 10.5px; }
.vl-tit { margin: 4mm 0 2mm; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
.vl-dat { display: grid; grid-template-columns: 1fr 1fr; gap: 1mm 4mm; margin: 0 0 3mm; }
.vl-dat div { min-width: 0; overflow-wrap: anywhere; } .vl-dat span { display: block; color: #555; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; }
table { width: 100%; border-collapse: collapse; margin: 0 0 3mm; }
th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #555; border-bottom: 1px solid #111; padding: 1mm 0; }
td { padding: 1mm 0; border-bottom: 1px dotted #999; vertical-align: top; } td small { display: block; color: #555; font-size: 10px; }
.n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; padding-left: 3mm; }
.vl-tot td { border-bottom: 0; font-weight: 700; } .vl-neto { font-size: 15px; font-weight: 800; border-top: 2px solid #111; }
.vl-pago { margin: 3mm 0 0; padding: 2mm 3mm; border: 1px solid #111; border-radius: 2mm; }
.vl-pie { margin-top: 6mm; font-size: 9.5px; color: #555; text-align: center; }
.vl-firma { width: 60%; margin: 14mm auto 0; padding-top: 1.5mm; border-top: 1px solid #111; text-align: center; } .vl-firma span { display: block; } .vl-firma small { font-size: 9.5px; color: #555; }
@media screen { body { padding: 16px 8px; } }`;

/** Cuerpo del volante (sin <html>): `logo` es el <img> ya medido para media carta, o ''. */
export function cuerpoVolante(d: VolanteDatos, logo = ''): string {
  const fila = (l: VolanteDatos['lineas'][number]) =>
    `<tr><td>${e(l.nombre)}${l.explica ? `<small>${e(l.explica)}</small>` : ''}</td><td class="n">${rd(l.monto)}</td></tr>`;
  const ing = d.lineas.filter((l) => l.tipo === 'ingreso'),
    des = d.lineas.filter((l) => l.tipo === 'descuento');
  const c = d.clinica,
    emp = d.empleado,
    p = d.pago;
  return `<div class="vl">
<header class="vl-cab">${logo}<div class="vl-cli"><b>${e(c.nombre)}</b>${c.rnc ? `<small>RNC ${e(c.rnc)}</small>` : ''}${c.direccion ? `<small>${e(c.direccion)}</small>` : ''}${c.telefono ? `<small>Tel. ${e(c.telefono)}</small>` : ''}</div></header>
<h1 class="vl-tit">Volante de pago · ${e(d.periodo ?? nombreQuincena(d.quincena))}</h1>
<div class="vl-dat"><div><span>Empleado</span>${e(emp.nombre)}</div><div><span>Cédula o pasaporte</span>${e(emp.documento)}</div>
<div><span>Código</span>${e(emp.codigo || '—')}</div><div><span>Cargo</span>${e(emp.cargo || '—')}</div>
<div><span>Salario mensual</span>${rd(d.salarioMensual)}</div><div><span>Días</span>${d.dias === null ? 'Quincena completa' : e(d.dias)}</div></div>
<table><thead><tr><th>Ingresos</th><th class="n">Monto</th></tr></thead><tbody>${ing.map(fila).join('')}
<tr class="vl-tot"><td>Total de ingresos</td><td class="n">${rd(d.bruto)}</td></tr></tbody></table>
<table><thead><tr><th>Descuentos</th><th class="n">Monto</th></tr></thead><tbody>${des.length ? des.map(fila).join('') : '<tr><td>Sin descuentos</td><td class="n">—</td></tr>'}
<tr class="vl-tot"><td>Total de descuentos</td><td class="n">${rd(d.descuentos)}</td></tr>
<tr class="vl-tot vl-neto"><td>Neto a recibir</td><td class="n">${rd(d.neto)}</td></tr></tbody></table>
<p class="vl-pago">${p ? `Pagado el ${fecha(p.fecha)} por ${FORMA[p.forma].toLowerCase()}${p.referencia ? ` (ref. ${e(p.referencia)})` : ''}.` : 'Pendiente de pago.'}</p>
<p class="vl-pie">Documento informativo de su pago. Si algo no coincide, avísele a Recursos Humanos.</p>
</div>`;
}

/** Documento completo para imprimir o mostrar. */
export const volanteHtml = (d: VolanteDatos, logo = '') =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Volante de pago · ${e(d.empleado.nombre)}</title><style>${CSS_VOLANTE}</style></head><body>${cuerpoVolante(d, logo)}</body></html>`;

/** hon-4c2 (CON-006): enviar el volante por correo (los elegidos o toda la quincena); el mismo esquema en web y API. */
export const enviarVolantesSchema = z.object({
  periodo: z.coerce.number().int().positive(),
  ids: z.array(z.coerce.number().int().positive()).max(500).optional().default([]),
});
export type EnviarVolantesEntrada = z.input<typeof enviarVolantesSchema>;
