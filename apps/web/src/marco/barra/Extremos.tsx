import { Link, useLocation } from 'react-router-dom';
import { IconoLucide } from '@/kit';
import { cn } from '@/lib/utils';
import { moduloPorClave, puedeVer, rutaDeClave, type Acceso } from '../catalogo';
import { useBarra } from '../estado';
import { ITEM, ITEM_ACTIVO } from './clases';

/**
 * Pie del menú lateral (Carlos, 6-dic-2026): solo Configuración. La cuenta no se repite aquí (está en la burbuja del
 * encabezado), el buscador queda en el encabezado y el botón de colapsar también.
 */
export const abrirBuscador = () => window.dispatchEvent(new Event('eco:buscar'));

export function PieBarra({ acceso }: { acceso: Acceso }) {
  const { pathname } = useLocation();
  const { cerrar } = useBarra();
  const cfg = moduloPorClave.get('configuracion');
  if (!cfg || !puedeVer(cfg, acceso)) return null;
  const enCfg = pathname.startsWith('/configuracion');
  return (
    <div className="grid border-t border-barra-linea pt-1.5 pb-2.5">
      <Link to={rutaDeClave('configuracion')} className={cn('crm-nav-item', ITEM, enCfg && ITEM_ACTIVO)} aria-current={enCfg ? 'page' : undefined} data-tip="Configuración" onClick={cerrar}>
        <IconoLucide n="settings" className="icon" />
        <span className="text">Configuración</span>
      </Link>
    </div>
  );
}
