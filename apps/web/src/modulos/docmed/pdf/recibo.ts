import qrcode from 'qrcode-generator';
import { esTicketOmitido, type OrigenTicket, type TicketAcceso, type TicketOmitido } from '@ecovita/shared';
import { ErrorApi, api } from '@/lib/api';
import { urlArchivo } from '@/lib/archivos';
import { confirmar, toast } from '@/kit';
import { escribirDoc } from '@/lib/ventanaDoc';
import { filaLogo, imgLogo } from '@/lib/logoDoc';
import { svgCode128 } from '@/lib/codigoBarras';

/**
 * Ticket de acceso de la visita (qr-2a, V5, Carlos, 18-dic-2026; antes «Recibo QR»): comprobante para impresora térmica
 * de 80 o 58 mm (Plantillas › Ticket de acceso), timbrado con el centro y el paciente, con los documentos de la visita,
 * el QR al portal del paciente, la clave y cómo entrar. Si hay estudio de imágenes lleva su número en código de barras.
 * NO es de pago. Cada impresión trae una clave nueva.
 */
const ESTADO: Record<string, string> = { listo: '', proceso: 'En proceso', anulado: 'Anulado' };
const h = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const dmy = (f: string) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '—');
const ahora = () => new Date().toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).replace(',', '');

export function reciboHtml(d: TicketAcceso, auto: boolean, demo = false) {
  const ancho = d.cfg.papel, g = ancho === 80, p = d.paciente, c = d.centro, a = d.acceso;
  const q = qrcode(0, 'M'); q.addData(d.qr); q.make();
  const qr = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  const logo = c.logo ? urlArchivo(c.logo) : null, sello = c.sello ? urlArchivo(c.sello) : null;
  const css = `@page { size: ${ancho}mm auto; margin: 0; } * { box-sizing: border-box; } html, body { margin: 0; padding: 0; background: #e5e7eb; }
body { font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.tk { position: relative; width: ${ancho - (g ? 8 : 6)}mm; margin: 6mm auto 0; padding: 3mm 2mm 4mm; background: #fff; text-align: center; box-shadow: 0 2px 10px rgba(0,0,0,.15); overflow: hidden; }
.tk::before, .tk::after { content: ''; position: absolute; left: 0; right: 0; height: 3mm; background: radial-gradient(circle at 50% 0, #e5e7eb 1.2mm, transparent 1.3mm) 0 0 / 3mm 3mm repeat-x; }
.tk::before { top: -1.5mm; transform: rotate(180deg); } .tk::after { bottom: -1.5mm; }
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
.timbre { margin: 2mm auto 0; width: ${g ? 23 : 18}mm; height: ${g ? 23 : 18}mm; border: 1.8px double #000; border-radius: 50%; transform: rotate(-16deg);
  display: grid; place-items: center; text-align: center; font-size: ${g ? '6.5px' : '5.5px'}; font-weight: 900; line-height: 1.15; letter-spacing: .06em; text-transform: uppercase; opacity: .55; padding: 1.5mm; }
.timbre img { width: 100%; height: 100%; object-fit: contain; filter: grayscale(1); }
.pie { margin-top: 1.5mm; font-size: ${g ? '11px' : '9.5px'}; font-weight: 700; } .imp { margin-top: 1mm; font-size: ${g ? '9px' : '8px'}; color: #222; }
.demo { margin-top: 2mm; font-size: 9px; color: #555; }
.clave { margin-top: 1mm; font-size: ${g ? '9.5px' : '8.5px'}; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.como { margin-top: 1.2mm; font-size: ${g ? '10px' : '8.8px'}; line-height: 1.35; overflow-wrap: anywhere; }
.bar { margin: 1.5mm auto 0; width: 100%; height: ${g ? 12 : 10}mm; } .bar svg { width: 100%; height: 100%; display: block; }
.barn { font: 700 ${g ? '10px' : '9px'} 'Courier New', monospace; letter-spacing: .1em; }
.grp em { font-style: normal; font-weight: 700; }
.acc { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin: 24px auto 32px; padding: 0 16px; }
.acc a, .acc button { display: inline-flex; align-items: center; font: 600 14px Arial, sans-serif; padding: 8px 16px; border-radius: 999px; border: 1px solid #2563eb; background: #2563eb; color: #fff; cursor: pointer; text-decoration: none; }
.acc a { background: transparent; color: #15803d; border-color: #15803d; } .acc button.sec { background: transparent; color: #475569; border-color: #475569; }
@media (pointer: coarse) { .acc a, .acc button { min-height: 48px; } }
@media print { html, body { background: #fff; } .tk { margin: 0 auto; box-shadow: none; padding-top: 1mm; } .tk::before, .tk::after, .acc, .demo { display: none !important; } }`;
  const wa = a.whatsapp && !demo ? `https://wa.me/${(a.whatsapp.telefono.replace(/\D/g, '').length === 10 ? '1' : '') + a.whatsapp.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(a.whatsapp.texto)}` : '';
  const fila = (a: string, b: string) => `<tr><td>${h(a)}</td><td>${b}</td></tr>`;
  const cuerpo = `<div class="tk">
${filaLogo(imgLogo(logo, 'tickets', g ? 't80' : 't58'), '1mm 0 1.5mm')}<div class="cen">${h(c.nombre || 'Ecognia')}</div>
${c.especialidad ? `<div class="sub">${h(c.especialidad)}</div>` : ''}${c.rnc ? `<div class="sub">RNC ${h(c.rnc)}</div>` : ''}${c.direccion ? `<div class="sub">${h(c.direccion)}</div>` : ''}${c.telefono ? `<div class="sub">Tel. ${h(c.telefono)}</div>` : ''}
<hr><div class="tit">${h(d.cfg.titulo)}</div><div class="nopago">No es comprobante de pago</div>
${d.cfg.sello ? `<div class="timbre" aria-hidden="true">${sello ? `<img src="${h(sello)}" alt="">` : `<span>${h((c.nombre || 'Ecognia').slice(0, 22))}<br>★ ${dmy(new Date().toISOString().slice(0, 10))} ★<br>Documento verificable</span>`}</div>` : ''}
<hr><div class="nom">${h(p.nombre)}</div><table class="tb">
${d.cfg.cedula && p.doc[1] !== '—' ? fila(p.doc[0], h(p.doc[1])) : ''}${d.cfg.edad && p.edad != null ? fila('Edad', `${p.edad} año${p.edad === 1 ? '' : 's'}${p.menor ? ' · menor' : ''}`) : ''}
${p.tutor ? fila('Tutor', `${h(p.tutor.nombre)}${p.tutor.parentesco ? ` (${h(p.tutor.parentesco.toLowerCase())})` : ''}`) : ''}${p.codigo ? fila('Expediente', h(p.codigo)) : ''}</table>
<div class="doc"><b>Visita</b><code>${h(a.visita)}</code></div>
<table class="tb">${fila('Fecha', dmy(d.fecha))}${fila('Clave válida hasta', dmy(d.vence))}${d.cfg.medico && d.medico ? fila('Médico', h(d.medico)) : ''}</table>
${d.cfg.docs ? `<div class="grp"><b>Documentos de la visita</b>${a.docs.length ? a.docs.map((x) => `<div><span>${h(x.titulo)}${ESTADO[x.estado] ? ` · <em>${ESTADO[x.estado]}</em>` : ''}</span><span>${h(x.numero)}</span></div>`).join('') : '<div><span>Aparecerán en el portal cuando estén listos.</span></div>'}</div>` : ''}
${a.barras ? `<div class="bar">${svgCode128(a.barras)}</div><div class="barn">${h(a.barras)}</div>` : ''}
<hr>${d.cfg.mensaje ? `<div class="msg">${h(d.cfg.mensaje)}</div>` : ''}<div class="qr">${qr}</div><div class="clave">Clave de acceso</div><div class="cod">${h(a.clave)}</div>
<div class="como">¿Sin cámara? Entre a <b>${h(a.portal.replace(/^https?:\/\//, ''))}</b> con su número de visita, la clave y su fecha de nacimiento.</div>
<hr>${d.cfg.pie ? `<div class="pie">${h(d.cfg.pie)}</div>` : ''}<div class="imp">Impreso el ${h(ahora())}${d.usuario ? ` · ${h(d.usuario)}` : ''}</div>
${demo ? `<div class="demo">Ticket de muestra · papel de ${ancho} mm</div>` : ''}</div>
${auto ? '' : `<div class="acc"><button type="button" data-accion="imprimir">Imprimir</button>${wa ? `<a href="${h(wa)}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>` : ''}${demo ? '' : '<button type="button" class="sec" data-accion="cerrar">Cerrar</button>'}</div>`}`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex, nofollow">
<title>Ticket de acceso · ${h(a.visita)}</title><style>${css}</style></head><body>${cuerpo}
</body></html>`;
}

/**
 * Imprime el ticket de acceso de la visita del documento, la cita o la factura (cada vez con una clave nueva). qr-3: si la
 * visita ya tiene ticket, pregunta antes, porque el que tiene el paciente deja de servir.
 */
export async function abrirTicket(origen: OrigenTicket, id: number, imprimir = false, reimprimir = false) {
  const v = window.open('', '_blank');
  if (!v) return toast('warn', 'El navegador bloqueó la ventana: permita las ventanas emergentes para ver el ticket.');
  v.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el ticket…</p>');
  try {
    const d = await api<TicketAcceso>('/api/visitas/ticket', { method: 'POST', body: JSON.stringify({ origen, id, reimprimir }), cache: 'no-store' });
    escribirDoc(v, reciboHtml(d, imprimir), { imprimir });
  } catch (e) {
    if (e instanceof ErrorApi && e.codigo === 'ya_impreso') {
      v.close();
      const ok = await confirmar({ title: '¿Reimprimir el ticket del portal?', text: `${e.message} Hágalo solo si el paciente lo perdió.`, confirmButtonText: 'Reimprimir con clave nueva', icon: 'warning' });
      if (ok.isConfirmed) await abrirTicket(origen, id, imprimir, true);
      return;
    }
    v.document.open();
    v.document.write(`<div style="max-width:90mm;margin:10mm auto;padding:5mm;background:#fff;border-radius:3mm;font:14px Arial;text-align:center"><b>No se puede imprimir el ticket</b><br><br>${h(e instanceof Error ? e.message : 'Error')}</div>`);
    v.document.close();
  }
}

/**
 * qr-3 (Carlos 23-dic-2026, «Siempre, junto con la factura»): al cobrar, el ticket del portal sale solo, directo a la
 * impresora, si la factura lleva algo clínico y el paciente todavía no tiene su ticket de hoy. Nunca frena el cobro.
 */
export async function ticketAlCobrar(origen: 'cita' | 'factura', id: number) {
  try {
    const r = await api<TicketAcceso | TicketOmitido>('/api/visitas/ticket', { method: 'POST', body: JSON.stringify({ origen, id, auto: true }), cache: 'no-store' });
    if (esTicketOmitido(r)) { if (r.omitido === 'ya_impreso') toast('info', r.msg); return; }
    (await import('../../agenda/imprimir')).imprimirDoc(reciboHtml(r, true));
  } catch (e) { toast('warn', `El cobro quedó, pero el ticket del portal no salió: ${e instanceof Error ? e.message : 'error'}. Imprímalo desde la cita o la factura.`); }
}
