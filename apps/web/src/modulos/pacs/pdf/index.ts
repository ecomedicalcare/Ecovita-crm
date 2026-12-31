import type { ArchivoPacs } from '@ecovita/shared';
import { toast } from '@/kit';

/**
 * Acceso al PDF del informe desde cualquier pantalla de PACS. La ventana se abre en el mismo clic (si no, el navegador la
 * bloquea) y el código del PDF (jsPDF, html2canvas) se descarga recién entonces: la lista no carga nada de esto.
 */
const fallo = (e: unknown) => toast('error', e instanceof Error ? e.message : String(e));
function ventana() {
  const w = window.open('', '_blank');
  if (!w) { toast('error', 'El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.'); return null; }
  w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el PDF…</p>');
  return w;
}
export function verPdf(id: number, imprimir = false) {
  const w = ventana(); if (!w) return;
  void import('./archivo').then((m) => m.verPdf(w, id, imprimir)).catch(fallo);
}
export function descargarPdf(id: number) {
  toast('info', 'Preparando el PDF…');
  void import('./archivo').then((m) => m.descargarPdf(id)).catch(fallo);
}
/** map-6b: los informes firmados del mismo día del paciente en un solo PDF. */
export function descargarDia(id: number) {
  toast('info', 'Preparando el PDF con los informes del día…');
  void import('./archivo').then((m) => m.descargarDia(id)).catch(fallo);
}
export function hojaImagenes(id: number, a: ArchivoPacs) {
  const w = ventana(); if (!w) return;
  void import('./archivo').then((m) => m.hojaImagenes(w, id, a)).catch(fallo);
}
