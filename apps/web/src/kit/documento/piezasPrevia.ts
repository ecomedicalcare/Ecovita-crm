import { PIEZAS_SISTEMA, type PiezaSistema } from '@ecovita/shared';

/**
 * pl-pacs1: tocar una pieza en la vista previa la elige para su panel «Estilo». El marco sigue sin scripts propios: quien
 * escucha es esta página (mismo origen). La pieza elegida se marca con un contorno que solo existe en la vista previa.
 */
const PIEZA = /\bdoc-sis--([a-z]+)\b/;

function piezaDe(el: Element | null): PiezaSistema | null {
  for (let x = el; x; x = x.parentElement) {
    const p = (x as HTMLElement).dataset?.pieza ?? x.className?.toString().match(PIEZA)?.[1];
    if (p && p !== 'vacia' && p in PIEZAS_SISTEMA) return p as PiezaSistema;
  }
  return null;
}

/** Un solo oyente por documento (addEventListener: el marco sin scripts no corre manejadores propios). */
const oyentes = new WeakMap<Document, { fn: (p: PiezaSistema) => void }>();

export function conectarPiezas(doc: Document | null | undefined, elegida: PiezaSistema | undefined, onPieza: (p: PiezaSistema) => void) {
  if (!doc?.body) return;
  let st = doc.getElementById('pz-sel');
  if (!st) { st = doc.createElement('style'); st.id = 'pz-sel'; doc.head.appendChild(st); }
  st.textContent = `[class*="doc-sis--"],[data-pieza]{cursor:pointer}${elegida ? `.doc-sis--${elegida},[data-pieza="${elegida}"]{outline:0.5mm dashed #0284c7;outline-offset:0.5mm}` : ''}`;
  const ya = oyentes.get(doc);
  if (ya) { ya.fn = onPieza; return; }
  const o = { fn: onPieza };
  oyentes.set(doc, o);
  doc.addEventListener('click', (e) => { const p = piezaDe(e.target as Element); if (p) o.fn(p); });
}
