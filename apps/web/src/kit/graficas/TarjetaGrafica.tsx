import type { ReactNode } from 'react';
import * as C from './clases';
import { cn } from '@/lib/utils';
import { Icono } from '../Icono';
import { ConmutadorVista } from './ConmutadorVista';
import { useVista3D, type Vista } from './useVista3D';

/**
 * Tarjeta de una gráfica de barras o de calor (§1i): ícono, título, subtítulo y, a la derecha, el `ConmutadorVista`
 * (2D · 3D y Girar) más las acciones que se pasen (menú ⋯). La vista se recuerda con `useVista3D(clave)`; la clave
 * la arma el módulo con el id del usuario. El contenido recibe (vista, giro).
 * `sinVista` (ui-5): para línea, dona y área, que no llevan 3D; la tarjeta se ve igual pero sin el conmutador.
 */
export function TarjetaGrafica({ clave, titulo, sub, icono, acciones, sinVista = false, className = '', children }: {
  clave: string; sinVista?: boolean; titulo: string; sub?: string; icono?: string; acciones?: ReactNode; className?: string;
  children: (vista: Vista, giro: boolean) => ReactNode;
}) {
  const [vista, setVista, giro, girar] = useVista3D(clave);
  return (
    <article className={cn('ck-card', C.GRAFCARD, className)}>
      <header className={C.GRAFCARD_CAB}>
        {icono && <span className={C.GRAFCARD_ICO} aria-hidden="true"><Icono n={icono} /></span>}
        <div className={C.GRAFCARD_TIT}><h3>{titulo}</h3>{sub && <p>{sub}</p>}</div>
        <div className={C.GRAFCARD_HER}>{!sinVista && <ConmutadorVista vista={vista} onVista={setVista} onGirar={girar} />}{acciones}</div>
      </header>
      {children(vista, giro)}
    </article>
  );
}
