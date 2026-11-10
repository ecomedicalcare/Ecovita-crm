import { IconoLucide } from '@/kit';
import { useBarra } from './estado';

/**
 * Encabezado PROVISIONAL hasta la ronda kit-3c (header-crm.php completo: título, buscador, clima, notificaciones,
 * tema, Personalizar, perfil y Eco). Por ahora solo trae el botón #sidebarPin del header del CRM, que fija o suelta el
 * menú en escritorio y lo abre en celular.
 */
export function EncabezadoProvisional() {
  const { fijado, movil, alternarFijado } = useBarra();
  const fijo = fijado && !movil;
  return (
    <header className="crm-content-header">
      <button
        className={`header-menu-toggle${fijo ? ' is-pinned' : ''}`}
        id="sidebarPin"
        title="Fijar menú"
        aria-label="Fijar/desfijar menú lateral"
        aria-pressed={fijo}
        type="button"
        onClick={alternarFijado}
      >
        <IconoLucide n="panel-left" className="crm-ico" />
      </button>
    </header>
  );
}
