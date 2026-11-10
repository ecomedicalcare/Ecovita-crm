import { Outlet } from 'react-router-dom';
import { BarraLateral } from './barra/BarraLateral';
import { EncabezadoProvisional } from './EncabezadoProvisional';
import { ProveedorBarra } from './estado';

/**
 * Marco de todas las páginas = la estructura de cada página del CRM:
 *   <div class="crm-layout"> sidebar.php · <div class="crm-main-content"> header-crm.php · página · footer.php </div></div>
 * El header completo y el footer llegan en la ronda kit-3c.
 */
export function Marco() {
  return (
    <ProveedorBarra>
      <div className="crm-layout">
        <BarraLateral />
        <div className="crm-main-content">
          <EncabezadoProvisional />
          <main className="min-w-0 p-4 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </ProveedorBarra>
  );
}
