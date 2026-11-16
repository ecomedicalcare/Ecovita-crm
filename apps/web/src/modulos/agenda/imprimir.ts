import { urlCrm } from '@/lib/crm';
import type { Cierre, Papel, Recibo, Ticket } from './api';

/**
 * Impresos térmicos de la Agenda (recibo de pago, ticket de turno y recibo de cierre), igual que agenda-recibo.php,
 * agenda-ticket.php y agenda-cierre.php: papel de 80 o 58 mm, solo negro, sin márgenes. Se arman aquí y se imprimen
 * desde un marco oculto (sin abrir otra ventana). No son comprobantes fiscales.
 */
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const h12 = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h! < 12 ? 'a. m.' : 'p. m.'}`; };
const fh = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}${s.length > 10 ? ` ${h12(s.slice(11, 16))}` : ''}`;

const css = (ancho: number, carta = false) => `@page { size: ${carta ? 'letter' : `${ancho}mm auto`}; margin: ${carta ? '14mm' : '0'}; }
*{box-sizing:border-box} html,body{margin:0;padding:0;background:#fff;color:#000}
body{font:${carta ? '12px/1.45 system-ui,sans-serif' : '12px/1.35 "Courier New",ui-monospace,monospace'}}
.rc{width:${carta ? 'auto' : `${ancho}mm`};padding:${carta ? '0' : `3mm ${ancho === 58 ? 2 : 4}mm 5mm`};margin:0 auto}
.c{text-align:center}.logo{max-width:60%;max-height:18mm;display:block;margin:0 auto 2mm;filter:grayscale(1)}
.cl{font-weight:700;font-size:14px}.s{font-size:10.5px}.hr{border:0;border-top:1px dashed #000;margin:2mm 0}
.t{font-weight:700;font-size:13px;letter-spacing:.04em}.row{display:flex;justify-content:space-between;gap:2mm}
.row span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.row span:last-child{white-space:nowrap}
.tot{font-weight:700;font-size:15px;margin-top:1mm}.kv{display:grid;grid-template-columns:auto 1fr;gap:.4mm 2mm}
.pie{margin-top:3mm;font-size:10px;text-align:center}.turno{font-size:44px;font-weight:800;letter-spacing:.02em;margin:1mm 0}
.sub{padding-left:3mm;font-size:11px}`;

function encabezado(p: Papel) {
  const logo = p.conLogo && p.logo ? urlCrm(p.logo) : null;
  return `<div class="c">${logo ? `<img class="logo" src="${e(logo)}" alt="">` : ''}<div class="cl">${e(p.clinica)}</div>
    ${p.rnc ? `<div class="s">RNC ${e(p.rnc)}</div>` : ''}${p.direccion ? `<div class="s">${e(p.direccion)}</div>` : ''}${p.telefono ? `<div class="s">Tel. ${e(p.telefono)}</div>` : ''}</div>`;
}

/** El documento completo (también lo usa la vista previa del cierre). */
export const documento = (titulo: string, cuerpo: string, ancho: number, carta = false, pantalla = false) =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>${css(ancho, carta)}${pantalla ? PANTALLA : ''}</style></head><body>${cuerpo}</body></html>`;
// en la vista previa el papel se ajusta al marco (sin barra horizontal) y la barra vertical es fina
const PANTALLA = `@media screen{html,body{overflow-x:hidden}.rc{width:auto;max-width:100%}html{scrollbar-width:thin;scrollbar-color:rgba(0,0,0,.18) transparent}}`;

/** Imprime un documento HTML desde un marco oculto; se borra solo al terminar. */
export function imprimirHtml(titulo: string, cuerpo: string, ancho: number, carta = false) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  f.srcdoc = documento(titulo, cuerpo, ancho, carta);
  const antes = document.activeElement as HTMLElement | null;
  f.onload = () => {
    const w = f.contentWindow;
    if (!w) return;
    // Espera las imágenes (logo) antes de abrir el diálogo
    const imgs = [...w.document.images].filter((i) => !i.complete);
    // Al volver del diálogo, el foco regresa a la Agenda (si no, Escape y los atajos quedan en el marco oculto)
    const listo = () => {
      w.print();
      if (document.activeElement === f) (antes?.isConnected ? antes.focus() : f.blur());
      window.setTimeout(() => f.remove(), 60_000);
    };
    if (!imgs.length) return void window.setTimeout(listo, 120);
    let n = imgs.length;
    imgs.forEach((i) => { i.onload = i.onerror = () => { if (--n === 0) listo(); }; });
  };
  document.body.appendChild(f);
}

export function imprimirRecibo(r: Recibo) {
  const lineas = r.lineas.map((l) => `<div class="row"><span>${e(l.estudio)}</span><span>${rd(l.costo)}</span></div>`).join('');
  imprimirHtml(`Recibo ${r.numero}`, `<div class="rc">${encabezado(r.papel)}<hr class="hr">
    <div class="c t">RECIBO DE PAGO</div><div class="c s">${e(r.numero)} · ${e(fh(r.pago))}</div><hr class="hr">
    <div class="kv"><b>Paciente</b><span>${e(r.paciente)}</span>${r.documento ? `<b>Documento</b><span>${e(r.documento)}</span>` : ''}<b>Cita</b><span>${e(fh(r.cita))}</span></div>
    <hr class="hr">${lineas}<hr class="hr">
    ${r.descuento > 0 ? `<div class="row"><span>Subtotal</span><span>${rd(r.subtotal)}</span></div><div class="row"><span>Descuento${r.motivoDescuento ? ` (${e(r.motivoDescuento)})` : ''}</span><span>-${rd(r.descuento)}</span></div>` : ''}
    <div class="row tot"><span>TOTAL PAGADO</span><span>${rd(r.total)}</span></div><hr class="hr">
    <div class="kv"><b>Método</b><span>${e(r.metodo)}</span><b>Cuenta</b><span>${e(r.cuenta)}</span>${r.cobro ? `<b>Cobró</b><span>${e(r.cobro)}</span>` : ''}</div>
    <div class="pie">Gracias por su visita.<br>Este recibo no es un comprobante fiscal.</div></div>`, r.papel.ancho);
}

export function imprimirTicket(t: Ticket) {
  imprimirHtml(`Turno ${t.turno}`, `<div class="rc">${encabezado(t.papel)}<hr class="hr">
    <div class="c s">SU TURNO</div><div class="c turno">${e(t.turno)}</div>
    ${t.nombre ? `<div class="c t">${e(t.nombre)}</div>` : ''}<hr class="hr"><div class="kv">
    ${t.estudio ? `<b>Estudio</b><span>${e(t.estudio)}</span>` : ''}${t.medico ? `<b>Médico</b><span>${e(t.medico)}</span>` : ''}
    ${t.cita ? `<b>Cita</b><span>${e(h12(t.cita))}</span>` : ''}<b>Llegada</b><span>${e(fh(t.llegada))}</span>
    ${t.delante != null ? `<b>Delante</b><span>${t.delante === 0 ? 'Nadie: es el siguiente' : `${t.delante} persona${t.delante === 1 ? '' : 's'}`}</span>` : ''}</div>
    <hr class="hr"><div class="c s">${e(t.mensaje)}</div><div class="pie">${e(t.pie)}</div></div>`, t.papel.ancho);
}

/** Recibo de cierre: en ticket (papel térmico) o en carta. montos=false quita los RD$ de cada línea; sin nombres, cada método
 *  dice cuántos pacientes pagaron y el «detalle» es el desglose por día (o por mes). */
export interface OpcCierre { carta: boolean; montos: boolean; detalle: boolean }
export function cuerpoCierre(c: Cierre, o: OpcCierre) {
  const conRd = c.nombres || o.montos;
  const cnt = (n: number, pac: number) => (c.nombres ? `${n} cobro${n === 1 ? '' : 's'}` : `${pac} paciente${pac === 1 ? '' : 's'}`);
  const met = c.metodos.map((m) => `<div class="row"><span><b>${e(m.nombre)}</b> · ${cnt(m.n, m.pac)}</span><span>${conRd ? rd(m.total) : ''}</span></div>`
    + m.bancos.map((b) => `<div class="row sub"><span>${e(b.nombre)} · ${cnt(b.n, b.pac)}</span><span>${conRd ? rd(b.total) : ''}</span></div>`).join('')).join('');
  const lista = o.detalle && c.nombres ? c.cobros.filter((x) => x.entra).map((x) => `<div class="row"><span>${e(x.nombre)}<br><small>${e(x.metodo)}${x.banco ? ` · ${e(x.banco)}` : ''}</small></span><span>${o.montos ? rd(x.monto) : ''}</span></div>`).join('') : '';
  const desglose = (c.porMes || (o.detalle && !c.nombres && c.p !== 'dia')) ? c.serie.filter((s) => s.n).map((s) => `<div class="row"><span>${e(s.k.length === 7 ? s.k : fh(s.k))}</span><span>${conRd ? rd(s.total) : `${s.n}`}</span></div>`).join('') : '';
  const sel = c.n !== c.nTodos ? `<div class="c s">Selección manual: ${c.n} de ${c.nTodos} cobros</div>` : '';
  return `<div class="rc">${encabezado(c.papel)}<hr class="hr"><div class="c t">${e(c.titulo)}</div><div class="c s">${e(c.etiqueta)}</div>
    ${c.filtros.length ? `<div class="c s">${e(c.filtros.join(' · '))}</div>` : ''}${sel}<hr class="hr">
    <div class="row tot"><span>TOTAL</span><span>${conRd ? rd(c.total) : ''}</span></div><div class="row s"><span>${c.n} cobros · ${c.pacientes} pacientes</span><span></span></div>
    <hr class="hr">${met || '<div class="c s">Sin cobros en este período.</div>'}${desglose ? `<hr class="hr">${desglose}` : ''}${lista ? `<hr class="hr">${lista}` : ''}
    <div class="pie">Impreso ${e(fh(new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')))}<br>Este reporte no es un comprobante fiscal.</div></div>`;
}
export const imprimirCierre = (c: Cierre, o: OpcCierre) => imprimirHtml(c.titulo, cuerpoCierre(c, o), c.papel.ancho, o.carta);
