import { PIEZAS_SISTEMA, type Bloque, type EnLinea, type Marcas, type Parrafo, type PiezaSistema } from '@ecovita/shared';

/**
 * doc-1: traduce entre el documento de TipTap (lo que se edita) y la lista de bloques guardada (documento-bloques.ts).
 * Lo que TipTap tenga y el formato no conozca se descarta: lo guardado siempre pasa la validación de Zod.
 */
export type NodoTT = { type: string; attrs?: Record<string, unknown>; content?: NodoTT[]; text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] };

const A_TT = { izq: 'left', centro: 'center', der: 'right', just: 'justify' } as const;
const DE_TT: Record<string, Parrafo['alin']> = { left: undefined, center: 'centro', right: 'der', justify: 'just' };
const HEX = /^#[0-9a-f]{6}$/i;

// ——— TipTap → bloques ———
function marcasDe(ms: NodoTT['marks']): Marcas | undefined {
  if (!ms?.length) return undefined;
  const m: Marcas = {};
  for (const k of ms) {
    if (k.type === 'bold') m.b = true;
    else if (k.type === 'italic') m.i = true;
    else if (k.type === 'underline') m.u = true;
    else if (k.type === 'strike') m.s = true;
    else if (k.type === 'textStyle') {
      const c = String(k.attrs?.color ?? '');
      if (HEX.test(c)) m.color = c.toLowerCase();
      const t = Number.parseFloat(String(k.attrs?.fontSize ?? ''));
      if (t >= 6 && t <= 48) m.tam = Math.round(t);
    }
  }
  return Object.keys(m).length ? m : undefined;
}
const conM = <T extends EnLinea>(x: T, m?: Marcas): T => (m && x.t !== 'linea' ? { ...x, m } : x);

function enLinea(ns: NodoTT[] = []): EnLinea[] {
  const r: EnLinea[] = [];
  for (const n of ns) {
    const m = marcasDe(n.marks);
    if (n.type === 'text' && n.text) r.push(conM({ t: 'texto', v: n.text.slice(0, 5000) }, m));
    else if (n.type === 'hardBreak') r.push({ t: 'linea' });
    else if (n.type === 'dato' && typeof n.attrs?.campo === 'string') r.push(conM({ t: 'dato', campo: n.attrs.campo }, m));
    else if (n.type === 'numeroPagina') r.push(conM({ t: 'pagina' }, m));
  }
  return r;
}
const alinDe = (n: NodoTT) => DE_TT[String(n.attrs?.textAlign ?? 'left')];
const num = (v: unknown, min: number, max: number, def: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : def; };
const conAlin = <T extends { alin?: unknown }>(b: T, a: unknown): T => (a ? { ...b, alin: a } : b);

export function aBloques(ns: NodoTT[] = []): Bloque[] {
  const r: Bloque[] = [];
  for (const n of ns) {
    switch (n.type) {
      case 'paragraph': r.push(conAlin<Bloque & { tipo: 'parrafo' }>({ tipo: 'parrafo', contenido: enLinea(n.content) }, alinDe(n))); break;
      case 'heading': r.push(conAlin<Bloque & { tipo: 'titulo' }>({ tipo: 'titulo', nivel: num(n.attrs?.level, 1, 3, 1) as 1 | 2 | 3, contenido: enLinea(n.content) }, alinDe(n))); break;
      case 'bulletList': case 'orderedList': {
        const items = (n.content ?? []).map((li) => aBloques(li.content));
        if (items.length) r.push({ tipo: 'lista', ordenada: n.type === 'orderedList', items });
        break;
      }
      case 'imagenDoc': r.push({ tipo: 'imagen', fuente: (['logo', 'firma', 'sello'].includes(String(n.attrs?.fuente)) ? n.attrs!.fuente : 'logo') as 'logo', ancho: num(n.attrs?.ancho, 5, 200, 40),
        alin: (['izq', 'centro', 'der'].includes(String(n.attrs?.alin)) ? n.attrs!.alin : 'centro') as 'centro' }); break;
      case 'lineaDoc': r.push({ tipo: 'linea', estilo: (['raya', 'puntos', 'doble'].includes(String(n.attrs?.estilo)) ? n.attrs!.estilo : 'raya') as 'raya' }); break;
      case 'espacioDoc': r.push({ tipo: 'espacio', alto: num(n.attrs?.alto, 1, 100, 8) }); break;
      case 'saltoDoc': r.push({ tipo: 'salto' }); break;
      case 'columnas': {
        const cols = (n.content ?? []).slice(0, 3).map((c) => aBloques(c.content));
        const anchos = String(n.attrs?.anchos ?? '').split(',').map(Number).filter((x) => Number.isInteger(x) && x >= 10 && x <= 90);
        if (cols.length >= 2) r.push(anchos.length === cols.length ? { tipo: 'columnas', columnas: cols, anchos } : { tipo: 'columnas', columnas: cols });
        break;
      }
      case 'sistemaDoc': if (String(n.attrs?.pieza) in PIEZAS_SISTEMA) r.push({ tipo: 'sistema', pieza: n.attrs!.pieza as PiezaSistema }); break;
      case 'table': {
        const filas = (n.content ?? []).map((tr) => (tr.content ?? []).slice(0, 8).map((td) => aBloques(td.content)));
        const enc = n.content?.[0]?.content?.every((c) => c.type === 'tableHeader') ?? false;
        if (filas.length) r.push({ tipo: 'tabla', encabezado: enc, filas });
        break;
      }
    }
  }
  return r;
}

// ——— bloques → TipTap ———
function marcasTT(m?: Marcas): NodoTT['marks'] {
  if (!m) return undefined;
  const r: NonNullable<NodoTT['marks']> = [];
  if (m.b) r.push({ type: 'bold' });
  if (m.i) r.push({ type: 'italic' });
  if (m.u) r.push({ type: 'underline' });
  if (m.s) r.push({ type: 'strike' });
  if (m.color || m.tam) r.push({ type: 'textStyle', attrs: { color: m.color ?? null, fontSize: m.tam ? `${m.tam}pt` : null } });
  return r.length ? r : undefined;
}
const nodo = (type: string, extra: Omit<NodoTT, 'type'>): NodoTT => {
  const n: NodoTT = { type };
  if (extra.attrs) n.attrs = extra.attrs;
  if (extra.content?.length) n.content = extra.content;
  if (extra.marks?.length) n.marks = extra.marks;
  if (extra.text) n.text = extra.text;
  return n;
};
function enLineaTT(xs: EnLinea[]): NodoTT[] {
  return xs.map((x) => {
    if (x.t === 'linea') return { type: 'hardBreak' };
    if (x.t === 'texto') return nodo('text', { text: x.v, marks: marcasTT(x.m) });
    if (x.t === 'dato') return nodo('dato', { attrs: { campo: x.campo }, marks: marcasTT(x.m) });
    return nodo('numeroPagina', { marks: marcasTT(x.m) });
  });
}
const alinTT = (a?: Parrafo['alin']) => (a ? { textAlign: A_TT[a] } : undefined);
const parrafos = (bs: Bloque[]) => { const r = aTipTap(bs); return r.length ? r : [{ type: 'paragraph' }]; };

export function aTipTap(bs: Bloque[]): NodoTT[] {
  return bs.map((b): NodoTT => {
    switch (b.tipo) {
      case 'parrafo': return nodo('paragraph', { attrs: alinTT(b.alin), content: enLineaTT(b.contenido) });
      case 'titulo': return nodo('heading', { attrs: { level: b.nivel, ...alinTT(b.alin) }, content: enLineaTT(b.contenido) });
      case 'lista': return nodo(b.ordenada ? 'orderedList' : 'bulletList', { content: b.items.map((it) => nodo('listItem', { content: parrafos(it) })) });
      case 'imagen': return nodo('imagenDoc', { attrs: { fuente: b.fuente, ancho: b.ancho, alin: b.alin ?? 'centro' } });
      case 'linea': return nodo('lineaDoc', { attrs: { estilo: b.estilo } });
      case 'espacio': return nodo('espacioDoc', { attrs: { alto: b.alto } });
      case 'salto': return { type: 'saltoDoc' };
      case 'sistema': return nodo('sistemaDoc', { attrs: { pieza: b.pieza } });
      case 'columnas': return nodo('columnas', { attrs: { n: b.columnas.length, anchos: b.anchos?.join(',') ?? null }, content: b.columnas.map((c) => nodo('columna', { content: parrafos(c) })) });
      case 'tabla': return nodo('table', { content: b.filas.map((f, i) => nodo('tableRow', { content: f.map((c) => nodo(b.encabezado && i === 0 ? 'tableHeader' : 'tableCell', { content: parrafos(c) })) })) });
    }
  });
}

/** Documento de TipTap para una zona (nunca vacío: TipTap necesita al menos un párrafo). */
export const docTipTap = (bs: Bloque[]): NodoTT => ({ type: 'doc', content: parrafos(bs) });
