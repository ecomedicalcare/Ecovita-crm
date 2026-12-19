/**
 * Reparte el documento en hojas del tamaño del papel, como hace mPDF en el CRM: cada bloque de `.flujo` va a la hoja que
 * le toca; si no cabe, pasa a la siguiente con su título (un título nunca queda solo al pie: use_kwt del CRM); las tablas
 * `.partible` se parten por filas repitiendo el encabezado. Al final cada hoja lleva «Página X de Y» y la marca de agua.
 * Sirve igual para la ventana imprimible y para los bytes del PDF (correo, descarga y ZIP).
 */
const TITULO = 'h5.ev-t, .ev-sub';

export function paginar(doc: Document) {
  const flujo = doc.querySelector<HTMLElement>('.flujo');
  if (!flujo) return;
  // doc-4a: con diseño (.dz), el encabezado y el pie del diseño se repiten en cada hoja
  const dz = flujo.classList.contains('dz'), enc = flujo.querySelector('template[data-enc]')?.innerHTML ?? '';
  const pie = flujo.querySelector(dz ? 'template[data-pie]' : 'template')?.innerHTML ?? '', marca = flujo.dataset.marca ?? '';
  const bloques = [...flujo.children].filter((b) => b.tagName !== 'TEMPLATE') as HTMLElement[];
  const hojas: HTMLElement[] = [];
  const nueva = () => {
    const s = doc.createElement('section');
    s.className = dz ? 'hoja hoja--dz' : 'hoja';
    if (marca) s.dataset.marca = marca;
    s.innerHTML = `${dz ? `<header class="hoja__enc">${enc}</header>` : ''}<div class="hoja__c"></div><footer class="hoja__pie">${pie}</footer>`;
    flujo.before(s);
    hojas.push(s);
    return s.querySelector<HTMLElement>('.hoja__c')!;
  };
  let c = nueva();
  const cabe = () => c.scrollHeight <= c.clientHeight + 1;
  /** El título que quedó solo al final de la hoja se va con su bloque. */
  const tituloSuelto = () => {
    const p = c.lastElementChild as HTMLElement | null;
    if (!p || !p.matches(TITULO) || c.children.length < 2) return null;
    p.remove();
    return p;
  };
  const otraHoja = () => { const t = tituloSuelto(); c = nueva(); if (t) c.appendChild(t); };

  function ponerTabla(tb: HTMLTableElement) {
    const cuerpo = tb.tBodies[0];
    if (!cuerpo) return;
    const filas = [...cuerpo.rows], molde = tb.cloneNode(true) as HTMLTableElement;
    molde.tBodies[0]!.innerHTML = '';
    let actual = tb;
    cuerpo.innerHTML = '';
    if (!actual.isConnected) c.appendChild(actual);
    for (const f of filas) {
      actual.tBodies[0]!.appendChild(f);
      if (cabe()) continue;
      f.remove();
      if (!actual.tBodies[0]!.rows.length) { // no cupo ni una fila: la tabla entera pasa a la otra hoja
        actual.remove();
        if (c.children.length) otraHoja();
        c.appendChild(actual);
      } else { // sigue en la otra hoja, con su encabezado
        actual = molde.cloneNode(true) as HTMLTableElement;
        c = nueva();
        c.appendChild(actual);
      }
      actual.tBodies[0]!.appendChild(f);
    }
  }

  for (const b of bloques) {
    c.appendChild(b);
    if (cabe()) continue;
    if (b.matches('table.partible') && (b as HTMLTableElement).tBodies[0]?.rows.length) { ponerTabla(b as HTMLTableElement); continue; }
    b.remove();
    if (!c.children.length) { c.appendChild(b); continue; } // más alto que una hoja: queda (se corta como en el impreso)
    otraHoja();
    c.appendChild(b);
  }
  flujo.remove();
  hojas.forEach((s, i) => s.querySelectorAll('.pg').forEach((p) => { p.textContent = `Página ${i + 1} de ${hojas.length}`; }));
}

export const esperarImagenes = (doc: Document) =>
  Promise.all([...doc.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = r; im.onerror = r; }))));
