import { DENOMINACIONES, METODOS_COBRO, type PdfVenta, type SesionCaja } from '@ecovita/shared';
import { api } from '@/lib/api';
import { cabeceraTicket, documentoTicket } from '../pdf/ticket';

/**
 * Cierre de turno de Caja en la impresora térmica (imp-1): turno, cajero, apertura y cierre, fondo, totales por método,
 * efectivo esperado contra contado, la diferencia y el conteo de billetes. No es comprobante fiscal.
 */
const num = (n: number | null | undefined) => (n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fh = (s: string | null) => (s ? new Date(s).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short', hour12: true }) : '—');
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);

export function documentoCierreCaja(s: SesionCaja, aj: Pick<PdfVenta, 'centro' | 'cfg'>, carta = false) {
  const t = s.totales, dif = s.diferencia ?? 0;
  const metodos = t ? METODOS_COBRO.filter(([k]) => (t as unknown as Record<string, number>)[k]).map(([k, n]) => `<div class="row"><span>${e(n)}</span><span>${num((t as unknown as Record<string, number>)[k])}</span></div>`).join('') : '';
  const conteo = s.conteo ? DENOMINACIONES.filter((d) => s.conteo![String(d)]).map((d) => `<div class="row"><span>${d} × ${s.conteo![String(d)]}</span><span>${num(d * s.conteo![String(d)]!)}</span></div>`).join('') : '';
  const cuerpo = `${cabeceraTicket(aj.centro, aj.cfg.ticket_logo, aj.cfg.ticket_ancho, carta)}<hr class="hr"><div class="c"><div class="tit">CIERRE DE CAJA</div><div class="ncf m">${e(s.numero)}</div></div><hr class="hr">
<div class="kv">${s.caja ? `<b>Caja:</b><span>${e(s.caja)}</span>` : ''}<b>Cajero:</b><span>${e(s.usuario)}</span><b>Abrió:</b><span>${e(fh(s.abierta_en))}</span><b>Cerró:</b><span>${e(fh(s.cerrada_en))}</span></div><hr class="hr">
<div class="row"><span>Fondo inicial</span><span>${num(s.fondo)}</span></div>${metodos}${t?.devoluciones ? `<div class="row"><span>Devoluciones (ya restadas)</span><span>-${num(t.devoluciones)}</span></div>` : ''}<div class="row b"><span>Total cobrado (${t?.cobros ?? 0} cobros)</span><span>${num(t?.total)}</span></div>
<hr class="hr">${t?.salidas ? `<div class="row"><span>Gastos y depósitos de la caja</span><span>-${num(t.salidas)}</span></div>` : ''}${t?.entradas ? `<div class="row"><span>Reposiciones de la caja</span><span>${num(t.entradas)}</span></div>` : ''}${Object.entries(t?.extranjero ?? {}).filter(([, m]) => m).map(([mon, m]) => `<div class="row"><span>Efectivo en ${e(mon)} (aparte)</span><span>${num(m)}</span></div>`).join('')}<div class="row"><span>Efectivo esperado</span><span>${num(s.esperado_efectivo)}</span></div><div class="row"><span>Efectivo contado</span><span>${num(s.contado_efectivo)}</span></div>
<div class="row tot"><span>${dif === 0 ? 'CUADRA' : dif > 0 ? 'SOBRANTE' : 'FALTANTE'}</span><span>${num(Math.abs(dif))}</span></div>
${conteo ? `<div class="caja xs"><div class="t">CONTEO</div>${conteo}</div>` : ''}${s.notas_cierre ? `<div class="xs" style="margin-top:2mm"><b>Notas:</b> ${e(s.notas_cierre)}</div>` : ''}
${s.reabierta ? `<div class="xs" style="margin-top:2mm"><b>Turno reabierto</b> y vuelto a contar (los cierres anteriores quedan en la bitácora).</div>` : ''}
${s.aprobado_por ? `<div class="xs" style="margin-top:2mm"><b>Aprobó la diferencia:</b> ${e(s.aprobado_por)}${s.motivo_aprobacion ? ` · ${e(s.motivo_aprobacion)}` : ''}</div>` : ''}
<div style="margin-top:9mm;border-top:1px solid #000;text-align:center" class="xs">Entrega: ${e(s.usuario)}</div><div style="margin-top:9mm;border-top:1px solid #000;text-align:center" class="xs">Recibe: ${e(s.recibido_por || '')}${s.recibido_por ? ' (confirmó con su contraseña)' : ''}</div>
<hr class="hr"><div class="c xs">Reporte interno: no es un comprobante fiscal.</div>`;
  if (!carta) return documentoTicket(`Cierre ${s.numero}`, cuerpo, aj.cfg.ticket_ancho);
  // ag-2e / H9: el mismo cierre en una hoja carta (para archivar con las firmas)
  return documentoTicket(`Cierre ${s.numero}`, cuerpo, 80).replace('@page{size:80mm auto;margin:0}', '@page{size:letter;margin:16mm}')
    .replace('.tk{width:80mm;', '.tk{width:150mm;font-size:14px;');
}

export async function imprimirCierreCaja(s: SesionCaja, carta = false) {
  try {
    const [{ imprimirDoc }, aj] = await Promise.all([import('../../agenda/imprimir'), api<Pick<PdfVenta, 'centro' | 'cfg'>>('/api/ventas/pdf_ajustes', { cache: 'no-store' })]);
    imprimirDoc(documentoCierreCaja(s, aj, carta));
  } catch (x) { (await import('@/kit')).toast('error', x instanceof Error ? x.message : 'No se pudo preparar el cierre.'); }
}
