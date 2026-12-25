/**
 * doc-5: el ÚNICO dibujante de los correos al paciente. Lo usan la vista previa de Plantillas › Correos y el envío real
 * de la API, así lo que se ve es lo que llega. HTML con tablas y estilos en línea (Gmail, Outlook y Apple Mail), en
 * claro siempre: el botón es sólido con letra blanca y el logo va sobre fondo blanco, así se ven bien aunque el cliente
 * de correo lo oscurezca (G6). Todo texto y todo Dato se escapan: la plantilla nunca lleva HTML.
 */
import type { Bloque, EnLinea, Marcas } from './documento-bloques.js';
import type { CorreoPlantilla, DefCorreo, MarcaCorreo } from './correo-plantillas.js';

export type DatosCorreo = Record<string, string | null | undefined>;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const ENLACES = new Set(['envio.enlace', 'envio.validar']);
const esUrl = (v: string) => /^https?:\/\/[^\s"<>]+$/i.test(v);

/* ── Texto plano (asunto, WhatsApp, SMS y la parte de texto del correo) ─────────────────────────── */
const lineaTexto = (xs: EnLinea[], d: DatosCorreo) => xs.map((x) => (x.t === 'texto' ? x.v : x.t === 'dato' ? (d[x.campo] ?? '') : x.t === 'linea' ? '\n' : '')).join('');
function bloqueTexto(b: Bloque, d: DatosCorreo): string {
  if (b.tipo === 'parrafo' || b.tipo === 'titulo') return lineaTexto(b.contenido, d);
  if (b.tipo === 'lista') return b.items.map((it, i) => `${b.ordenada ? `${i + 1}.` : '•'} ${it.map((x) => bloqueTexto(x, d)).join(' ')}`).join('\n');
  return '';
}
/** Bloques → texto plano; los párrafos se separan con una línea en blanco. */
export const correoTexto = (bs: Bloque[], d: DatosCorreo) => bs.map((b) => bloqueTexto(b, d).trim()).filter(Boolean).join('\n\n');
/** El asunto va en una sola línea. */
export const asuntoTexto = (bs: Bloque[], d: DatosCorreo) => correoTexto(bs, d).replace(/\s+/g, ' ').trim().slice(0, 200);

/* ── HTML ─────────────────────────────────────────────────────────────────────────────────────── */
function conMarcas(html: string, m?: Marcas) {
  if (!m) return html;
  let s = html;
  if (m.s) s = `<s>${s}</s>`;
  if (m.u) s = `<u>${s}</u>`;
  if (m.i) s = `<em>${s}</em>`;
  if (m.b) s = `<strong>${s}</strong>`;
  const estilo = [m.color ? `color:${m.color}` : '', m.tam ? `font-size:${Math.round(m.tam * 1.333)}px` : ''].filter(Boolean).join(';');
  return estilo ? `<span style="${estilo}">${s}</span>` : s;
}
function lineaHtml(xs: EnLinea[], d: DatosCorreo, acento: string) {
  return xs.map((x) => {
    if (x.t === 'linea') return '<br>';
    if (x.t === 'texto') return conMarcas(esc(x.v), x.m);
    if (x.t !== 'dato') return '';
    const v = d[x.campo] ?? '';
    const h = ENLACES.has(x.campo) && esUrl(v) ? `<a href="${esc(v)}" style="color:${acento};word-break:break-all">${esc(v)}</a>` : esc(v).replace(/\n/g, '<br>');
    return conMarcas(h, x.m);
  }).join('');
}
const ALIN = { izq: 'left', centro: 'center', der: 'right', just: 'justify' } as const;
const TAM_TITULO = { 1: 22, 2: 18, 3: 16 } as const;
function bloqueHtml(b: Bloque, d: DatosCorreo, acento: string): string {
  const al = 'alin' in b && b.alin ? `text-align:${ALIN[b.alin]};` : '';
  if (b.tipo === 'parrafo') return `<p style="margin:0 0 14px;line-height:1.6;${al}">${lineaHtml(b.contenido, d, acento) || '&nbsp;'}</p>`;
  if (b.tipo === 'titulo') return `<p style="margin:0 0 12px;font-weight:700;font-size:${TAM_TITULO[b.nivel]}px;line-height:1.3;color:#0f172a;${al}">${lineaHtml(b.contenido, d, acento)}</p>`;
  if (b.tipo === 'lista') {
    const t = b.ordenada ? 'ol' : 'ul';
    return `<${t} style="margin:0 0 14px;padding-left:22px;line-height:1.6">${b.items.map((it) => `<li>${it.map((x) => bloqueHtml(x, d, acento).replace(/margin:0 0 14px;/, 'margin:0;')).join('')}</li>`).join('')}</${t}>`;
  }
  if (b.tipo === 'linea') return '<hr style="border:0;border-top:1px solid #e2e8f0;margin:16px 0">';
  if (b.tipo === 'espacio') return `<div style="height:${Math.min(40, Math.max(4, Math.round(b.alto)))}px;line-height:1px;font-size:1px">&nbsp;</div>`;
  return '';
}

/** `anexo`: lo fijo que el módulo agrega debajo del mensaje (doc-5c: los enlaces de PACS). Su HTML llega ya escapado. */
export interface OpcionesCorreo { marca: MarcaCorreo; acento?: string; anexo?: { html: string; texto: string } }
export interface CorreoDibujado { asunto: string; html: string; texto: string; whatsapp: string; sms: string }

/** Dibuja el correo completo con sus datos: asunto, HTML, texto, WhatsApp y SMS. */
export function dibujarCorreo(def: DefCorreo, c: CorreoPlantilla, d: DatosCorreo, o: OpcionesCorreo): CorreoDibujado {
  const acento = /^#[0-9a-f]{6}$/i.test(o.acento ?? '') ? o.acento! : '#0f766e';
  const m = o.marca, url = def.boton ? d[def.boton.enlace] ?? '' : '', btn = def.boton?.texto ?? '';
  const cuerpo = c.cuerpo.map((b) => bloqueHtml(b, d, acento)).join('');
  const boton = c.boton && btn && esUrl(url)
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px auto 4px"><tr><td style="border-radius:999px;background:${acento}">
<a href="${esc(url)}" style="display:inline-block;padding:13px 26px;border-radius:999px;background:${acento};color:#ffffff;font:700 15px Arial,Helvetica,sans-serif;text-decoration:none">${esc(btn)}</a></td></tr></table>` : '';
  const logo = m.logo && esUrl(m.logo)
    ? `<td style="padding:0 12px 0 0;vertical-align:middle"><img src="${esc(m.logo)}" alt="" width="44" height="44" style="display:block;width:44px;height:44px;object-fit:contain;border-radius:10px;background:#ffffff;border:1px solid #e2e8f0"></td>` : '';
  const pie = [m.clinica, m.telefono, m.direccion].filter(Boolean).map(esc).join(' · ');
  const texto = correoTexto(c.cuerpo, d) + (o.anexo ? `\n\n${o.anexo.texto}` : '') + (c.boton && btn && esUrl(url) ? `\n\n${btn}: ${url}` : '');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(asuntoTexto(c.asunto, d))}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${logo}<td style="vertical-align:middle;font:700 16px Arial,Helvetica,sans-serif;color:#0f172a">${esc(m.clinica)}</td></tr></table></td></tr>
<tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px 24px;font-size:15px;color:#334155">
<div style="height:4px;width:48px;border-radius:2px;background:${acento};margin:0 0 20px"></div>${cuerpo}${o.anexo?.html ?? ''}${boton}</td></tr>
<tr><td style="padding:16px 8px 0;font-size:12px;line-height:1.5;color:#64748b;text-align:center">${pie}<br>Correo enviado automáticamente. Por favor no responda a esta dirección.</td></tr>
</table></td></tr></table></body></html>`;
  return { asunto: asuntoTexto(c.asunto, d), html, texto, whatsapp: def.whatsapp === false ? '' : correoTexto(c.whatsapp, d), sms: def.sms ? correoTexto(c.sms, d) : '' };
}
