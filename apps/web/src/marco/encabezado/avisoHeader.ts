import { htmlIcono } from '@/kit';

/**
 * Aviso corto del header = crmHdrToast() de header-crm.php (.theme-toast.hdr-toast): ícono + texto, se va a los 2,6 s.
 * El texto se escapa; solo el nombre en <strong> va resaltado.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function avisoHeader(icono: string, texto: string, opciones: { resaltado?: string; tono?: 'warn' } = {}) {
  const t = document.createElement('div');
  t.className = `theme-toast hdr-toast${opciones.tono ? ` hdr-toast--${opciones.tono}` : ''}`;
  t.innerHTML = `${htmlIcono(icono)} ${opciones.resaltado ? `<strong>${esc(opciones.resaltado)}</strong> ` : ''}${esc(texto)}`;
  document.body.appendChild(t);
  window.setTimeout(() => {
    t.style.opacity = '0';
    window.setTimeout(() => t.remove(), 300);
  }, 2600);
}
