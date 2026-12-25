/**
 * Documentos que se abren aparte (PDF, recibos, cierres): la ventana nueva o el marco heredan la Content-Security-Policy de
 * Ecognia, que no permite JavaScript en línea (auditoría H-04: un XSS no puede ejecutar <script> ni onclick). Por eso los
 * botones del documento llevan data-accion="imprimir" | "cerrar" y el comportamiento se conecta desde aquí.
 */
export function activarDoc(doc: Document, opciones: { imprimir?: boolean; escalar?: boolean } = {}) {
  const win = doc.defaultView;
  if (!win) return;
  doc.querySelectorAll<HTMLElement>('[data-accion]').forEach((b) => {
    b.addEventListener('click', () => (b.dataset.accion === 'cerrar' ? win.close() : win.print()));
  });
  if (opciones.escalar) {
    // La hoja entra completa a lo ancho del visor (antes: script ESCALA dentro del documento)
    const f = () => {
      const h = doc.querySelector<HTMLElement>('.hoja');
      if (!h) return;
      doc.body.style.setProperty('zoom', '');
      doc.body.style.setProperty('zoom', String(Math.min(1, win.innerWidth / (h.offsetWidth + 36))));
    };
    f();
    win.addEventListener('resize', f);
  }
  if (opciones.imprimir) {
    const ir = () => win.setTimeout(() => win.print(), 400);
    if (doc.readyState === 'complete') ir();
    else win.addEventListener('load', ir, { once: true });
  }
}

/** Escribe el documento en la ventana (o en la página actual) y conecta sus botones. */
export function escribirDoc(win: Window, html: string, opciones: { imprimir?: boolean } = {}) {
  win.document.open();
  win.document.write(html);
  win.document.close();
  activarDoc(win.document, opciones);
}

/** Ventana en espera: se abre dentro del clic, antes de pedir nada, para que el navegador no la bloquee. null = la bloqueó. */
export function abrirEspera(txt = 'Preparando el documento…'): Window | null {
  const w = window.open('', '_blank');
  if (w) w.document.write(`<p style="font:14px system-ui;padding:2rem;color:#475569">${txt}</p>`);
  return w;
}
