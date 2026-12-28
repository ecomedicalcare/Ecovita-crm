import { sinMovimiento } from '@/kit/formato';

/**
 * Contenido que acompaña al menú lateral al fijarlo o soltarlo (28-dic-2026, «el Dashboard se siente pesado»).
 * Antes el margen del contenido se animaba 400 ms: el navegador volvía a acomodar TODA la pantalla en cada cuadro
 * (en el Dashboard, ~2.200 elementos y sus gráficas: 8–11 cuadros por segundo con CPU lenta). Ahora el margen cambia
 * de una vez (un solo acomodo) y el contenido se desliza con un transform desde donde estaba: se ve igual y solo
 * mueve una capa ya pintada.
 */
export function deslizarContenido(contenido: HTMLElement, barra: HTMLElement): () => void {
  const margen = () => parseFloat(getComputedStyle(contenido).marginLeft) || 0;
  let antes = margen();
  let anim: Animation | null = null;
  const alCambiar = () => {
    const ahora = margen(), d = antes - ahora;
    antes = ahora;
    if (Math.abs(d) < 1 || sinMovimiento() || !contenido.animate) return;
    anim?.cancel();
    const curva = getComputedStyle(document.documentElement).getPropertyValue('--ck-ease').trim() || 'ease';
    anim = contenido.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 400, easing: curva });
  };
  const obs = new MutationObserver(alCambiar);
  obs.observe(barra, { attributes: true, attributeFilter: ['class'] });
  const medir = () => { antes = margen(); };
  window.addEventListener('resize', medir);
  return () => { obs.disconnect(); anim?.cancel(); window.removeEventListener('resize', medir); };
}
