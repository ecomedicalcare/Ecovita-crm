import { Suspense, lazy } from 'react';
import { cn } from '@/lib/utils';
import { Callado } from '../Fallo';

const EsferaLienzo = lazy(() => import('./EsferaLienzo').then((m) => ({ default: m.EsferaLienzo })));

/** eco-17 · El icono de Eco, el mismo en todos lados. El tamaño lo da `className`; el dibujo baja aparte, después de la página. Si no baja, no se ve nada (eco-19: ya no hay cristal detrás). */
export function IconoEco({ className, quieta, clave, color }: { className?: string; quieta?: boolean; clave?: string; /** Solo en Configuraciones: enseña otro tono. */ color?: string }) {
  return <span aria-hidden="true" data-eco-color={color} className={cn('eco-orbe block', className ?? 'relative')}><Callado nombre="icono-eco"><Suspense fallback={null}><EsferaLienzo quieta={quieta} clave={clave} /></Suspense></Callado></span>;
}
