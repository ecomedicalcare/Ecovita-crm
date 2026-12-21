import sanitizeHtml from 'sanitize-html';
import { leerCampo } from '@ecovita/shared';

/**
 * HTML seguro del informe (pacs_html_seguro del CRM, lista blanca). Lo usan el informe, sus versiones, las plantillas
 * y la IA. Las etiquetas no permitidas conservan su texto (los bloques pasan a <p>); el texto sin etiquetas (informes
 * antiguos) se escapa y sus saltos de línea pasan a <br>. Celdas: bordes, alto, ancho y alineación del cuadro.
 * inf-2: la hoja TipTap guarda la fuente como estilo (font-family, sin comillas ni url).
 * inf-1: los campos para llenar (`<span data-campo>`) pasan solo si su JSON cumple `campoSchema`; si no, queda el texto.
 */
const campoValido: sanitizeHtml.Transformer = (tagName, attribs) => {
  if (attribs['data-campo'] !== undefined && !leerCampo(attribs['data-campo'])) { const { ['data-campo']: _x, ...resto } = attribs; return { tagName, attribs: resto }; }
  return { tagName, attribs };
};
const TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'span', 'table', 'thead', 'tbody',
  'tr', 'td', 'th', 'h1', 'h2', 'h3', 'h4', 'pre', 'code', 'hr', 'colgroup', 'col'];
const SIMPLE = /^(?!.*(url|expression|javascript|@import))[#a-zA-Z0-9 .,%()-]{1,60}$/i;
const MEDIDA = /^\d{1,2}(\.\d{1,2})?(pt|px|mm|em)?$/;
const MARGEN = /^(0|auto|0 auto|0px auto)$/;
const reglas = (props: string[]) => Object.fromEntries(props.map((p) => [p, [SIMPLE]]));
const BASE = { ...reglas(['color', 'background-color', 'font-family', 'font-size', 'text-align', 'font-weight', 'font-style', 'text-decoration']), 'line-height': [MEDIDA], 'margin-top': [MEDIDA], 'margin-bottom': [MEDIDA] };
const CELDA = { ...BASE, ...reglas(['border', 'border-collapse', 'padding', 'width', 'min-width', 'vertical-align', 'height', 'border-color', 'border-style', 'border-width']),
  margin: [MARGEN], 'margin-left': [MARGEN], 'margin-right': [MARGEN] };
const ATR_CELDA = ['class', 'style', 'data-row', 'colspan', 'rowspan'];

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

export function htmlSeguro(v: unknown): string {
  const h = String(v ?? '').trim();
  if (!h || h === '<p><br></p>') return '';
  if (!h.includes('<')) return escapar(h).replace(/\r?\n/g, '<br />\n');
  return sanitizeHtml(h.replace(/<span[^>]*class="[^"]*\bql-ui\b[^"]*"[^>]*>[\s\S]*?<\/span>/g, ''), {
    allowedTags: TAGS,
    allowedAttributes: { '*': ['class', 'style'], span: ['class', 'style', 'data-campo'], li: ['class', 'style', 'data-list'], td: ATR_CELDA, th: ATR_CELDA, tr: ATR_CELDA, table: ['class', 'style'], col: ['width'] },
    allowedClasses: { '*': ['ql-*'] },
    allowedStyles: { '*': BASE, td: CELDA, th: CELDA, tr: CELDA, table: CELDA },
    transformTags: { ...Object.fromEntries(['div', 'section', 'article', 'header', 'footer', 'address'].map((t) => [t, 'p'])), span: campoValido },
    disallowedTagsMode: 'discard',
    nonTextTags: ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'button', 'textarea', 'select', 'noscript', 'template', 'link', 'meta', 'img', 'video', 'audio', 'canvas', 'temporary'],
  }).replace(/\sdata-list="(?!bullet"|ordered"|checked"|unchecked")[^"]*"/g, '')
    .replace(/\s(colspan|rowspan)="(?!(?:[1-9]|1\d|20)")[^"]*"/g, '').replace(/\sdata-row="(?![a-z0-9-]{1,30}")[^"]*"/gi, '')
    .replace(/<col width="(?!\d{1,4}(?:\.\d{1,2})?(?:px)?")[^"]*"/g, '<col').trim();
}

/** pacs_html_tiene_texto: ¿queda texto después de quitar las etiquetas? */
export const tieneTexto = (h: string) => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').trim() !== '';
