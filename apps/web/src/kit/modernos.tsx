import { useEffect, useRef, type HTMLAttributes, type RefObject } from 'react';
import diccionario from './iconos/diccionario.json';
import { ILUSTRACIONES } from './iconos/ilustraciones.generado';
import { sinMovimiento } from './formato';

/**
 * Resto de crm-modern.js (CrmModern): ilustraciones 3D de estado vacío, brillo que sigue al cursor
 * y conversión de <i data-lucide> en HTML que llega como texto (plantillas, contenido guardado).
 */

let uid = 0;

/** Ilustración 3D de estado vacío = CrmModern.illustration('empty-calendar' | 'empty-chart'). */
export function Ilustracion({ nombre, etiqueta }: { nombre: string; etiqueta?: string }) {
  const def = ILUSTRACIONES[nombre];
  const id = useRef(0);
  if (!id.current) id.current = ++uid; // ids de degradado únicos por ilustración, como en el CRM
  if (!def) return null;
  return (
    <svg
      className="crm-illus"
      viewBox="0 0 160 132"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={etiqueta ?? def.etiqueta}
      // SVG fijo copiado del CRM (no viene del usuario)
      dangerouslySetInnerHTML={{ __html: def.svg(id.current) }}
    />
  );
}

const PUNTERO = typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/**
 * Brillo que sigue al cursor = <div data-crm-glow-group>: cada hijo directo recibe --mx y --my (px)
 * y su CSS decide cómo usarlos. Sin efecto en táctil ni con «reducir movimiento». Máx. 1 cambio por cuadro.
 */
export function GrupoGlow({ children, ...resto }: HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grupo = ref.current;
    if (!grupo || sinMovimiento() || !PUNTERO) return;
    let raf = 0;
    let ultimo: PointerEvent | null = null;
    const pintar = () => {
      raf = 0;
      const t = (ultimo?.target as Element | null)?.closest?.('[data-crm-glow-group] > *') as HTMLElement | null;
      if (!t || !grupo.contains(t) || !ultimo) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--mx', `${ultimo.clientX - r.left}px`);
      t.style.setProperty('--my', `${ultimo.clientY - r.top}px`);
    };
    const mover = (e: PointerEvent) => {
      ultimo = e;
      if (!raf) raf = requestAnimationFrame(pintar);
    };
    grupo.addEventListener('pointermove', mover, { passive: true });
    return () => {
      grupo.removeEventListener('pointermove', mover);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={ref} data-crm-glow-group="" {...resto}>
      {children}
    </div>
  );
}

const { iconos, alias } = diccionario as { iconos: Record<string, string>; alias: Record<string, string> };

/**
 * Convierte cada <i data-lucide="x"> dentro de `raiz` en su <svg> (CrmModern.icons), con las mismas clases
 * («lucide lucide-x» + las que tenía) y conservando sus demás atributos. Para HTML que llega como texto.
 */
export function hidratarIconos(raiz: ParentNode) {
  raiz.querySelectorAll<HTMLElement>('[data-lucide]').forEach((el) => {
    if (!el.parentNode || el.tagName.toLowerCase() === 'svg') return;
    const nombre = el.getAttribute('data-lucide') ?? '';
    const interior = iconos[nombre] ?? iconos[alias[nombre] ?? ''];
    if (!interior) return;
    const caja = document.createElement('div');
    caja.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${interior}</svg>`;
    const svg = caja.firstElementChild!;
    svg.setAttribute('class', ['lucide', `lucide-${nombre}`, el.getAttribute('class')].filter(Boolean).join(' '));
    for (const a of [...el.attributes]) if (a.name !== 'class' && a.name !== 'data-lucide') svg.setAttribute(a.name, a.value);
    if (!svg.hasAttribute('aria-hidden')) svg.setAttribute('aria-hidden', 'true');
    el.parentNode.replaceChild(svg, el);
  });
}

/** Hidrata los íconos de un contenedor cada vez que cambia `clave` (p. ej. el HTML que se pinta). */
export function useHidratarIconos(ref: RefObject<HTMLElement | null>, clave: unknown) {
  useEffect(() => {
    if (ref.current) hidratarIconos(ref.current);
  }, [ref, clave]);
}
