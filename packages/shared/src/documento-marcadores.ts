/**
 * doc-2 (E4): los marcadores de las plantillas de texto ([NOMBRE], [N], [FECHA_INICIO]…) pasan a bloques Dato y
 * vuelven a marcadores al guardar, así el texto guardado y el modal de emisión siguen igual. Solo se conservan negrita,
 * cursiva y subrayado (<strong>, <em>, <u>), que es lo que el certificado sabe dibujar.
 */
import type { Bloque, EnLinea, Marcas } from './documento-bloques.js';

export const MARCADORES_DATO: Record<string, string> = {
  '[NOMBRE]': 'paciente.nombre', '[ARTÍCULO]': 'paciente.articulo', '[TRATAMIENTO]': 'paciente.tratamiento', '[N]': 'paciente.letra',
  '[FECHA_INICIO]': 'documento.fecha_inicio', '[FECHA_FIN]': 'documento.fecha_fin', '[DIAGNÓSTICO]': 'documento.diagnostico', '[REPOSO_DIAS]': 'documento.reposo_dias',
};
const DATO_MARCADOR = Object.fromEntries(Object.entries(MARCADORES_DATO).map(([m, c]) => [c, m]));
const TAG: Record<string, keyof Marcas> = { strong: 'b', b: 'b', em: 'i', i: 'i', u: 'u' };
const TOKEN = /<(\/?)(strong|b|em|i|u)>|<br\s*\/?>|\n|\[[A-ZÁÉÍÓÚÑ_]+\]/gi;

function linea(txt: string): EnLinea[] {
  const r: EnLinea[] = [], abiertas: Record<string, number> = { b: 0, i: 0, u: 0 };
  const marcas = (): Marcas | undefined => {
    const m: Marcas = {};
    if (abiertas.b) m.b = true;
    if (abiertas.i) m.i = true;
    if (abiertas.u) m.u = true;
    return Object.keys(m).length ? m : undefined;
  };
  const texto = (v: string) => {
    if (!v) return;
    const m = marcas(), ult = r[r.length - 1];
    if (ult?.t === 'texto' && JSON.stringify(ult.m) === JSON.stringify(m)) ult.v += v;
    else r.push(m ? { t: 'texto', v, m } : { t: 'texto', v });
  };
  let pos = 0;
  for (const k of txt.matchAll(TOKEN)) {
    texto(txt.slice(pos, k.index));
    pos = k.index! + k[0].length;
    if (k[2]) { const m = TAG[k[2].toLowerCase()]!; abiertas[m] = Math.max(0, abiertas[m]! + (k[1] ? -1 : 1)); }
    else if (k[0] === '\n' || k[0].toLowerCase().startsWith('<br')) r.push({ t: 'linea' });
    else if (MARCADORES_DATO[k[0]]) { const m = marcas(); r.push(m ? { t: 'dato', campo: MARCADORES_DATO[k[0]]!, m } : { t: 'dato', campo: MARCADORES_DATO[k[0]]! }); }
    else texto(k[0]);
  }
  texto(txt.slice(pos));
  return r;
}

/** Texto con marcadores → párrafos con Datos (una línea en blanco separa párrafos). */
export function textoABloques(texto: string): Bloque[] {
  const ps = texto.replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n/);
  return ps.map((p) => ({ tipo: 'parrafo', contenido: linea(p.trim()) }));
}

function conMarcas(v: string, m?: Marcas) {
  let s = v;
  if (m?.u) s = `<u>${s}</u>`;
  if (m?.i) s = `<em>${s}</em>`;
  if (m?.b) s = `<strong>${s}</strong>`;
  return s;
}
const enTexto = (xs: EnLinea[]) => xs.map((x) => (x.t === 'linea' ? '\n' : x.t === 'texto' ? conMarcas(x.v, x.m)
  : x.t === 'dato' ? conMarcas(DATO_MARCADOR[x.campo] ?? '', x.m) : '')).join('');

/** Párrafos con Datos → texto con marcadores (lo que guarda la plantilla). Listas y títulos se vuelven párrafos. */
export function bloquesATexto(bs: Bloque[]): string {
  const ps: string[] = [];
  const visitar = (b: Bloque) => {
    if (b.tipo === 'parrafo' || b.tipo === 'titulo') ps.push(enTexto(b.contenido));
    else if (b.tipo === 'lista') b.items.forEach((it) => it.forEach(visitar));
  };
  bs.forEach(visitar);
  return ps.map((p) => p.trim()).filter(Boolean).join('\n\n');
}
