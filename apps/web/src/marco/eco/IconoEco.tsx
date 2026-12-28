import { Suspense, lazy } from 'react';
import { cn } from '@/lib/utils';

const EsferaLienzo = lazy(() => import('./EsferaLienzo').then((m) => ({ default: m.EsferaLienzo })));

/** eco-17 · El icono de Eco, el mismo en todos lados. El tamaño lo da `className`; el dibujo baja aparte, después de la página. */
export function IconoEco({ className, quieta, clave, color }: { className?: string; quieta?: boolean; clave?: string; /** Solo en Configuraciones: enseña otro tono. */ color?: string }) {
  return <span aria-hidden="true" data-eco-color={color} className={cn('eco-orbe block', className ?? 'relative')}><Suspense fallback={null}><EsferaLienzo quieta={quieta} clave={clave} /></Suspense></span>;
}
