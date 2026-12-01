import { htmlIcono } from '@/kit';

/**
 * Aviso corto del header = crmHdrToast() de header-crm.php (.theme-toast.hdr-toast): ícono + texto, se va a los 2,6 s.
 * El texto se escapa; solo el nombre en <strong> va resaltado. Estilos con Tailwind (plan CSS propio, fase B2).
 */
const AVISO =
  'eco-aviso-cab fixed right-5 bottom-5 z-10000 inline-flex items-center gap-2 rounded-xl border border-border bg-popover px-4 py-2.5 text-sm font-semibold text-popover-foreground shadow-lg transition-opacity duration-300 [&_svg]:size-4';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function avisoHeader(icono: string, texto: string, opciones: { resaltado?: string; tono?: 'warn' } = {}) {
  const t = document.createElement('div');
  t.className = `${AVISO} ${opciones.tono === 'warn' ? '[&_svg]:text-aviso' : '[&_svg]:text-primary dark:[&_svg]:text-primary-claro'}`;
  t.innerHTML = `${htmlIcono(icono)} ${opciones.resaltado ? `<strong>${esc(opciones.resaltado)}</strong> ` : ''}${esc(texto)}`;
  document.body.appendChild(t);
  window.setTimeout(() => {
    t.style.opacity = '0';
    window.setTimeout(() => t.remove(), 300);
  }, 2600);
}
