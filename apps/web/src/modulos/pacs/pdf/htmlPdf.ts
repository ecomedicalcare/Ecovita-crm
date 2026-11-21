/**
 * HTML del editor listo para el PDF (pacs_html_pdf del CRM): el texto ya llega limpio de la API; aquí se pasan las
 * listas de Quill 2 (todas <ol> con data-list) a <ul>/<ol> reales —partiendo los tramos mezclados—, las clases de Quill a
 * estilo en línea (alineación, fuente, sangría de 8 mm) y a las celdas sin estilo propio el borde y relleno del editor.
 */
const FUENTE: Record<string, string> = { 'ql-font-sans-serif': 'font-family:Arial,sans-serif', 'ql-font-serif': 'font-family:Georgia,serif', 'ql-font-monospace': 'font-family:monospace',
  'ql-font-arial': 'font-family:Arial,sans-serif', 'ql-font-calibri': 'font-family:Calibri,Carlito,Arial,sans-serif', 'ql-font-times-new-roman': 'font-family:"Times New Roman",serif' };
const ALINEA: Record<string, string> = { 'ql-align-center': 'text-align:center', 'ql-align-right': 'text-align:right', 'ql-align-justify': 'text-align:justify' };
const tiene = (st: string, p: string) => new RegExp(`(^|;)\\s*${p}\\s*:`, 'i').test(st);
const sumar = (el: Element, decl: Record<string, string>) => {
  const st = (el.getAttribute('style') ?? '').trim().replace(/;$/, ''), extra = Object.entries(decl).filter(([p]) => !tiene(st, p)).map(([p, v]) => `${p}:${v}`);
  if (extra.length) el.setAttribute('style', [st, ...extra].filter(Boolean).join(';'));
};

export const tieneTexto = (h: string) => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '' || /<table/i.test(h);

export function htmlPdf(html: string): string {
  if (!html.trim()) return '';
  const t = document.createElement('template');
  t.innerHTML = html;
  const r = t.content;
  for (const ol of [...r.querySelectorAll('ol')]) {
    const tramos: { tipo: 'ul' | 'ol'; li: Element[] }[] = [];
    for (const li of [...ol.children].filter((c) => c.tagName === 'LI')) {
      const tipo = li.getAttribute('data-list') === 'bullet' ? 'ul' : 'ol', ult = tramos[tramos.length - 1];
      if (ult?.tipo === tipo) ult.li.push(li); else tramos.push({ tipo, li: [li] });
    }
    for (const tr of tramos) { const l = document.createElement(tr.tipo); tr.li.forEach((x) => l.appendChild(x)); ol.before(l); }
    ol.remove();
  }
  for (const el of [...r.querySelectorAll('[class]')]) {
    const extra: string[] = [];
    for (const c of el.className.split(/\s+/)) {
      if (FUENTE[c]) extra.push(FUENTE[c]); else if (ALINEA[c]) extra.push(ALINEA[c]);
      else { const m = /^ql-indent-(\d)$/.exec(c); if (m) extra.push(`margin-left:${Number(m[1]) * 8}mm`); }
    }
    el.removeAttribute('class');
    if (extra.length) el.setAttribute('style', [(el.getAttribute('style') ?? '').replace(/;$/, ''), ...extra].filter(Boolean).join(';'));
  }
  r.querySelectorAll('li[data-list]').forEach((li) => li.removeAttribute('data-list'));
  r.querySelectorAll('[data-row], [data-cell]').forEach((x) => { x.removeAttribute('data-row'); x.removeAttribute('data-cell'); });
  r.querySelectorAll('table').forEach((tb) => sumar(tb, { 'border-collapse': 'collapse', width: '100%' }));
  r.querySelectorAll('td, th').forEach((c) => { sumar(c, { border: '0.5pt solid #64748b', padding: '3px 6px', 'vertical-align': 'top' }); c.querySelectorAll('p').forEach((p) => sumar(p, { margin: '0' })); });
  r.querySelectorAll('colgroup').forEach((x) => x.remove());
  return t.innerHTML;
}
