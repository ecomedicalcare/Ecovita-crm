import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { telonAbrir, telonActivo } from '@/lib/telon';
import { entradaCrm } from './entrada';
import { precargarModulos } from '@/modulos/cargarPantalla';
import { paginasPrecargables } from '@/modulos/precargables';
import { useAuth } from '@/auth/AuthContext';
import { Aparicion } from './Aparicion';
import { BarraLateral } from './barra/BarraLateral';
import { BarraInferior } from './BarraInferior';
import { CrearPerezosa } from './apps/CrearPerezosa';
import { Eco } from './eco/Eco';
import { Encabezado } from './encabezado/Encabezado';
import { Callado, RedPantalla } from './Fallo';
import { ProveedorBarra } from './estado';
import { useNavegacion } from './navegacion';
import { SinConexion } from './SinConexion';
import { escucharPrecarga } from './precarga';
import { escucharNavegacion, terminarProgreso } from './progreso';
import { enfocarPantalla } from './focoPantalla';
import { deslizarContenido } from './deslizar';
import { escucharScroll, ponerScroll, soltarAlturaSostenida, sostenerAltura } from './transicion';
import { DatosMarcoCtx, useDatosMarco } from './useDatosMarco';
import { AvisoPrivacidad } from './legal/AvisoPrivacidad';
import { moduloDeRuta, rutaDe } from './catalogo';
import { claseApp } from './apps/colores';
import { cn } from '@/lib/utils';
import { ORDEN_CELULAR } from '@/kit/goo/secciones';

/** Barra del módulo de la vista aplicaciones (map-3): perezosa, solo la baja quien navega así (presupuesto de peso). */
const ConfirmarIdentidad = lazy(() => import('./cuenta/ConfirmarIdentidad').then((m) => ({ default: m.ConfirmarIdentidad })));
const BarraModulo = lazy(() => import('./apps/BarraModulo').then((m) => ({ default: m.BarraModulo })));

/** Margen del contenido junto al menú lateral; la vista aplicaciones (map-1) va sin él, a todo el ancho. */
const MARGEN_BARRA = 'md:ml-21 md:peer-[.pinned]/barra:ml-58 lg:peer-[.pinned]/barra:ml-61.5 xl:peer-[.pinned]/barra:ml-65 2xl:peer-[.pinned]/barra:ml-71.25';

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
  // La altura de cada pantalla al volver (transicion.ts)
  const { pathname, search } = useLocation();
  useEffect(() => escucharScroll(), []);
  // La altura solo se pone al cambiar de pantalla; cambiar un filtro, una pestaña o una vista (?vista, ?tab…) no mueve la página
  // (pedido de Carlos, 21-nov-2026: «Por paciente | Por estudio», Urgentes, ECO/RX y las pestañas la subían).
  const previa = useRef(pathname), primera = useRef(true);
  useLayoutEffect(() => {
    // Al montar no hay altura que sostener: medirla ahí forzaba un recálculo de estilos antes del primer pintado
    if (primera.current) primera.current = false;
    else if (previa.current !== pathname) { previa.current = pathname; soltarAlturaSostenida(); ponerScroll(); enfocarPantalla(); } else sostenerAltura();
    // Personalizar: el panel (inicio) y las demás páginas pueden tener fondos distintos
    document.documentElement.setAttribute('data-pz-inicio', pathname === '/' || pathname === '/inicio' ? '1' : '0');
  }, [pathname, search]);
  useLayoutEffect(() => { ponerScroll(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Si se llega con el telón puesto (al abrir la app o al entrar): la E vuela al logo del menú y descubre el sistema
  // y, al terminar, el pulso neuronal de entrada recorre el CRM (entrada.ts)
  useEffect(() => { const conTelon = telonActivo(); void telonAbrir('.crm-sidebar-logo').then(() => conTelon && entradaCrm()); }, []);
  // Las demás pantallas se bajan en cola cuando la actual ya cargó (cargarPantalla.ts), así cada módulo abre al instante
  const { puede, usuario } = useAuth();
  useEffect(() => precargarModulos(paginasPrecargables(puede, usuario?.rol)), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Módulo abierto desde Apps (app-4b, Carlos 12-dic-2026): <main> lleva su color (--app) y data-app; en el celular sus
  // secciones (PestanasGoo) salen como íconos de ese color. Inicio, Agenda y Pacientes están en la barra: no lo llevan.
  // Fijar o soltar el menú: el margen cambia de una vez y el contenido se desliza (deslizar.ts)
  const contenido = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const barra = document.querySelector<HTMLElement>('.crm-sidebar');
    return contenido.current && barra ? deslizarContenido(contenido.current, barra) : undefined;
  }, []);
  const mod = moduloDeRuta(pathname);
  const enApps = useNavegacion() === 'apps';
  const app = mod && !['apps', 'agenda', 'pacientes', 'inicio'].includes(mod.k) ? mod.k : undefined;
  // Página raíz del módulo: la barra de arriba ya muestra su nombre, así que en el celular su h1 queda solo para lectores (app-7 P3)
  const raiz = mod && mod.k !== 'dashboard' && rutaDe(mod) === pathname.replace(/(.)\/+$/, '$1') ? '' : undefined;
  return (
    <DatosMarcoCtx.Provider value={datos}>
      <ProveedorBarra>
        {/* HOM-009: con el teclado, el primer Tab ofrece saltar el menú y la cabecera */}
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-2000 focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:font-semibold focus:text-foreground focus:shadow-elev-2 focus:outline-2 focus:outline-ring">
          Saltar al contenido
        </a>
        <div className="crm-layout relative flex min-h-screen">
          <BarraLateral />
          <div ref={contenido} className={cn('crm-main-content flex min-h-screen min-w-0 flex-1 flex-col print:ml-0', !enApps && MARGEN_BARRA)}>
            <Encabezado />
            <main id="contenido" tabIndex={-1} data-marco data-app={app} data-raiz={raiz} className={cn('min-w-0 p-4 outline-none max-md:pb-24 md:px-6 md:pb-6 lg:pt-1', ORDEN_CELULAR, app && claseApp(app))}>
              {enApps && <Callado nombre="barra-modulo"><Suspense fallback={null}><BarraModulo /></Suspense></Callado>}
              <Aparicion>
                <RedPantalla><Outlet /></RedPantalla>
              </Aparicion>
            </main>
          </div>
        </div>
        <BarraInferior />
        <Callado nombre="crear"><CrearPerezosa /></Callado>
        <Callado nombre="eco"><Eco /></Callado>
        <SinConexion />
        <Callado nombre="confirmar"><Suspense fallback={null}><ConfirmarIdentidad /></Suspense></Callado>
        <Callado nombre="privacidad"><AvisoPrivacidad /></Callado>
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
