import { CSS_VOLANTE } from './nomina-volante.js';
import { NOMBRE_ESTADO_LIQ, nombreMesLiq, type DetalleLiqHonorario } from './honorarios-liquidacion.js';

/**
 * PDF de la liquidación de honorarios (hon-3a, L12): media carta, con el estilo del volante de nómina. Las partes van
 * agrupadas por servicio; abajo, los ajustes de meses anteriores, los manuales y el complemento al mínimo, y los totales
 * (bruto, retención y neto). Lleva la firma de quien aprueba. Si no está aprobada, dice «Borrador» en el título.
 */
export interface ImpresionLiqHonorario extends DetalleLiqHonorario {
  clinica: { nombre: string; rnc: string; direccion: string; telefono: string; logo: string | null };
}

const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

/** Las partes del mes agrupadas por servicio: cuántos estudios, cuánto entró y cuánto le toca. */
export function porServicio(d: Pick<DetalleLiqHonorario, 'partes'>) {
  const g = new Map<string, { servicio: string; estudios: number; base: number; honorario: number }>();
  for (const p of d.partes.filter((x) => !x.ajuste && !x.excluida)) {
    const x = g.get(p.servicio) ?? { servicio: p.servicio, estudios: 0, base: 0, honorario: 0 };
    x.estudios += p.base > 0 ? 1 : p.base < 0 ? -1 : 0;
    x.base += p.base;
    x.honorario += p.honorario;
    g.set(p.servicio, x);
  }
  return [...g.values()].sort((a, b) => b.honorario - a.honorario);
}

export function cuerpoLiqHonorario(d: ImpresionLiqHonorario, logo = ''): string {
  const c = d.clinica, borrador = !['aprobada', 'pagada'].includes(d.estado);
  const fila = (a: string, b: string, n: number) => `<tr><td>${a}${b ? `<small>${b}</small>` : ''}</td><td class="n">${rd(n)}</td></tr>`;
  const servicios = porServicio(d).map((s) => `<tr><td>${e(s.servicio)}<small>${s.estudios} ${s.estudios === 1 ? 'estudio' : 'estudios'} · ${rd(s.base)} cobrado</small></td>
    <td class="n">${rd(s.honorario)}</td></tr>`).join('');
  const previos = d.partes.filter((p) => p.ajuste).map((p) => fila(e(p.servicio), `${fecha(p.fecha)} · ${p.origen === 'ars' ? e(p.ars ?? 'ARS') : 'Paciente'} · ${e(p.motivo)}`, p.honorario)).join('');
  const manuales = d.lineas.filter((l) => l.tipo === 'ajuste').map((l) => fila('Ajuste', e(l.motivo), l.monto ?? 0)).join('');
  const excluido = d.partes.filter((p) => p.excluida).reduce((t, p) => t + p.base, 0);
  return `<div class="vl">
<header class="vl-cab">${logo}<div class="vl-cli"><b>${e(c.nombre)}</b>${c.rnc ? `<small>RNC ${e(c.rnc)}</small>` : ''}${c.direccion ? `<small>${e(c.direccion)}</small>` : ''}${c.telefono ? `<small>Tel. ${e(c.telefono)}</small>` : ''}</div></header>
<h1 class="vl-tit">Liquidación de honorarios · ${e(nombreMesLiq(d.mes))}${borrador ? ' · Borrador' : ''}</h1>
<div class="vl-dat"><div><span>Médico</span>${e(d.medico)}</div><div><span>Número</span>${e(d.numero)}</div>
<div><span>Cobra como</span>${d.persona === 'sociedad' ? `Sociedad${d.rnc ? ` · RNC ${e(d.rnc)}` : ''}` : 'Persona física'}</div><div><span>Estado</span>${e(NOMBRE_ESTADO_LIQ[d.estado])}</div>
<div><span>Período</span>Del ${fecha(`${d.mes}-01`)} al ${fecha(d.hasta)}</div><div><span>Calculada</span>${e(d.calculo)}</div>
${d.ncf ? `<div><span>Comprobante (NCF)</span>${e(d.ncf)}${d.ncf_origen === 'clinica' ? ' · B11 de la clínica' : ''}</div>` : ''}</div>
<table><thead><tr><th>Producción del mes</th><th class="n">Honorario</th></tr></thead><tbody>${servicios || '<tr><td>Sin estudios en el mes</td><td class="n">—</td></tr>'}
<tr class="vl-tot"><td>Total del mes</td><td class="n">${rd(d.produccion)}</td></tr></tbody></table>
${excluido ? `<p class="vl-pie">No se le liquidan ${rd(excluido)} de ARS a las que le factura él mismo.</p>` : ''}
${previos ? `<table><thead><tr><th>Ajustes de meses anteriores</th><th class="n">Monto</th></tr></thead><tbody>${previos}</tbody></table>` : ''}
<table><tbody>${d.complemento ? fila('Complemento al mínimo', `Mínimo del acuerdo: ${rd(d.minimo ?? 0)}`, d.complemento) : ''}
${d.ajustes_previos ? fila('Ajustes de meses anteriores', '', d.ajustes_previos) : ''}${manuales}
<tr class="vl-tot"><td>Honorario bruto</td><td class="n">${rd(d.bruto)}</td></tr>
<tr><td>Retención de ISR${d.retencion_pct ? ` (${d.retencion_pct} %)` : ''}<small>${d.persona === 'sociedad' ? 'A la sociedad no se le retiene' : 'Se confirma con la tasa vigente el día del pago'}</small></td><td class="n">−${rd(d.retencion)}</td></tr>
<tr class="vl-tot vl-neto"><td>Neto a pagar</td><td class="n">${rd(d.neto)}</td></tr></tbody></table>
<p class="vl-pago">${d.aprobacion ? `Aprobada por ${e(d.aprobacion)}.` : 'Pendiente de aprobación.'}</p>
${d.aprobacion ? `<p class="vl-firma"><span>${e(d.aprobacion.split(' · ')[0])}</span><small>Aprobó</small></p>` : ''}
<p class="vl-pie">Detalle de sus honorarios. Si algo no coincide, avísele a la administración antes del pago.</p>
</div>`;
}

export const liqHonorarioHtml = (d: ImpresionLiqHonorario, logo = '') =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Liquidación ${e(d.numero)} · ${e(d.medico)}</title><style>${CSS_VOLANTE}</style></head><body>${cuerpoLiqHonorario(d, logo)}</body></html>`;
