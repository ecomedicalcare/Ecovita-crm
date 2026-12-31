import { useEffect, useMemo, useState } from 'react';
import { trasPintar } from '@/lib/trasPintar';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { alternarTemaGota, Boton, Icono, IconoLucide, useTema } from '@/kit';
import { moduloDeRuta, tituloDeRuta, MODULOS_MENU, puedeVer } from '../catalogo';
import { useBarra } from '../estado';
import { ponerNavegacion, useNavegacion } from '../navegacion';
import { abrirEco } from '../eco/abrir';
import { IconoEco } from '../eco/IconoEco';
import { useNombreEco, useViveEn } from '../eco/identidad';
import { abrirCrear, accionesCrear, ejecutarCrear } from '../crear';
import { useMarco } from '../useDatosMarco';
import { avisoHeader } from './avisoHeader';
import { Buscador, registrarReciente, type Accion } from './Buscador';
import { BotonCuenta } from '../cuenta/Cuenta';
import { Notificaciones } from './Notificaciones';
import { useNovedadesNuevas } from '../novedades';
import { tituloPestana } from '../marca';
import { abrirAtajos } from '../barra/Atajos';
import { Personalizar } from './Personalizar';
import { cn } from '@/lib/utils';
import { BOTON_CAB } from './clases';
import { InterruptorTema } from './InterruptorTema';
import { PRINCIPALES, TituloMovil } from './TituloMovil';

/**
 * Header del CRM = includes/header-crm.php (v6.0): fijar menú (#sidebarPin) + breadcrumb (grupo) y título; buscador /
 * paleta de comandos; lupa (celular); notificaciones; Personalizar; interruptor de tema; menú de usuario.
 * Arriba del todo va integrado; al bajar toma vidrio esmerilado (html.crm-hdr-stuck, Ronda 61b).
 * Estilos con Tailwind (plan CSS propio, fase B2). Se adapta a su propio ancho (@container): con el menú fijado el
 * contenido es más angosto que la ventana. Va integrada (solo una línea abajo) y al bajar toma vidrio esmerilado
 * del color del fondo (fase B4). `crm-content-header` queda como gancho de las variables y de Personalizar.
 */
export function Encabezado() {
  const { usuario, puede, salir } = useAuth();
  const { fijado, movil, alternarFijado } = useBarra();
  const datos = useMarco();
  const novedades = useNovedadesNuevas();
  const { tema } = useTema();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [buscadorMovil, setBuscadorMovil] = useState(false);
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const modulos = useMemo(() => MODULOS_MENU.filter((m) => puedeVer(m, acceso)), [acceso]);
  const actual = moduloDeRuta(pathname);
  const ecoArriba = useViveEn('cabecera');
  const fijo = fijado && !movil;
  const enApps = useNavegacion() === 'apps';
  const crea = useMemo(() => accionesCrear(acceso).length > 0, [acceso]);

  // El módulo abierto pasa a «Recientes» del buscador
  useEffect(() => {
    if (actual && !actual.soon && actual.k !== 'apps' && modulos.some((m) => m.k === actual.k))
      registrarReciente(actual.k);
  }, [actual, modulos]);

  // Título de la pestaña: «Pacientes · Ecognia»
  useEffect(() => {
    document.title = tituloPestana(tituloDeRuta(pathname, actual));
  }, [actual, pathname]);

  // Aviso al cambiar de tema (onThemeChange del CRM)
  useEffect(() => {
    const al = (e: Event) => {
      const { theme: t, silencioso } = (e as CustomEvent<{ theme: string; silencioso?: boolean }>).detail;
      if (silencioso) return;
      avisoHeader(t === 'dark' ? 'moon' : 'sun', t === 'dark' ? 'Modo oscuro activado' : 'Modo claro activado');
    };
    window.addEventListener('themechange', al);
    return () => window.removeEventListener('themechange', al);
  }, []);

  // Header fijo: al bajar toma vidrio esmerilado
  useEffect(() => {
    let pegado: boolean | null = null;
    let pendiente = false;
    const revisar = () => {
      pendiente = false;
      const p = (window.scrollY || document.documentElement.scrollTop || 0) > 4;
      if (p !== pegado) {
        pegado = p;
        document.documentElement.classList.toggle('crm-hdr-stuck', p);
      }
    };
    const alScroll = () => {
      if (!pendiente) {
        pendiente = true;
        requestAnimationFrame(revisar);
      }
    };
    window.addEventListener('scroll', alScroll, { passive: true });
    const cancelar = trasPintar(revisar); // después de pintar: leer scrollY al montar forzaba un recálculo de estilos
    return () => {
      window.removeEventListener('scroll', alScroll);
      cancelar();
    };
  }, []);

  const nombreEco = useNombreEco();
  // Acciones de crear: la misma lista de la hoja «Crear» (app-3, marco/crear.ts)
  const acciones = useMemo<Accion[]>(
    () => [
      ...accionesCrear(acceso).map((x) => ({
        key: `a-${x.k}`,
        label: x.l,
        icon: x.i,
        kw: `crear nuevo nueva ${x.kw}`,
        run: () => ejecutarCrear(x, navegar),
      })),
      { key: 'a-eco', label: `Preguntarle a ${nombreEco}`, icon: 'message-circle-question', kw: 'ayuda asistente chat como se hace donde esta', run: abrirEco },
      {
        key: 'a-tema',
        label: 'Cambiar a modo claro u oscuro',
        icon: 'sun-moon',
        kw: 'oscuro claro dark modo',
        run: () => alternarTemaGota(),
      },
      {
        key: 'a-menu',
        label: enApps ? 'Volver a la barra lateral' : 'Fijar o soltar menú lateral',
        icon: 'panel-left',
        kw: 'sidebar menu fijar barra lateral',
        run: enApps ? () => ponerNavegacion('lateral') : alternarFijado,
      },
      { key: 'a-atajo', label: 'Atajos de teclado', icon: 'keyboard', kw: 'teclas atajos shortcuts', run: abrirAtajos },
      {
        key: 'a-out',
        label: 'Cerrar sesión',
        icon: 'log-out',
        kw: 'salir logout',
        danger: true,
        run: () => void salir(),
      },
    ],
    [acceso, alternarFijado, salir, navegar, nombreEco, enApps],
  );

  return (
    <header
      className="crm-content-header @container sticky top-2 z-100 mt-2 mb-6 flex flex-nowrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card/60 px-5 py-2.5 transition-[background-color,box-shadow,border-color] dur-entrada in-data-[density=amplia]:mb-8 in-data-[density=compacta]:mb-3.5 in-data-[density=compacta]:py-2 in-[.crm-hdr-stuck]:bg-fondo-pagina/80 in-[.crm-hdr-stuck]:shadow-sm in-[.crm-hdr-stuck]:backdrop-blur-lg in-[.crm-hdr-stuck]:backdrop-saturate-150 in-[[data-glass=off].crm-hdr-stuck]:bg-fondo-pagina in-[[data-glass=off].crm-hdr-stuck]:backdrop-blur-none max-md:gap-2 max-md:px-3 max-sm:top-1 max-sm:mt-1 max-sm:rounded-lg max-sm:py-2 lg:mb-2 lg:px-4 lg:py-1.5 lg:in-data-[density=amplia]:mb-4 lg:in-data-[density=compacta]:mb-1 lg:in-data-[density=compacta]:py-1 print:mb-4 print:shadow-none apaisado:static"
      id="crmHeader"
    >
      <div className="header-title-section flex min-w-0 flex-1 basis-0 items-center gap-4 @max-lg:gap-3">
        <div className="header-page-id flex min-w-0 items-center gap-2.5 xxs:gap-1">
          <button
            className={cn(
              BOTON_CAB,
              'header-menu-toggle aria-pressed:border-primary/45 aria-pressed:bg-accent aria-pressed:text-foreground max-md:hidden! dark:aria-pressed:border-primary-claro/40 animable:transition-transform animable:hover:scale-110 animable:active:scale-95 [&_svg]:transition-transform [&_svg]:dur-entrada aria-pressed:[&_svg]:-scale-x-100',
            )}
            id="sidebarPin"
            title={enApps ? 'Volver a la barra lateral' : fijo ? 'Soltar menú lateral' : 'Fijar menú lateral'}
            aria-label={enApps ? 'Volver a la barra lateral' : fijo ? 'Soltar menú lateral' : 'Fijar menú lateral'}
            aria-pressed={enApps ? undefined : fijo}
            type="button"
            onClick={enApps ? () => ponerNavegacion('lateral') : alternarFijado}
          >
            <IconoLucide n="panel-left" className="crm-ico" />
          </button>
          {/* Vista aplicaciones en escritorio (map-1): sin barra lateral, la cuadrícula vuelve a /apps */}
          {enApps && actual?.k !== 'apps' && (
            <Link to="/apps" className={cn(BOTON_CAB, 'max-md:hidden')} title="Aplicaciones" aria-label="Aplicaciones">
              <IconoLucide n="layout-grid" className="crm-ico" />
            </Link>
          )}
          {/* Solo el área (Inicio, Operaciones, Módulos clínicos…): el título del módulo ya está en su página (Carlos, 19-nov) */}
          <TituloMovil actual={actual} />
          <div className="header-page-texts flex min-w-0 flex-col max-md:hidden">
            <p className="header-page-title m-0 truncate text-sm leading-tight font-semibold text-muted-foreground @max-lg:line-clamp-2 @max-lg:whitespace-normal">
              {!actual ? (
                'Ecognia'
              ) : actual.k === 'apps' ? (
                'Aplicaciones'
              ) : actual.g === 'Inicio' ? (
                actual.k === 'dashboard' ? 'Inicio' : actual.l
              ) : (
                <>
                  {/* Con la vista aplicaciones el área ya está en la barra del módulo (HOM-5) */}
                  <span className={cn('@max-lg:hidden', enApps && 'hidden')}>
                    {actual.g}
                    <span className="mx-1.5 text-muted-foreground/60">›</span>
                  </span>
                  <span className="text-foreground">{actual.l}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      <Buscador
        modulos={modulos}
        acciones={acciones}
        actual={actual?.k ?? ''}
        abiertoMovil={buscadorMovil}
        setAbiertoMovil={setBuscadorMovil}
      />

      <div className="crm-header-actions flex flex-1 basis-0 flex-nowrap items-center justify-end gap-3 max-md:flex-none max-sm:gap-1 xxs:gap-1 [&>.eco-cuenta-btn]:mr-2">
        {/* Escritorio: «Crear» abre la misma hoja que el + del celular (app-3); en /apps va junto a su buscador */}
        {crea && actual?.k !== 'apps' && (
          <Boton
            variante="soft"
            tamano="sm"
            icono="plus"
            className="max-md:hidden pointer-coarse:h-11"
            onClick={abrirCrear}
            aria-haspopup="dialog"
          >
            Crear
          </Boton>
        )}
        <button
          className={cn(BOTON_CAB, 'crm-header-notif-btn hdr-search-btn hidden @max-3xl:grid')}
          id="hdrSearchBtn"
          type="button"
          title="Buscar"
          aria-label="Buscar módulo o acción"
          onClick={(e) => {
            e.stopPropagation();
            setBuscadorMovil(true);
          }}
        >
          <Icono n="search" />
        </button>
        {/* En el celular, dentro de un módulo (y en pantallas de menos de 360 px) no cabe junto al título: ahí Eco está en el menú de la cuenta */}
        <button className={cn(BOTON_CAB, 'eco-boton max-xs:hidden', !ecoArriba && 'hidden', !PRINCIPALES.has(pathname.replace(/(.)\/+$/, '$1')) && 'max-md:hidden')} type="button" title={`Preguntarle a ${nombreEco}`} aria-label={`Preguntarle a ${nombreEco}`} aria-haspopup="dialog" onClick={abrirEco}>
          <IconoEco className="eco-vuela-poco relative size-7 animable:animate-eco-flota" />
        </button>
        <Notificaciones
          contadores={datos?.contadores ?? null}
          verLogs={puede('puede_ver_logs')}
          cuota={datos?.avisosCuota}
          ncf={datos?.avisosNcf}
          avisosPos={datos?.avisosPos}
          avisosPonche={datos?.avisosPonche}
          avisosHonorarios={datos?.avisosHonorarios}
          avisosRecorridos={datos?.avisosRecorridos}
          novedades={novedades}
        />
        <Personalizar />
        <InterruptorTema oscuro={tema === 'dark'} />
        <BotonCuenta />
      </div>
    </header>
  );
}
