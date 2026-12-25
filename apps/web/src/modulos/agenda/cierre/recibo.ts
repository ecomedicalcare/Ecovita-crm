import { urlArchivo } from '@/lib/archivos';
import type { Cierre } from '../api';
import { filaLogo, imgLogo } from '@/lib/logoDoc';

/**
 * Recibo de cierre = agenda-cierre.php línea por línea: membrete, título, período, filtros, «C-AAAAMMDD · fecha · quien»,
 * pacientes en negrita agrupados por día (o mes) con su método y «> banco», POR MES con barras, POR MÉTODO DE PAGO,
 * doble línea, citas facturadas y TOTAL abajo, el pie y el botón «Imprimir». Tres formatos: ticket (58/80 mm de
 * Configuraciones), media carta y carta (detalle en dos columnas). Solo es un reporte: no es comprobante fiscal.
 */
export type FormatoCierre = 'ticket' | 'media' | 'carta';
export interface OpcCierre { formato: FormatoCierre; montos: boolean; detalle: boolean }
export const PAPEL_MM = { media: 139.7, carta: 215.9 } as const;

const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pacTxt = (n: number) => `${n} ${n === 1 ? 'paciente' : 'pacientes'}`;
const grupo = (k: string) => {
  if (k.length === 7) return `${cap(MESES[Number(k.slice(5, 7)) - 1]!)} ${k.slice(0, 4)}`;
  const d = new Date(`${k}T12:00:00Z`);
  return `${cap(DIAS[d.getUTCDay()]!.slice(0, 3))} ${k.slice(8, 10)}/${k.slice(5, 7)}`;
};

export function cssCierre(o: OpcCierre, ancho: number) {
  const f = o.formato, hoja = f !== 'ticket';
  const page = f === 'carta' ? 'letter' : f === 'media' ? '139.7mm 215.9mm' : `${ancho}mm auto`;
  return `@page { size: ${page}; margin: ${f === 'carta' ? '14mm' : f === 'media' ? '10mm' : '0'}; }
* { box-sizing: border-box; } html, body { margin: 0; padding: 0; background: #fff; color: #000; }
body { font: ${f === 'carta' ? '13px/1.45' : f === 'media' ? '12.5px/1.4' : '12px/1.35'} "Courier New", ui-monospace, monospace; }
.rc { width: ${f === 'carta' ? 'min(100%, 180mm)' : f === 'media' ? 'min(100%, 119mm)' : `${ancho}mm`}; padding: ${hoja ? '3mm 4mm 5mm' : `3mm ${ancho === 58 ? 2 : 4}mm 5mm`}; margin: 0 auto; }
.rc-c { text-align: center; }
.rc-clinica { font-weight: 700; font-size: 14px; } .rc-small { font-size: 10.5px; }
.rc-hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; } .rc-hr--2 { border-top-style: double; border-top-width: 3px; }
.rc-tit { font-weight: 700; font-size: 13px; letter-spacing: .04em; }
.rc-row { display: flex; justify-content: space-between; gap: 2mm; } .rc-row > span:first-child { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.rc-row > span:last-child { white-space: nowrap; text-align: right; }
.rc-g { margin-top: 1.5mm; font-weight: 700; text-transform: uppercase; font-size: 11px; display: flex; justify-content: space-between; }
.rc-p { padding: .8mm 0; border-bottom: 1px dotted #999; break-inside: avoid; } .rc-p:last-child { border-bottom: 0; }
.rc-pn { font-weight: 700; overflow-wrap: anywhere; } .rc-pm { font-size: 11px; padding-left: 2mm; } .rc-mt { font-weight: 700; margin-top: .6mm; }
.rc-pb { font-size: 11px; padding-left: 4mm; } .rc-bk { font-size: 11px; padding-left: 3mm; }
.rc-total { font-weight: 700; font-size: 15px; margin-top: 1mm; } .rc-bar { letter-spacing: -.5px; }
.rc-pie { margin-top: 3mm; font-size: 10px; text-align: center; } .rc-vacio { text-align: center; padding: 3mm 0; } .rc-sel { font-weight: 700; }
.rc-sello { display: flex; flex-direction: column; align-items: center; gap: .8mm; margin: 4mm auto 1mm; color: #1e40af; opacity: .78; break-inside: avoid; }
.rc-sello__s { display: inline-flex; align-items: center; gap: 1.6mm; padding: 1.2mm 3.5mm; border: 2px solid currentColor; border-radius: 2.5mm; box-shadow: inset 0 0 0 1px #fff, inset 0 0 0 2px currentColor;
  font: 800 ${f === 'ticket' && ancho === 58 ? '12px' : '14px'}/1 system-ui, sans-serif; letter-spacing: .14em; transform: rotate(-4deg); }
.rc-sello__ok { font-size: 1.15em; letter-spacing: 0; } .rc-sello__f { font-size: 9.5px; letter-spacing: .02em; }
@media screen { .rc-sello.is-cae .rc-sello__s { animation: rcCae .56s cubic-bezier(.22, 1, .36, 1) both; } .rc-sello.is-cae .rc-sello__f { animation: rcF .4s .4s ease-out both; } }
@keyframes rcCae { 0% { opacity: 0; transform: rotate(-14deg) scale(2); } 55% { opacity: 1; transform: rotate(-4deg) scale(.94); } 100% { transform: rotate(-4deg) scale(1); } }
@keyframes rcF { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .rc-sello * { animation: none !important; } }
@media print { .rc-sello { color: #000; opacity: .85; } }
.rc-acc { text-align: center; margin: 4mm 0; }
.rc-acc button { font: 600 14px system-ui, sans-serif; padding: .6em 1.4em; border-radius: 999px; border: 0; background: #0f766e; color: #fff; cursor: pointer; }
${f === 'carta' ? '.rc-det { columns: 2; column-gap: 10mm; } .rc-det .rc-gb { break-inside: avoid; }' : ''}
@media print { .rc-acc { display: none; } }`;
}

/** `sello`: el recibo validado al imprimir lleva el sello «VALIDADO» en su propio espacio, bajo el TOTAL (no tapa cifras). */
export function cuerpoCierre(c: Cierre, o: OpcCierre, sello: false | 'quieto' | 'cae' = false) {
  const p = c.papel, montos = o.montos, filas = c.cobros.filter((x) => x.entra);
  const logo = p.conLogo && p.logo ? urlArchivo(p.logo) : null;
  const numero = `C-${c.desde.replace(/-/g, '')}${c.p !== 'dia' ? `-${c.p[0]!.toUpperCase()}` : ''}`;
  const ahora = new Date(Date.now() - 4 * 3600_000).toISOString();
  const [hh, mi] = [Number(ahora.slice(11, 13)), ahora.slice(14, 16)];
  const fecha = `${ahora.slice(8, 10)}/${ahora.slice(5, 7)}/${ahora.slice(0, 4)} ${String((hh % 12) || 12).padStart(2, '0')}:${mi} ${hh < 12 ? 'a. m.' : 'p. m.'}`;
  const grupos = new Map<string, typeof filas>();
  for (const r of filas) { const k = r.f.slice(0, c.p === 'anio' ? 7 : 10), g = grupos.get(k); if (g) g.push(r); else grupos.set(k, [r]); }
  const agrupar = (l: typeof filas) => {
    const o2 = new Map<string, { nombre: string; total: number; pacs: Set<number>; bancos: Map<string, { nombre: string; total: number; pacs: Set<number> }> }>();
    for (const r of l) {
      const m = o2.get(r.metodo) ?? { nombre: r.metodo, total: 0, pacs: new Set(), bancos: new Map() };
      m.total += r.monto; m.pacs.add(r.pac);
      if (r.banco) { const b = m.bancos.get(r.banco) ?? { nombre: r.banco, total: 0, pacs: new Set() }; b.total += r.monto; b.pacs.add(r.pac); m.bancos.set(r.banco, b); }
      o2.set(r.metodo, m);
    }
    return [...o2.values()].sort((a, b) => b.total - a.total).map((m) => ({ ...m, pac: m.pacs.size, bancos: [...m.bancos.values()].sort((a, b) => b.total - a.total).map((b) => ({ ...b, pac: b.pacs.size })) }));
  };
  const bloque = (m: ReturnType<typeof agrupar>[number], cls: string) => (montos
    ? `<div class="rc-row ${cls}"><span>${e(m.nombre)} (${e(pacTxt(m.pac))})</span><span>${rd(m.total)}</span></div>`
    : `<div class="rc-row ${cls}"><span>${e(m.nombre)}</span><span>${e(pacTxt(m.pac))}</span></div>`)
    + m.bancos.map((b) => (montos ? `<div class="rc-row rc-bk"><span>&gt; ${e(b.nombre)} (${e(pacTxt(b.pac))})</span><span>${rd(b.total)}</span></div>`
      : `<div class="rc-row rc-bk"><span>&gt; ${e(b.nombre)}</span><span>${e(pacTxt(b.pac))}</span></div>`)).join('');
  let h = `<div class="rc">${filaLogo(imgLogo(logo, o.formato === 'ticket' ? 'tickets' : 'facturas', o.formato === 'carta' ? 'carta' : o.formato === 'media' ? 'media' : p.ancho === 58 ? 't58' : 't80'), '0 0 2mm')}<div class="rc-c"><div class="rc-clinica">${e(p.clinica)}</div>
${p.rnc ? `<div class="rc-small">RNC ${e(p.rnc)}</div>` : ''}${p.direccion ? `<div class="rc-small">${e(p.direccion)}</div>` : ''}${p.telefono ? `<div class="rc-small">Tel. ${e(p.telefono)}</div>` : ''}</div>
<hr class="rc-hr"><div class="rc-c rc-tit">${e(c.titulo)}</div><div class="rc-c">${e(c.etiqueta)}</div>
${c.filtros.length ? `<div class="rc-c rc-small">Solo: ${e(c.filtros.join(' · '))}</div>` : ''}${!c.nombres ? '<div class="rc-c rc-small">Sin nombres de pacientes</div>' : ''}
${c.n !== c.nTodos ? `<div class="rc-c rc-small rc-sel">Selección manual: ${c.n} de ${c.nTodos} ${c.nTodos === 1 ? 'cobro' : 'cobros'}</div>` : ''}
<div class="rc-c rc-small">${e(numero)} · ${e(fecha)}${c.quien ? ` · ${e(c.quien)}` : ''}</div><hr class="rc-hr">`;
  if (!filas.length) h += `<div class="rc-vacio">${c.n !== c.nTodos ? 'No elegiste ningún cobro de este período.' : 'No hay cobros en este período.'}</div>`;
  else {
    if (o.detalle && c.nombres) {
      h += '<div class="rc-det">';
      for (const [k, l] of grupos) {
        h += '<div class="rc-gb">';
        if (grupos.size > 1 || c.p !== 'dia') h += `<div class="rc-g"><span>${e(grupo(k))} (${l.length})</span>${montos ? `<span>${rd(l.reduce((a, x) => a + x.monto, 0))}</span>` : ''}</div>`;
        for (const r of l) h += `<div class="rc-p"><div class="rc-pn">${e(r.nombre)}</div><div class="rc-row rc-pm"><span>${e(r.metodo)}</span>${montos ? `<span>${rd(r.monto)}</span>` : ''}</div>${r.banco ? `<div class="rc-pb">&gt; ${e(r.banco)}</div>` : ''}</div>`;
        h += '</div>';
      }
      h += '</div><hr class="rc-hr">';
    } else if (o.detalle && (grupos.size > 1 || c.p !== 'dia')) {
      h += '<div class="rc-det">';
      for (const [k, l] of grupos) h += `<div class="rc-gb"><div class="rc-g"><span>${e(grupo(k))} (${e(pacTxt(new Set(l.map((x) => x.pac)).size))})</span>${montos ? `<span>${rd(l.reduce((a, x) => a + x.monto, 0))}</span>` : ''}</div>${agrupar(l).map((m) => bloque(m, 'rc-pm')).join('')}</div>`;
      h += '</div><hr class="rc-hr">';
    }
    if (c.porMes || c.p === 'anio') {
      const cols = p.ancho === 58 ? 8 : 12, max = Math.max(1, ...c.serie.map((s) => s.total));
      h += '<div class="rc-c rc-tit">POR MES</div>' + c.serie.map((s) => { const n = Math.round((s.total / max) * cols);
        return `<div class="rc-row"><span>${e(cap(MESES[Number(s.k.slice(5, 7)) - 1]!.slice(0, 3)))} <span class="rc-bar">${'█'.repeat(n)}${'·'.repeat(cols - n)}</span></span><span>${s.total > 0 ? `RD$ ${Math.round(s.total).toLocaleString('es-DO')}` : '—'}</span></div>`; }).join('') + '<hr class="rc-hr">';
    }
    h += '<div class="rc-c rc-tit">POR MÉTODO DE PAGO</div>';
    h += c.nombres ? c.metodos.map((m) => `<div class="rc-row rc-mt"><span>${e(m.nombre)} (${m.n})</span><span>${rd(m.total)}</span></div>`
      + m.bancos.map((b) => `<div class="rc-row rc-bk"><span>&gt; ${e(b.nombre)} (${b.n})</span><span>${rd(b.total)}</span></div>`).join('')).join('') : agrupar(filas).map((m) => bloque(m, 'rc-mt')).join('');
    h += `<hr class="rc-hr rc-hr--2">${!c.nombres ? `<div class="rc-row"><span>Pacientes</span><span>${c.pacientes}</span></div>` : ''}<div class="rc-row"><span>Cobros</span><span>${filas.length}</span></div>`
      + (c.nombres || montos ? `<div class="rc-row rc-total"><span>TOTAL</span><span>${rd(c.total)}</span></div>` : '')
      // flu-1 / H7: lo completado sin cobrar va aparte, no suma al total
      + (c.porCobrar?.n ? `<div class="rc-row rc-small"><span>Por cobrar (${c.porCobrar.n}, no suma)</span><span>${c.nombres || montos ? rd(c.porCobrar.total) : ''}</span></div>` : '');
    // ag-2 / H10: con selección manual el papel es PARCIAL y no lleva el sello «VALIDADO»
    if (c.n !== c.nTodos) h += `<div class="rc-c rc-tit">PARCIAL · ${c.n} de ${c.nTodos} cobros</div>`;
    // ag-2e / H15: con turnos de caja abiertos todavía puede cambiar: PRELIMINAR y sin el sello
    else if (c.abiertos) h += `<div class="rc-c rc-tit">PRELIMINAR · ${c.abiertos} ${c.abiertos === 1 ? 'turno de caja abierto' : 'turnos de caja abiertos'}</div>`;
    else if (sello) h += `<div class="rc-sello${sello === 'cae' ? ' is-cae' : ''}"><span class="rc-sello__s"><span class="rc-sello__ok">✓</span>VALIDADO</span>`
      + `<span class="rc-sello__f">${e(fecha)}${c.quien ? ` · ${e(c.quien)}` : ''}</span></div>`;
  }
  return `${h}<div class="rc-pie">Cuenta lo cobrado en la Agenda, Ventas y el POS; lo anulado resta el día que se anuló y lo completado sin cobrar va aparte («Por cobrar»).<br>Cierre informativo: no es un comprobante fiscal.</div>
<div class="rc-acc"><button type="button" data-accion="imprimir">Imprimir</button></div></div>`;
}

/** El documento completo: vista previa (al tamaño del papel), «Abrir» y la impresión usan exactamente el mismo. */
// En la vista previa: el papel se ajusta al marco (sin barra horizontal en el ticket de 80 mm) y la barra vertical es fina
const PANTALLA = '@media screen{html,body{overflow-x:hidden}.rc-acc{display:none}html{scrollbar-width:thin;scrollbar-color:rgba(0,0,0,.18) transparent}::-webkit-scrollbar{width:6px;height:0}::-webkit-scrollbar-thumb{background:rgba(0,0,0,.18);border-radius:6px}}';
export const documentoCierre = (c: Cierre, o: OpcCierre, alAbrir = false, pantalla = false, sello: false | 'quieto' | 'cae' = false) =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>C-${c.desde.replace(/-/g, '')} · ${e(c.titulo)} — ${e(c.papel.clinica)}</title>
<style>${cssCierre(o, c.papel.ancho)}${alAbrir ? '@media screen{body{background:#e5e7eb;padding:16px 0}.rc{background:#fff;box-shadow:0 10px 30px -12px rgba(0,0,0,.35)}}' : ''}${pantalla ? PANTALLA : ''}</style></head><body>${cuerpoCierre(c, o, sello)}</body></html>`;

/** Opciones del recibo de ESTE navegador (como el CRM): el panel las guarda y las usan la impresión directa y la automática. */
const LLAVE = 'ag-cierre-fmt';
export function opcGuardadas(): OpcCierre {
  try { const o = JSON.parse(localStorage.getItem(LLAVE) ?? '{}') as Partial<OpcCierre>; return { formato: o.formato ?? 'ticket', montos: o.montos ?? true, detalle: o.detalle ?? true }; }
  catch { return { formato: 'ticket', montos: true, detalle: true }; }
}
export function guardarOpc(o: OpcCierre) { try { localStorage.setItem(LLAVE, JSON.stringify(o)); } catch { /* sin almacenamiento */ } }
