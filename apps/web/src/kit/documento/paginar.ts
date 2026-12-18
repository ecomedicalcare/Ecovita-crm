import { cortesPorMedida, dibujarDocumento, expandirPiezas, insertarCortes, type Dibujo, type OpcionesDibujo, type PlantillaDoc } from '@ecovita/shared';

/**
 * doc-2: varias hojas solas. Dibuja el documento en un marco oculto (sin scripts), mide dónde termina cada bloque del
 * cuerpo y, si no cabe, abre otra hoja con el mismo encabezado y pie. Lo usan la vista previa, el PDF y el correo.
 */
export type Paginado = Dibujo & { plantilla: PlantillaDoc };

const esperarImagenes = (doc: Document) => Promise.race([
  Promise.all([...doc.images].map((im) => (im.complete ? null : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })))),
  new Promise((ok) => { window.setTimeout(ok, 4000); }),
]);

async function medir(html: string): Promise<number[]> {
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-same-origin');
  f.setAttribute('aria-hidden', 'true');
  f.tabIndex = -1;
  Object.assign(f.style, { position: 'fixed', left: '-10000px', top: '0', width: '1200px', height: '900px', border: '0', visibility: 'hidden' });
  document.body.appendChild(f);
  try {
    await new Promise<void>((ok) => { f.addEventListener('load', () => ok(), { once: true }); f.srcdoc = html; });
    const doc = f.contentDocument;
    if (!doc) return [];
    await esperarImagenes(doc);
    await doc.fonts?.ready;
    const hojas = [...doc.querySelectorAll<HTMLElement>('.doc-cuerpo')].map((m) => {
      const top = m.getBoundingClientRect().top;
      return { alto: m.clientHeight, bloques: [...m.querySelectorAll<HTMLElement>(':scope > .doc-b')].map((b) => {
        const r = b.getBoundingClientRect();
        return { i: Number(b.dataset.b), arriba: r.top - top, abajo: r.bottom - top };
      }) };
    });
    return cortesPorMedida(hojas, 1);
  } finally { f.remove(); }
}

/** Dibuja la plantilla repartiendo el cuerpo en las hojas que hagan falta. */
export async function paginarDocumento(original: PlantillaDoc, o: OpcionesDibujo): Promise<Paginado> {
  let pl = expandirPiezas(original, o.piezas);
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    const d = dibujarDocumento(pl, o), cortes = await medir(d.html);
    if (!cortes.length) return { ...d, plantilla: pl };
    pl = insertarCortes(pl, cortes);
  }
  return { ...dibujarDocumento(pl, o), plantilla: pl };
}
