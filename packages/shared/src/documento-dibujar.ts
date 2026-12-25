/**
 * doc-1: el ÚNICO dibujante de documentos. Convierte la plantilla de bloques y los datos en HTML seguro: todo texto se
 * escapa, los colores y medidas ya vienen validados por Zod, y las imágenes solo pueden ser las del sistema (logo, firma,
 * sello) que da quien llama. Lo usan la vista previa, el PDF (htmlABytes) y el correo, así lo que se ve es lo que sale.
 * Cada «Salto de página» abre una hoja nueva con su encabezado y su pie; el N.° de página se pone por hoja.
 * doc-2: las piezas del sistema llegan ya armadas (HTML de quien llama, con sus datos escapados) y cada bloque del cuerpo
 * lleva `data-b` con su posición, para que la paginación mida en el navegador dónde cortar (documento-paginar.ts).
 */
import { LETRAS_DOC, PIEZAS_SISTEMA, medidaPapel, type Bloque, type EnLinea, type Marcas, type PaginaDoc, type PiezaSistema, type PlantillaDoc } from './documento-bloques.js';
import { etiquetaDato } from './documento-datos.js';
import { cssEstilosPiezas, tieneEstilo } from './documento-estilos.js';

export type ImagenesDoc = Partial<Record<'logo' | 'firma' | 'sello', string>>;
export type OpcionesDibujo = {
  datos: Record<string, string | null | undefined>;
  imagenes?: ImagenesDoc;
  /** «marca»: un Dato sin valor se ve como [Etiqueta] (vista previa); «blanco»: queda vacío (documento final). */
  vacio?: 'marca' | 'blanco';
  titulo?: string;
  /** HTML de cada pieza del sistema (una lista si la pieza se reparte en partes). Sin la pieza: recuadro con su nombre. */
  piezas?: Partial<Record<PiezaSistema, string | string[]>>;
  /** CSS de esas piezas (va después del CSS de la página). */
  css?: string;
  /** Aviso fijo arriba del cuerpo de la primera hoja (anulado, retenido): ningún diseño lo puede quitar. */
  aviso?: string;
};
export type Dibujo = { html: string; hojas: number; ancho: number; alto: number };

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escaparDoc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);
/** Solo URL de imagen propias o data:image; cualquier otra cosa se descarta. */
const urlSegura = (u: string | undefined) => (u && (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u) || /^\/api\/[a-z0-9/_-]+(\?[a-z0-9=&%._-]*)?$/i.test(u)) ? u : null);
const ALIN = { izq: 'left', centro: 'center', der: 'right', just: 'justify' } as const;

type Ctx = { o: OpcionesDibujo; pag: PaginaDoc; n: number; total: number; estilos?: PlantillaDoc['estilos'] };

function estiloMarcas(m?: Marcas) {
  if (!m) return '';
  const st: string[] = [];
  if (m.b) st.push('font-weight:700');
  if (m.i) st.push('font-style:italic');
  const deco = [m.u && 'underline', m.s && 'line-through'].filter(Boolean).join(' ');
  if (deco) st.push(`text-decoration:${deco}`);
  if (m.color) st.push(`color:${m.color}`);
  if (m.tam) st.push(`font-size:${m.tam}pt`);
  return st.join(';');
}
const envolver = (html: string, m?: Marcas) => { const st = estiloMarcas(m); return st ? `<span style="${st}">${html}</span>` : html; };

function enLinea(x: EnLinea, c: Ctx): string {
  if (x.t === 'linea') return '<br>';
  if (x.t === 'texto') return envolver(escaparDoc(x.v), x.m);
  if (x.t === 'pagina') return envolver(`${c.n}`, x.m);
  const v = c.o.datos[x.campo];
  if (v != null && String(v).trim() !== '') return envolver(escaparDoc(String(v)), x.m);
  return c.o.vacio === 'blanco' ? '' : envolver(`<span class="doc-falta">[${escaparDoc(etiquetaDato(x.campo))}]</span>`, x.m);
}
const linea = (xs: EnLinea[], c: Ctx) => xs.map((x) => enLinea(x, c)).join('') || '&#8203;';

function bloque(b: Bloque, c: Ctx): string {
  switch (b.tipo) {
    case 'parrafo': return `<p${b.alin ? ` style="text-align:${ALIN[b.alin]}"` : ''}>${linea(b.contenido, c)}</p>`;
    case 'titulo': return `<h${b.nivel}${b.alin ? ` style="text-align:${ALIN[b.alin]}"` : ''}>${linea(b.contenido, c)}</h${b.nivel}>`;
    case 'lista': {
      const tag = b.ordenada ? 'ol' : 'ul';
      return `<${tag}>${b.items.map((it) => `<li>${zona(it, c)}</li>`).join('')}</${tag}>`;
    }
    case 'imagen': {
      const src = urlSegura(c.o.imagenes?.[b.fuente]);
      const al = b.alin === 'der' ? 'margin-left:auto' : b.alin === 'izq' ? 'margin-right:auto' : 'margin:0 auto';
      if (!src) return c.o.vacio === 'blanco' ? '' : `<div class="doc-img doc-img--vacia" style="width:${b.ancho}mm;${al}">${escaparDoc(NOMBRE_IMG[b.fuente])}</div>`;
      return `<img class="doc-img" src="${escaparDoc(src)}" alt="${escaparDoc(NOMBRE_IMG[b.fuente])}" style="width:${b.ancho}mm;${al}">`;
    }
    case 'linea': return `<hr class="doc-linea doc-linea--${b.estilo}">`;
    case 'espacio': return `<div aria-hidden="true" style="height:${b.alto}mm"></div>`;
    case 'salto': return '';
    case 'sistema': return pieza(b.pieza, b.parte, c);
    case 'columnas': return `<div class="doc-cols" style="grid-template-columns:${cols(b)}">${b.columnas.map((col) => `<div>${zona(col, c)}</div>`).join('')}</div>`;
    case 'tabla': return `<table class="doc-tabla"><tbody>${b.filas.map((f, i) => `<tr>${f.map((celda) => {
      const t = b.encabezado && i === 0 ? 'th' : 'td';
      return `<${t}>${zona(celda, c)}</${t}>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  }
}
const NOMBRE_IMG = { logo: 'Logo', firma: 'Firma', sello: 'Sello' } as const;
const zona = (bs: Bloque[], c: Ctx) => bs.map((b) => bloque(b, c)).join('');
const cols = (b: Extract<Bloque, { tipo: 'columnas' }>) => (b.anchos?.length === b.columnas.length
  ? b.anchos.map((a) => `minmax(0,${a}fr)`).join(' ') : `repeat(${b.columnas.length},minmax(0,1fr))`);

function pieza(p: PiezaSistema, parte: number | undefined, c: Ctx) {
  const v = c.o.piezas?.[p];
  if (v === undefined) return c.o.vacio === 'blanco' ? '' : `<div class="doc-sis doc-sis--vacia">${escaparDoc(PIEZAS_SISTEMA[p])}</div>`;
  const html = Array.isArray(v) ? (parte === undefined ? v.join('') : v[parte] ?? '') : parte ? '' : v;
  // pl-pacs1: solo la pieza con estilo lleva la clase que lo aplica (sin estilo, el HTML es el de siempre)
  return `<div class="doc-sis doc-sis--${p}${tieneEstilo(c.estilos?.[p]) ? ' doc-est' : ''}">${html}</div>`;
}

/** Parte el cuerpo en hojas en cada «Salto de página» (un salto al final no deja una hoja vacía). */
export function partirHojas(cuerpo: Bloque[]): Bloque[][] {
  return partirConPos(cuerpo).map((h) => h.map(([b]) => b));
}
function partirConPos(cuerpo: Bloque[]): [Bloque, number][][] {
  const hojas: [Bloque, number][][] = [[]];
  cuerpo.forEach((b, i) => { if (b.tipo === 'salto') hojas.push([]); else hojas[hojas.length - 1]!.push([b, i]); });
  if (hojas.length > 1 && !hojas[hojas.length - 1]!.length) hojas.pop();
  return hojas;
}

/** Mezcla un color con blanco (t = cuánto del color queda). */
function aclarar(hex: string, t: number) {
  const n = parseInt(hex.slice(1, 7), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(255 - (255 - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * doc-2b: variables de las franjas. Las piezas las leen con su valor de siempre como respaldo (var(--fr-linea,#0284c7)),
 * así un diseño sin franjas se ve igual que antes.
 */
export function varsFranjas(f: PaginaDoc['franjas']) {
  if (!f) return '';
  if (f === 'ninguna') return '--fr-fondo:transparent;--fr-fuerte:transparent;--fr-suave:transparent;';
  return `--fr-linea:${f};--fr-fondo:${aclarar(f, 0.07)};--fr-fuerte:${aclarar(f, 0.11)};--fr-suave:${aclarar(f, 0.035)};`;
}

function estilos(p: PaginaDoc, ancho: number, alto: number) {
  const m = p.margenes;
  const marco = p.marco === 'fino' ? `outline:0.3mm solid ${p.colorTitulos};outline-offset:-6mm;` : p.marco === 'doble' ? `outline:0.9mm double ${p.colorTitulos};outline-offset:-6mm;` : '';
  return `*{box-sizing:border-box}html,body{margin:0;background:#e5e7eb}
body{font-family:${LETRAS_DOC[p.letra]};color:${p.colorTexto};font-size:${p.tamano}pt;line-height:${p.interlineado};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hoja{width:${ancho}mm;height:${alto}mm;margin:6mm auto;background:${p.fondo ?? '#ffffff'};padding:${m.sup}mm ${m.der}mm ${m.inf}mm ${m.izq}mm;display:flex;flex-direction:column;overflow:hidden;position:relative;${marco}${varsFranjas(p.franjas)}}
.doc-enc{min-height:${p.altoEncabezado}mm;flex:none}.doc-pie{min-height:${p.altoPie}mm;flex:none;display:flex;flex-direction:column;justify-content:flex-end}
.doc-cuerpo{flex:1;min-height:0;overflow:hidden;position:relative}.doc-sis--vacia{border:0.3mm dashed #94a3b8;color:#64748b;font-size:8pt;text-align:center;padding:3mm 0;margin:1mm 0}
p{margin:0 0 0.5em}h1,h2,h3{color:${p.colorTitulos};margin:0 0 0.5em;line-height:1.25}h1{font-size:1.6em}h2{font-size:1.3em}h3{font-size:1.1em}
ul,ol{margin:0 0 0.5em;padding-left:1.4em}li>p{margin:0}
.doc-cols{display:grid;gap:4mm;align-items:start}.doc-cols>div>:last-child{margin-bottom:0}
.doc-tabla{width:100%;border-collapse:collapse;margin:0 0 0.5em}.doc-tabla td,.doc-tabla th{border:0.25mm solid #cbd5e1;padding:1.5mm 2mm;vertical-align:top;text-align:left}
.doc-tabla th{background:#f1f5f9;font-weight:700}.doc-tabla p{margin:0}
.doc-linea{border:0;margin:2mm 0;height:0}.doc-linea--raya{border-top:0.3mm solid currentColor}.doc-linea--puntos{border-top:0.4mm dotted currentColor}
.doc-linea--doble{border-top:0.9mm double currentColor}
.doc-img{display:block;max-width:100%;height:auto;margin-bottom:2mm}.doc-img--vacia{border:0.3mm dashed #94a3b8;color:#64748b;font-size:8pt;text-align:center;padding:4mm 0}
.doc-falta{color:#b45309;background:#fef3c7;border-radius:1mm;padding:0 0.6mm}
@page{size:${ancho}mm ${alto}mm;margin:0}@media print{html,body{background:#fff}.hoja{margin:0;break-after:page}.doc-falta{background:none;color:inherit}}`;
}

/** Dibuja la plantilla con sus datos: un documento HTML completo, una `.hoja` por página. */
export function dibujarDocumento(pl: PlantillaDoc, o: OpcionesDibujo): Dibujo {
  const [ancho, alto] = medidaPapel(pl.pagina);
  const partes = partirConPos(pl.cuerpo);
  const hojas = partes.map((cuerpo, i) => {
    const c: Ctx = { o, pag: pl.pagina, n: i + 1, total: partes.length, estilos: pl.estilos };
    const main = cuerpo.map(([b, k]) => `<div class="doc-b" data-b="${k}">${bloque(b, c)}</div>`).join('');
    return `<section class="hoja" data-hoja="${i + 1}"><header class="doc-enc">${zona(pl.encabezado, c)}</header><main class="doc-cuerpo">${i === 0 && o.aviso ? o.aviso : ''}${main}</main><footer class="doc-pie">${zona(pl.pie, c)}</footer></section>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escaparDoc(o.titulo ?? 'Documento')}</title><style>${estilos(pl.pagina, ancho, alto)}${o.css ?? ''}${cssEstilosPiezas(pl.estilos)}</style></head><body>${hojas}</body></html>`;
  return { html, hojas: partes.length, ancho, alto };
}
