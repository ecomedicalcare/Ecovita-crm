import type { DatosDash } from '@ecovita/shared';
import { toast } from '@/kit';
import { api } from '@/lib/api';
import { periodoDe } from './csv';

/**
 * «Compartir instantánea» (dash-6, plan §1): el panel tal como se ve, como imagen PNG con una franja con la fecha, el
 * período y quién la sacó. En el celular abre «Compartir» (WhatsApp, correo…); si no se puede, se descarga. Las librerías
 * se cargan solo al usarla. Respeta el modo privado (se captura lo que se ve). Queda en la bitácora.
 */
export async function compartirInstantanea(d: DatosDash, usuario: string) {
  const el = document.querySelector<HTMLElement>('[data-panel-dash]');
  if (!el) return;
  toast('info', 'Preparando la instantánea…');
  const fondo = getComputedStyle(document.body).backgroundColor || '#fff';
  let lienzo: HTMLCanvasElement;
  try {
    const { default: html2canvas } = await import('html2canvas-pro');
    lienzo = await html2canvas(el, { backgroundColor: fondo, scale: Math.min(2, window.devicePixelRatio || 1), useCORS: true, logging: false,
      ignoreElements: (x) => x.classList?.contains('ck-barras__rep') || x.classList?.contains('ck-iconbtn') });
  } catch (e) {
    console.error('[dashboard] instantánea', e);
    return toast('error', 'No se pudo preparar la instantánea. Revisa la conexión e inténtalo de nuevo.');
  }
  const franja = 56, c = document.createElement('canvas');
  c.width = lienzo.width; c.height = lienzo.height + franja * 2;
  const g = c.getContext('2d');
  if (!g) return;
  g.fillStyle = fondo; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(lienzo, 0, franja * 2);
  g.fillStyle = getComputedStyle(document.body).color || '#0f172a';
  g.font = `600 ${Math.round(franja * 0.62)}px system-ui, sans-serif`;
  const ahora = new Date().toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });
  g.fillText(d.medico ? 'Ecognia · Mi consulta · hoy' : d.recepcion ? 'Ecognia · Recepción · hoy' : `Ecognia · Panel principal · ${d.rango.etiqueta}`, 24, franja * 0.95);
  g.font = `${Math.round(franja * 0.48)}px system-ui, sans-serif`;
  g.fillText(`${ahora} · ${usuario}`, 24, franja * 1.7);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  if (!blob) return toast('error', 'No se pudo crear la imagen. Prueba con «Imprimir» o «Exportar CSV».');
  const { desde, hasta } = periodoDe(d), nombre = `panel-${desde}_${hasta}.png`, archivo = new File([blob], nombre, { type: 'image/png' });
  void api('/api/dashboard/exportar', { method: 'POST', body: JSON.stringify({ desde, hasta, tipo: 'instantanea' }) }).catch(() => undefined);
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: 'Panel principal' }); return; } catch (e) {
      // Si la persona canceló «Compartir», no se descarga nada; si falló, se descarga
      if ((e as Error)?.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
