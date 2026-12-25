/**
 * inf-2 (plan-informe-pacs §A4): el HTML que guardó Quill (informes, versiones y plantillas de antes) pasado a HTML que
 * TipTap entiende, sin perder formato. Quill 2 guarda todas las listas como <ol> con `data-list` en cada <li> y el
 * formato como clases (ql-align-*, ql-font-*, ql-size-*, ql-indent-*); aquí pasan a listas reales y a estilo en línea.
 * La sangría queda como `ql-indent-N`, que es como la sigue guardando la hoja (la API y el PDF ya la entienden).
 */
export const FUENTES_HOJA: Record<string, string> = {
  'sans-serif': 'Arial, sans-serif', serif: 'Georgia, serif', monospace: 'monospace', arial: 'Arial, sans-serif',
  calibri: 'Calibri, Carlito, Arial, sans-serif', 'times-new-roman': 'Times New Roman, serif',
};
const ALINEA: Record<string, string> = { 'ql-align-center': 'center', 'ql-align-right': 'right', 'ql-align-justify': 'justify' };

const sumarEstilo = (el: Element, decl: string) => {
  const st = (el.getAttribute('style') ?? '').trim().replace(/;$/, '');
  el.setAttribute('style', [st, decl].filter(Boolean).join('; '));
};

/** Parte cada <ol> de Quill en tramos <ul>/<ol> según el `data-list` de sus <li>. */
function listasReales(r: DocumentFragment) {
  for (const ol of [...r.querySelectorAll('ol')]) {
    const lis = [...ol.children].filter((c) => c.tagName === 'LI');
    if (!lis.some((li) => li.hasAttribute('data-list'))) continue;
    const tramos: { tipo: 'ul' | 'ol'; li: Element[] }[] = [];
    for (const li of lis) {
      const tipo = li.getAttribute('data-list') === 'bullet' ? 'ul' : 'ol', ult = tramos[tramos.length - 1];
      li.removeAttribute('data-list');
      if (ult?.tipo === tipo) ult.li.push(li); else tramos.push({ tipo, li: [li] });
    }
    for (const t of tramos) { const l = document.createElement(t.tipo); t.li.forEach((x) => l.appendChild(x)); ol.before(l); }
    ol.remove();
  }
}

/** Clases de Quill → estilo en línea (fuente, tamaño, alineación); la sangría se conserva como clase. */
function clasesAEstilo(r: DocumentFragment) {
  for (const el of [...r.querySelectorAll('[class]')]) {
    const quedan: string[] = [];
    for (const c of el.className.split(/\s+/).filter(Boolean)) {
      const fuente = /^ql-font-(.+)$/.exec(c)?.[1], tam = /^ql-size-(\d{1,2}(?:\.\d)?pt)$/.exec(c)?.[1];
      if (fuente && FUENTES_HOJA[fuente]) sumarEstilo(el, `font-family: ${FUENTES_HOJA[fuente]}`);
      else if (tam) sumarEstilo(el, `font-size: ${tam}`);
      else if (ALINEA[c]) sumarEstilo(el, `text-align: ${ALINEA[c]}`);
      else if (/^ql-indent-\d$/.test(c)) quedan.push(c);
    }
    if (quedan.length) el.className = quedan.join(' '); else el.removeAttribute('class');
  }
}

export function deQuill(html: string): string {
  const h = String(html ?? '');
  if (!/class="ql-|data-list=|<temporary|ql-ui/.test(h)) return h;
  const t = document.createElement('template');
  t.innerHTML = h;
  const r = t.content;
  r.querySelectorAll('.ql-ui, temporary, .ql-table-temporary').forEach((n) => n.remove());
  listasReales(r);
  clasesAEstilo(r);
  r.querySelectorAll('[data-row], [data-cell]').forEach((x) => { x.removeAttribute('data-row'); x.removeAttribute('data-cell'); });
  return t.innerHTML;
}
