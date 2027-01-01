import { Fragment, useMemo, type ReactNode } from 'react';

/**
 * Ronda 2 · La respuesta mientras llega. Todavía no pasó por la limpieza del servidor, así que no se pone como HTML: se lee sin
 * ejecutarla y solo se dibujan párrafos, listas y negritas. La etiqueta o la marca que viene a medias espera a estar completa.
 */
const VALE = { P: 'p', UL: 'ul', OL: 'ol', LI: 'li', STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', H1: 'p', H2: 'p', H3: 'p', H4: 'p' } as const;
function nodos(n: Node): ReactNode {
  return [...n.childNodes].map((h, i) => {
    if (h.nodeType === Node.TEXT_NODE) return h.textContent;
    if (h.nodeName === 'BR') return <br key={i} />;
    if (/^(?:SCRIPT|STYLE|TEMPLATE)$/.test(h.nodeName)) return null;
    const E = VALE[h.nodeName as keyof typeof VALE];
    return E ? <E key={i}>{nodos(h)}</E> : <Fragment key={i}>{nodos(h)}</Fragment>;
  });
}
const limpio = (t: string) => t.replace(/<\/?(?:[a-z][^>]*)?$/i, '').replace(/\[\[[^\]]*\]?$/, '').replace(/\[\[\s*\w+\s*:\s*([^|\]]+?)\s*(?:\|[^\]]*)?\]\]/g, '[$1]').replace(/\[F\d*\]?$/, '');

export function TextoVivo({ texto }: { texto: string }) {
  const html = limpio(texto), cuerpo = useMemo(() => nodos(new DOMParser().parseFromString(html, 'text/html').body), [html]);
  return <div className={html.includes('<') ? 'html-informe' : 'html-informe whitespace-pre-wrap'}>{cuerpo}</div>;
}
