import { rutaValidar } from '@ecovita/shared';
import qrcode from 'qrcode-generator';
import type { PdfCert } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { especialidad, etq, h } from './textos';

/** Las piezas del pie del certificado: firmas y sellos, QR de validación y la banda del centro (hoja.ts y doc-2). */
export const urlValidarCert = (t: string) => `${location.origin}${rutaValidar('certificado', t)}`;
const F = 'font-family:Arial,Helvetica,sans-serif; font-size:11px; color:#1e3a8a;';
type Firmante = { nombre: string; apellido: string; sexo: string; especialidad: string; exequatur: string; cmd: string; firma: string | null };

function firmante(t: Firmante, c: PdfCert, extra = '', sub = '') {
  const i = c.idioma, f = t.firma && c.cfg.firma ? urlArchivo(t.firma) : null;
  return `${f ? `<img src="${h(f)}" style="height:${c.cfg.firma_h}mm; width:${c.cfg.firma_w}mm; object-fit:contain; margin-bottom:1px; display:block;" alt="Firma">` : '<div style="height:38px;"></div>'}
<table cellspacing="0" cellpadding="0" style="width:65%; border-collapse:collapse; margin:1px 0 4px 0;"><tr><td style="border-bottom:1.2px solid #1e3a8a; font-size:1px; line-height:1px;">&nbsp;</td></tr></table>
<div style="${F} font-weight:700;">${h(`${t.sexo === 'F' ? 'Dra.' : 'Dr.'} ${t.nombre} ${t.apellido}`.replace(/\s+/g, ' ').trim())}${extra}</div>
${t.especialidad ? `<div style="${F}">${h(etq('especialidad', i))} ${h(especialidad(t.especialidad, i))}</div>` : ''}${sub}
${t.exequatur || t.cmd ? `<div style="${F}">${t.exequatur ? `${h(etq('exequatur', i))} ${h(t.exequatur)}` : ''}${t.exequatur && t.cmd ? ' &nbsp;|&nbsp; ' : ''}${t.cmd ? `${h(etq('cmd', i))} ${h(t.cmd)}` : ''}</div>` : ''}`;
}
const estiloSello = (c: PdfCert) => (c.medico.sello_forma === 'rectangular' ? `width:${c.cfg.sello_w + 6}mm;height:${c.cfg.sello_h + 4}mm;object-fit:contain;`
  : `width:${c.cfg.sello_mm + 6}mm;height:${c.cfg.sello_mm + 6}mm;object-fit:contain;border-radius:50%;`);

/** Firma del médico, su sello y el sello del centro (tres celdas de la fila de firmas). */
export function firmasCeldas(c: PdfCert) {
  const i = c.idioma, m = c.medico, sello = m.sello && c.cfg.sello_medico ? urlArchivo(m.sello) : null, selloC = c.centro.sello ? urlArchivo(c.centro.sello) : null;
  return `<td style="width:46%; vertical-align:bottom; padding-right:8px; padding-bottom:10px; text-align:left;">${firmante(m, c, '', m.subespecialidad ? `<div style="${F}">${h(etq('subespecialidad', i))} ${h(especialidad(m.subespecialidad, i))}</div>` : '')}</td>
<td style="width:14%; vertical-align:bottom; text-align:left; padding:4px 14px 10px 4px;">${sello ? `<img src="${h(sello)}" style="${estiloSello(c)}" alt="Sello médico">` : ''}</td>
<td style="width:14%; vertical-align:bottom; text-align:center; padding:4px 4px 10px;">${selloC ? `<img src="${h(selloC)}" style="width:${c.centro.sello_mm + 6}mm;height:${c.centro.sello_mm + 6}mm;object-fit:contain;border-radius:50%;opacity:.9;" alt="Sello institucional">` : ''}</td>`;
}

/** Fila del co-firmante (vacía si no hay). */
export function cofirmante(c: PdfCert, columnas: number) {
  const cf = c.cofirmante;
  if (!cf) return '';
  return `<tr><td colspan="${columnas}" style="padding-top:4px;border-top:1px dashed #cbd5e1;"><table style="width:100%; border-collapse:collapse;" cellspacing="0" cellpadding="0"><tr>
<td style="width:46%; vertical-align:bottom; padding-right:8px; padding-bottom:6px; text-align:left;">${firmante({ ...cf, firma: cf.firma }, { ...c, cfg: { ...c.cfg, firma: true } }, ` <span style="font-weight:400;font-size:9px;color:#64748b">${h(etq('co_firmante', c.idioma))}</span>`)}</td>
<td style="width:14%; vertical-align:bottom; text-align:left; padding:4px 14px 6px 4px;">${cf.sello ? `<img src="${h(urlArchivo(cf.sello)!)}" style="${estiloSello(c)}" alt="Sello co-firmante">` : ''}</td><td colspan="2"></td></tr></table></td></tr>`;
}

/** Pieza «Firmas y sellos» sola: la fila de firmas y el co-firmante. */
export const firmas = (c: PdfCert) => `<table style="width:100%; border-collapse:collapse;" cellspacing="0" cellpadding="0"><tr>${firmasCeldas(c)}</tr>${cofirmante(c, 3)}</table>`;

/** QR de validación con su leyenda (vacío si el QR está apagado). */
export function qr(c: PdfCert) {
  if (!c.cfg.qr) return '';
  const i = c.idioma, q = qrcode(0, 'M');
  q.addData(urlValidarCert(c.qr_token)); q.make();
  const svg = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }).replace('<svg ', '<svg style="width:90px;height:90px;display:inline-block" ');
  return `${svg}<br><span style="font-family:Arial,Helvetica,sans-serif; font-size:9px; color:#64748b;">${h(etq('escanee_verificar', i))}</span>${c.codigo_corto ? `<br><span style="font-family:Arial,Helvetica,sans-serif; font-size:8px; color:#94a3b8; letter-spacing:1px;">${h(etq('codigo', i))} ${h(c.codigo_corto)}</span>` : ''}`;
}

/** Banda del centro: nombre y dirección (o el pie configurado), fecha de generación, número y paciente. */
export function banda(c: PdfCert) {
  const i = c.idioma, nombre = `${c.paciente.nombre} ${c.paciente.apellido}`.trim();
  const ahora = new Date().toLocaleString('en-US', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  const [fd, hr] = ahora.split(', '); const [mm, dd, yy] = fd!.split('/');
  return `<table style="width:100%; border-collapse:collapse;" cellspacing="0" cellpadding="0"><tr><td style="text-align:left;">
${c.cfg.pie && i === 'es' ? h(c.cfg.pie) : `<b style="color:#1e3a8a;">${h(c.centro.nombre)}</b> &mdash; ${h(c.centro.direccion)}`}<br>${h(etq('documento_generado', i))} ${dd}/${mm}/${yy} ${hr} &mdash; ${h(etq('confidencial', i))}</td>
<td style="text-align:right;">${h(etq('certificado', i))} ${h(c.numero)}<br>${h(etq('paciente', i))} ${h(nombre)}</td></tr></table>`;
}
const BANDA = 'border-top:1.5px solid var(--fr-linea,#0284c7); background:var(--fr-fondo,#f1f5fb); padding:6px 8px 4px 8px; font-family:Arial,Helvetica,sans-serif; font-size:10px; color:#334155; line-height:1.5;';
export const bandaSuelta = (c: PdfCert) => `<div style="${BANDA}">${banda(c)}</div>`;

/** El pie de siempre: firmas, sellos y QR en una fila, el co-firmante y la banda. */
export const pieHtml = (c: PdfCert) => `<table style="width:100%; border-collapse:collapse; border-top:1px solid #cbd5e1; padding-top:8px;" cellspacing="0" cellpadding="0"><tr>
${firmasCeldas(c)}<td style="width:26%; vertical-align:bottom; text-align:center; padding-top:4px; padding-bottom:10px;">${qr(c)}</td></tr>
${cofirmante(c, 4)}<tr><td colspan="4" style="${BANDA}">${banda(c)}</td></tr></table>`;
