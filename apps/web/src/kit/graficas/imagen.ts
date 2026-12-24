/**
 * «Descargar imagen» del menú ⋯ de una gráfica (el PNG del PHP): copia el SVG con sus colores ya resueltos (las clases
 * del kit no viajan dentro del archivo), lo dibuja a 2× sobre el fondo de la tarjeta y lo descarga.
 */
const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-size', 'font-weight', 'font-family', 'paint-order'];

export async function descargarImagen(svg: SVGSVGElement, nombre: string) {
  const copia = svg.cloneNode(true) as SVGSVGElement, orig = svg.querySelectorAll('*'), dest = copia.querySelectorAll('*');
  orig.forEach((el, i) => {
    const cs = getComputedStyle(el), d = dest[i] as SVGElement | undefined;
    if (d) d.setAttribute('style', PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';'));
  });
  const r = svg.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
  copia.setAttribute('width', String(w)); copia.setAttribute('height', String(h));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copia)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
    const g = c.getContext('2d'); if (!g) return;
    g.fillStyle = getComputedStyle(svg.closest('.ck-card') ?? document.body).backgroundColor || '#fff';
    g.fillRect(0, 0, c.width, c.height); g.scale(2, 2); g.drawImage(img, 0, 0, w, h);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `${nombreArchivo(nombre)}.png`; a.click();
  } finally { URL.revokeObjectURL(url); }
}

/** Sin acentos ni signos: con «día» algunos navegadores bajaban el archivo como «download», sin extensión (BTN-001). */
export const nombreArchivo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'grafica';
