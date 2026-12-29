import { useEffect, useRef, useState } from 'react';
import { sinMovimiento } from './formato';

/**
 * Pila de capas abiertas (paneles y modales), igual que crm-kit.js:
 * - Esc cierra solo la de arriba (la ventana de confirmar también es una capa).
 * - Mientras haya alguna abierta, la página no se desplaza (overflow hidden en <html>).
 * - Al cerrar, el foco vuelve a donde estaba antes de abrir.
 */
type Capa = { cerrar: () => void };
const pila: Capa[] = [];

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    // Una pieza que ya usó el Esc (la burbuja de una gráfica) lo marca con preventDefault y no cierra el modal
    if (e.key !== 'Escape' || !pila.length || e.defaultPrevented) return;
    // Un calendario, hora o lista abierta (Radix) usa el Esc para cerrarse ella sola: la ventana de abajo sigue abierta
    if (document.querySelector('[data-radix-popper-content-wrapper]')) return;
    e.preventDefault();
    pila[pila.length - 1]!.cerrar();
  });
}

/** Registra una capa mientras `abierta` sea true. `cerrar` se llama al pulsar Esc si está arriba. */
export function useCapa(abierta: boolean, cerrar: () => void) {
  const cerrarRef = useRef(cerrar);
  cerrarRef.current = cerrar;

  useEffect(() => {
    if (!abierta) return;
    const capa: Capa = { cerrar: () => cerrarRef.current() };
    const previo = document.activeElement as HTMLElement | null;
    pila.push(capa);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      const i = pila.indexOf(capa);
      if (i >= 0) pila.splice(i, 1);
      if (!pila.length) document.documentElement.style.overflow = '';
      try {
        previo?.focus?.({ preventScroll: true });
      } catch {
        // el elemento ya no existe
      }
    };
  }, [abierta]);
}

/**
 * Mantiene montado el contenido 260 ms después de cerrar para que se vea la animación de salida
 * (el CRM pone `hidden` con setTimeout de 260 ms). Devuelve [montado, visible(.is-open)].
 */
export function useTransicionCapa(abierta: boolean): [boolean, boolean] {
  const [montado, setMontado] = useState(abierta);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (abierta) {
      setMontado(true);
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const t = window.setTimeout(() => setMontado(false), sinMovimiento() ? 0 : 280); // lo que dura la hoja; sin movimiento, al instante (MOT-6)
    return () => window.clearTimeout(t);
  }, [abierta]);

  return [montado, visible];
}
