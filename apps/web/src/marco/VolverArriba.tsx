import { useEffect, useState } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';

const REDUCIDO = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Botón flotante «Volver arriba»: aparece pasados 600 px (se quedó al quitar el pie, Carlos 5-dic-2026). */
export function VolverArriba() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const ver = () => setOn(window.scrollY > 600);
    window.addEventListener('scroll', ver, { passive: true });
    ver();
    return () => window.removeEventListener('scroll', ver);
  }, []);
  return (
    <button
      type="button"
      aria-label="Volver arriba"
      title="Volver arriba"
      onClick={() => window.scrollTo({ top: 0, behavior: REDUCIDO ? 'auto' : 'smooth' })}
      className={cn(
        'fixed right-5 bottom-5 z-900 grid size-11 cursor-pointer place-items-center rounded-2xl border border-border bg-card/90 text-muted-foreground shadow-lg backdrop-blur-md transition-[opacity,transform,color] duration-150 ease-out hover:text-foreground max-sm:right-3.5 max-sm:bottom-3.5 print:hidden [&_.crm-ico]:size-5',
        on ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3.5 opacity-0',
      )}
    >
      <Icono n="arrow-up" />
    </button>
  );
}
