import qrcode from 'qrcode-generator';
import type { ReciboDoc } from '@ecovita/shared';
import { api } from '@/lib/api';
import { urlCrm } from '@/lib/crm';
import { toast } from '@/kit';

/**
 * Recibo QR de la indicación (indicaciones-recibo.php), igual al del CRM: comprobante para impresora térmica de 80 o
 * 58 mm (Configuraciones › Indicación médica › «Recibo QR»), timbrado con el centro, el paciente, el documento y su
 * vigencia, y el QR grande para descargar o verificar. NO es de pago. ?demo da el de muestra para Configuraciones.
 */
const h = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const dmy = (f: string) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '—');
const ahora = () => new Date().toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).replace(',', '');

export function reciboHtml(d: ReciboDoc, auto: boolean, demo = false) {
  const ancho = d.cfg.papel, g = ancho === 80, p = d.paciente, c = d.centro;
  const q = qrcode(0, 'M'); q.addData(d.qr); q.make();
  const qr = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  const logo = c.logo ? urlCrm(c.logo) : null, sello = c.sello ? urlCrm(c.sello) : null;
  const css = `@page { size: ${ancho}mm auto; margin: 0; } * { box-sizing: border-box; } html, body { margin: 0; padding: 0; background: #e5e7eb; }
body { font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.tk { position: relative; width: ${ancho - (g ? 8 : 6)}mm; margin: 6mm auto; padding: 3mm 2mm 4mm; background: #fff; text-align: center; box-shadow: 0 2px 10px rgba(0,0,0,.15); overflow: hidden; }
.tk::before, .tk::after { content: ''; position: absolute; left: 0; right: 0; height: 3mm; background: radial-gradient(circle at 50% 0, #e5e7eb 1.2mm, transparent 1.3mm) 0 0 / 3mm 3mm repeat-x; }
.tk::before { top: -1.5mm; transform: rotate(180deg); } .tk::after { bottom: -1.5mm; }
.lg { display: block; max-width: 62%; max-height: 15mm; margin: 1mm auto 1.5mm; filter: grayscale(1) contrast(1.4); }
.cen { font-size: ${g ? '15px' : '12.5px'}; font-weight: 800; letter-spacing: .02em; text-transform: uppercase; }
.sub { font-size: ${g ? '10.5px' : '9px'}; line-height: 1.35; }
hr { border: 0; border-top: 1.5px dashed #000; margin: 2.3mm 0; }
.tit { font-size: ${g ? '12.5px' : '10.5px'}; font-weight: 900; letter-spacing: .12em; text-transform: uppercase; }
.nopago { display: inline-block; margin-top: 1mm; padding: .4mm 2mm; border: 1px solid #000; border-radius: 99px; font-size: ${g ? '9px' : '8px'}; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.nom { font-size: ${g ? '16px' : '13.5px'}; font-weight: 800; margin-top: 1mm; overflow-wrap: anywhere; line-height: 1.2; }
.tb { width: 100%; border-collapse: collapse; font-size: ${g ? '11.5px' : '9.8px'}; text-align: left; margin-top: 1mm; }
.tb td { padding: .45mm 0; vertical-align: top; } .tb td:last-child { text-align: right; font-weight: 700; overflow-wrap: anywhere; }
.doc { margin-top: 1mm; padding: 1.6mm 1.5mm; border: 1.5px solid #000; border-radius: 1.5mm; }
.doc b { display: block; font-size: ${g ? '12.5px' : '10.5px'}; text-transform: uppercase; letter-spacing: .03em; }
.doc code { font: 800 ${g ? '14px' : '12px'} 'Courier New', monospace; letter-spacing: .04em; }
.grp { margin-top: 1.2mm; font-size: ${g ? '10px' : '8.8px'}; text-align: left; }
.grp div { display: flex; justify-content: space-between; gap: 2mm; padding: .3mm 0; border-bottom: 1px dotted #000; }
.msg { font-size: ${g ? '11px' : '9.5px'}; line-height: 1.3; margin-bottom: 1.5mm; }
.qr { display: grid; place-items: center; margin: 1mm auto 0; width: ${g ? 56 : 42}mm; height: ${g ? 56 : 42}mm; }
.qr svg { width: 100% !important; height: 100% !important; shape-rendering: crispEdges; }
.cod { margin-top: 1.2mm; font: 800 ${g ? '13px' : '11px'} 'Courier New', monospace; letter-spacing: .18em; }
.est { display: inline-block; margin-top: 1mm; font-size: ${g ? '10px' : '9px'}; font-weight: 900; letter-spacing: .2em; }
.timbre { margin: 2mm auto 0; width: ${g ? 23 : 18}mm; height: ${g ? 23 : 18}mm; border: 1.8px double #000; border-radius: 50%; transform: rotate(-16deg);
  display: grid; place-items: center; text-align: center; font-size: ${g ? '6.5px' : '5.5px'}; font-weight: 900; line-height: 1.15; letter-spacing: .06em; text-transform: uppercase; opacity: .55; padding: 1.5mm; }
.timbre img { width: 100%; height: 100%; object-fit: contain; filter: grayscale(1); }
.pie { margin-top: 1.5mm; font-size: ${g ? '11px' : '9.5px'}; font-weight: 700; } .imp { margin-top: 1mm; font-size: ${g ? '9px' : '8px'}; color: #222; }
.demo { margin-top: 2mm; font-size: 9px; color: #555; }
.acc { display: flex; gap: 8px; justify-content: center; margin: 0 auto 8mm; }
.acc button { font: 600 14px Arial, sans-serif; padding: 8px 16px; border-radius: 999px; border: 0; background: #2563eb; color: #fff; cursor: pointer; } .acc button.sec { background: #475569; }
@media print { html, body { background: #fff; } .tk { margin: 0 auto; box-shadow: none; padding-top: 1mm; } .tk::before, .tk::after, .acc, .demo { display: none !important; } }`;
  const fila = (a: string, b: string) => `<tr><td>${h(a)}</td><td>${b}</td></tr>`;
  const cuerpo = `<div class="tk">
${logo ? `<img class="lg" src="${h(logo)}" alt="">` : ''}<div class="cen">${h(c.nombre || 'Ecomedicc')}</div>
${c.especialidad ? `<div class="sub">${h(c.especialidad)}</div>` : ''}${c.rnc ? `<div class="sub">RNC ${h(c.rnc)}</div>` : ''}${c.direccion ? `<div class="sub">${h(c.direccion)}</div>` : ''}${c.telefono ? `<div class="sub">Tel. ${h(c.telefono)}</div>` : ''}
<hr><div class="tit">${h(d.cfg.titulo)}</div><div class="nopago">No es comprobante de pago</div>
${d.cfg.sello ? `<div class="timbre" aria-hidden="true">${sello ? `<img src="${h(sello)}" alt="">` : `<span>${h((c.nombre || 'Ecomedicc').slice(0, 22))}<br>★ ${dmy(new Date().toISOString().slice(0, 10))} ★<br>Documento verificable</span>`}</div>` : ''}
<hr><div class="nom">${h(p.nombre)}</div><table class="tb">
${d.cfg.cedula ? fila(p.doc[0], h(p.doc[1])) : ''}${d.cfg.edad && p.edad != null ? fila('Edad', `${p.edad} año${p.edad === 1 ? '' : 's'}${p.menor ? ' · menor' : ''}`) : ''}
${p.tutor ? fila('Tutor', `${h(p.tutor.nombre)}${p.tutor.parentesco ? ` (${h(p.tutor.parentesco.toLowerCase())})` : ''}`) : ''}${p.codigo ? fila('Expediente', h(p.codigo)) : ''}</table>
<div class="doc"><b>${h(d.titulo)}</b><code>${h(d.numero)}</code></div>
<table class="tb">${fila('Emitida', dmy(d.fecha))}${fila('Válida hasta', dmy(d.vence))}${d.cfg.medico ? fila('Médico', h(d.medico)) : ''}</table>
${d.cfg.docs && d.grupo.length > 1 ? `<div class="grp"><b>Emitidos en la misma consulta</b>${d.grupo.map((x) => `<div><span>${h(x.titulo)}</span><span>${h(x.numero)}</span></div>`).join('')}</div>` : ''}
<hr>${d.cfg.mensaje ? `<div class="msg">${h(d.cfg.mensaje)}</div>` : ''}<div class="qr">${qr}</div><div class="cod">${h(d.codigo)}</div><div class="est">● ${h(d.estado)} ●</div>
<hr>${d.cfg.pie ? `<div class="pie">${h(d.cfg.pie)}</div>` : ''}<div class="imp">Impreso el ${h(ahora())}${d.usuario ? ` · ${h(d.usuario)}` : ''}</div>
${demo ? `<div class="demo">Recibo de muestra · papel de ${ancho} mm</div>` : ''}</div>
${auto ? '' : `<div class="acc"><button type="button" onclick="window.print()">Imprimir</button>${demo ? '' : '<button type="button" class="sec" onclick="window.close()">Cerrar</button>'}</div>`}`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex, nofollow">
<title>Recibo QR · ${h(d.numero)}</title><style>${css}</style></head><body>${cuerpo}
${auto ? '<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},350)})</script>' : ''}</body></html>`;
}

/** Abre el recibo en una pestaña (con `imprimir`, abre el diálogo de impresión solo). */
export async function abrirRecibo(id: number, imprimir = false, demo = false) {
  const v = window.open('', '_blank');
  if (!v) return toast('warn', 'El navegador bloqueó la ventana: permite las ventanas emergentes para ver el recibo.');
  v.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el recibo…</p>');
  try {
    const d = await api<ReciboDoc>(`/api/docmed/recibo?${demo ? 'demo=1' : `id=${id}`}`, { cache: 'no-store' });
    v.document.open(); v.document.write(reciboHtml(d, imprimir, demo)); v.document.close();
  } catch (e) {
    v.document.open();
    v.document.write(`<div style="max-width:90mm;margin:10mm auto;padding:5mm;background:#fff;border-radius:3mm;font:14px Arial;text-align:center"><b>No se puede imprimir el recibo</b><br><br>${h(e instanceof Error ? e.message : 'Error')}</div>`);
    v.document.close();
  }
}
