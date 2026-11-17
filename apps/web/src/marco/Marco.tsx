import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { telonAbrir } from '@/lib/telon';
import { precargarModulos } from '@/modulos/registro';
import { Aparicion } from './Aparicion';
import { BarraLateral } from './barra/BarraLateral';
import { Encabezado } from './encabezado/Encabezado';
import { RedPantalla } from './Fallo';
import { ProveedorBarra } from './estado';
import { Pie } from './Pie';
import { escucharPrecarga } from './precarga';
import { escucharNavegacion, terminarProgreso } from './progreso';
import { DatosMarcoCtx, useDatosMarco } from './useDatosMarco';

/**
 * Marco de todas las páginas = la estructura de cada página del CRM:
 *   <div class="crm-layout"> sidebar.php · <div class="crm-main-content"> header-crm.php · página · footer.php </div></div>
 * Los datos del marco (clínica, contadores, foto) se piden una vez aquí y los comparten la barra, el header y el pie.
 */
export function Marco() {
  const datos = useDatosMarco();
  useEffect(() => escucharNavegacion(), []);
  useEffect(() => escucharPrecarga(), []);
  // Si se llega con el telón puesto (al abrir la app o al entrar): la E vuela al logo del menú y descubre el sistema
  useEffect(() => void telonAbrir('.crm-sidebar-logo'), []);
  // Carga única: al entrar al sistema se descargan todas las pantallas, así cada módulo abre al instante
  useEffect(() => precargarModulos(), []);
  return (
    <DatosMarcoCtx.Provider value={datos}>
      <ProveedorBarra>
        <div className="crm-layout">
          <BarraLateral />
          <div className="crm-main-content">
            <Encabezado />
            <main className="min-w-0 p-4 md:p-6">
              <Aparicion>
                <RedPantalla><Outlet /></RedPantalla>
              </Aparicion>
            </main>
            <Pie />
          </div>
        </div>
      </ProveedorBarra>
    </DatosMarcoCtx.Provider>
  );
}

/**
 * Va dentro del <Suspense> de cada pantalla: se dibuja cuando la pantalla nueva ya se descargó y se pintó,
 * y ahí termina la barra de progreso (en el CRM termina al cargar la página nueva).
 */
export function FinDeNavegacion() {
  const { pathname } = useLocation();
  useEffect(() => terminarProgreso(), [pathname]);
  return null;
}
