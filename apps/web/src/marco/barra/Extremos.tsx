import { Link, useLocation } from 'react-router-dom';
import { IconoLucide, useTema } from '@/kit';
import { InterruptorTema } from '../encabezado/InterruptorTema';
import { cn } from '@/lib/utils';
import { moduloPorClave, puedeVer, rutaDeClave, type Acceso } from '../catalogo';
import { useBarra } from '../estado';
import { ITEM, ITEM_ACTIVO } from './clases';

/**
 * Pie del menú lateral (Carlos, 6-dic-2026): «Vista aplicaciones» (12-dic-2026, en el celular es la pestaña Apps de
 * la barra de abajo) y Configuración. La cuenta no se repite aquí (está en la burbuja del
 * encabezado), el buscador queda en el encabezado y el botón de colapsar también. En el celular, al abrirlo con «Más»,
 * lleva el interruptor de tema (en pantallas grandes está en el encabezado).
 */
export const abrirBuscador = () => window.dispatchEvent(new Event('eco:buscar'));

export function PieBarra({ acceso }: { acceso: Acceso }) {
  const { pathname } = useLocation();
  const { cerrar } = useBarra();
  const { tema } = useTema();
  const cfg = moduloPorClave.get('configuracion');
  const verCfg = !!cfg && puedeVer(cfg, acceso);
  const enCfg = pathname.startsWith('/configuracion');
  const enApps = pathname === '/apps';
  return (
    <div className="grid border-t border-barra-linea pt-1.5 pb-2.5">
      <div className="mx-3 flex min-h-11 items-center justify-between gap-2 py-1 pr-1 pl-4 text-sm text-barra/70 md:hidden">
        <span>Modo oscuro</span>
        <InterruptorTema oscuro={tema === 'dark'} />
      </div>
      <Link
        to="/apps"
        className={cn('crm-nav-item max-md:hidden', ITEM, enApps && ITEM_ACTIVO)}
        aria-current={enApps ? 'page' : undefined}
        aria-label="Vista aplicaciones"
        data-tip="Vista aplicaciones"
        onClick={cerrar}
      >
        <IconoLucide n="layout-grid" className="icon" />
        <span className="text">Vista aplicaciones</span>
      </Link>
      {verCfg && (
        <Link
          to={rutaDeClave('configuracion')}
          className={cn('crm-nav-item', ITEM, enCfg && ITEM_ACTIVO)}
          aria-current={enCfg ? 'page' : undefined}
          aria-label="Configuración"
          data-tip="Configuración"
          onClick={cerrar}
        >
          <IconoLucide n="settings" className="icon" />
          <span className="text">Configuración</span>
        </Link>
      )}
    </div>
  );
}
