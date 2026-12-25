import { useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { telonAbrir, telonActivo } from '@/lib/telon';
import { entradaCrm } from './entrada';
import { precargarModulos } from '@/modulos/cargarPantalla';
import { Aparicion } from './Aparicion';
import { BarraLateral } from './barra/BarraLateral';
import { BarraInferior } from './BarraInferior';
import { HojaCrear } from './apps/HojaCrear';
import { Eco } from './eco/Eco';
import { Encabezado } from './encabezado/Encabezado';
import { RedPantalla } from './Fallo';
import { ProveedorBarra } from './estado';
import { SinConexion } from './SinConexion';
import { escucharPrecarga } from './precarga';
import { escucharNavegacion, terminarProgreso } from './progreso';
import { avisarRuta, escucharTransiciones, ponerScroll, soltarAlturaSostenida, sostenerAltura } from './transicion';
import { DatosMarcoCtx, useDatosMarco } from './useDatosMarco';
import { AvisoPrivacidad } from './legal/AvisoPrivacidad';
import { moduloDeRuta, rutaDe } from './catalogo';
import { claseApp } from './apps/colores';
import { cn } from '@/lib/utils';
import { ORDEN_CELULAR } from '@/kit/goo/secciones';

/**
 * Marco de todas las páginas = la estructura de cada página del CRM:
 * <div class="crm-layout"> sidebar.php · <div class="crm-main-content"> header-crm.php · página </div></div>
 * Sin pie (Carlos, 5-dic-2026, como los CRM de referencia): Ayuda y Privacidad van en el menú de la cuenta
 * (docs/auditoria/marco-referentes.md). Los datos del marco se piden una vez aquí y los comparten la barra y el header.
 */
export function Marco() {
  const datos = useDatosMarco();
  useEffect(() => escucharNavegacion(), []);
  useEffect(() => escucharPrecarga(), []);
  // Navegación SPA con View Transitions y la altura de cada pantalla al volver (transicion.ts)
  const navegar = useNavigate(), { pathname, search } = useLocation();
  useEffect(() => escucharTransiciones(navegar), [navegar]);
  // La altura solo se pone al cambiar de pantalla; cambiar un filtro, una pestaña o una vista (?vista, ?tab…) no mueve la página
  // (pedido de Carlos, 21-nov-2026: «Por paciente | Por estudio», Urgentes, ECO/RX y las pestañas la subían).
  const previa = useRef(pathname), primera = useRef(true);
  useLayoutEffect(() => {
    // Al montar no hay altura que sostener: medirla ahí forzaba un recálculo de estilos antes del primer pintado
    if (primera.current) primera.current = false;
    else if (previa.current !== pathname) { previa.current = pathname; soltarAlturaSostenida(); ponerScroll(); } else sostenerAltura();
    avisarRuta();
    // Personalizar: el panel (inicio) y las demás páginas pueden tener fondos distintos
    document.documentElement.setAttribute('data-pz-inicio', pathname === '/' || pathname === '/inicio' ? '1' : '0');
  }, [pathname, search]);
  useLayoutEffect(() => { ponerScroll(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Si se llega con el telón puesto (al abrir la app o al entrar): la E vuela al logo del menú y descubre el sistema
  // y, al terminar, el pulso neuronal de entrada recorre el CRM (entrada.ts)
  useEffect(() => { const conTelon = telonActivo(); void telonAbrir('.crm-sidebar-logo').then(() => conTelon && entradaCrm()); }, []);
  // Las demás pantallas se bajan en cola cuando la actual ya cargó (cargarPantalla.ts), así cada módulo abre al instante
  useEffect(() => precargarModulos(), []);
  // Módulo abierto desde Apps (app-4b, Carlos 12-dic-2026): <main> lleva su color (--app) y data-app; en el celular sus
  // secciones (PestanasGoo) salen como íconos de ese color. Inicio, Agenda y Pacientes están en la barra: no lo llevan.
  const mod = moduloDeRuta(pathname);
  const app = mod && !['apps', 'agenda', 'pacientes', 'inicio'].includes(mod.k) ? mod.k : undefined;
  // Página raíz del módulo: la barra de arriba ya muestra su nombre, así que en el celular su h1 queda solo para lectores (app-7 P3)
  const raiz = mod && mod.k !== 'dashboard' && rutaDe(mod) === pathname.replace(/(.)\/+$/, '$1') ? '' : undefined;
  return (
    <DatosMarcoCtx.Provider value={datos}>
      <ProveedorBarra>
        <div className="crm-layout relative flex min-h-screen">
          <BarraLateral />
          <div className="crm-main-content flex min-h-screen min-w-0 flex-1 flex-col transition-[margin] duration-400 ease-suave motion-reduce:transition-none md:ml-21 md:peer-[.pinned]/barra:ml-58 lg:peer-[.pinned]/barra:ml-61.5 xl:peer-[.pinned]/barra:ml-65 2xl:peer-[.pinned]/barra:ml-71.25 print:ml-0">
            <Encabezado />
            <main data-marco data-app={app} data-raiz={raiz} className={cn('min-w-0 p-4 max-md:pb-24 md:px-6 md:pb-6 lg:pt-1', ORDEN_CELULAR, app && claseApp(app))}>
              <Aparicion>
                <RedPantalla><Outlet /></RedPantalla>
              </Aparicion>
            </main>
          </div>
        </div>
        <BarraInferior />
        <HojaCrear />
        <Eco />
        <SinConexion />
        <AvisoPrivacidad />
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
