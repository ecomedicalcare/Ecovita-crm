import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { alternarTemaGota, Icono, IconoLucide, useTema } from '@/kit';
import { moduloDeRuta, tituloDeRuta, moduloPorClave, MODULOS_MENU, puedeVer, rutaDe } from '../catalogo';
import { useBarra } from '../estado';
import { abrirModalNuevaCita, hayModalNuevaCita } from '../nuevaCita';
import { useMarco } from '../useDatosMarco';
import { Ambiente } from './Ambiente';
import { avisoHeader } from './avisoHeader';
import { Buscador, registrarReciente, type Accion } from './Buscador';
import { BotonCuenta } from '../cuenta/Cuenta';
import { Notificaciones } from './Notificaciones';
import { tituloPestana } from '../marca';
import { abrirAtajos } from '../barra/Atajos';
import { Personalizar } from './Personalizar';
import { cn } from '@/lib/utils';
import { BOTON_CAB } from './clases';
import { InterruptorTema } from './InterruptorTema';

/**
 * Header del CRM = includes/header-crm.php (v6.0): fijar menú (#sidebarPin) + breadcrumb (grupo) y título; buscador /
 * paleta de comandos; clima y reloj; lupa (celular); notificaciones; Personalizar; interruptor de tema; menú de usuario.
 * Arriba del todo va integrado; al bajar toma vidrio esmerilado (html.crm-hdr-stuck, Ronda 61b).
 * Estilos con Tailwind (plan CSS propio, fase B2). Se adapta a su propio ancho (@container): con el menú fijado el
 * contenido es más angosto que la ventana. Va integrada (solo una línea abajo) y al bajar toma vidrio esmerilado
 * del color del fondo (fase B4). `crm-content-header` queda como gancho de las variables y de Personalizar.
 */
export function Encabezado() {
  const { usuario, puede, salir } = useAuth();
  const { fijado, movil, alternarFijado } = useBarra();
  const datos = useMarco();
  const { tema } = useTema();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [buscadorMovil, setBuscadorMovil] = useState(false);
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const modulos = useMemo(() => MODULOS_MENU.filter((m) => puedeVer(m, acceso)), [acceso]);
  const actual = moduloDeRuta(pathname);
  const fijo = fijado && !movil;

  // El módulo abierto pasa a «Recientes» del buscador
  useEffect(() => {
    if (actual && !actual.soon && modulos.some((m) => m.k === actual.k)) registrarReciente(actual.k);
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
    revisar();
    return () => window.removeEventListener('scroll', alScroll);
  }, []);

  // «Nueva cita» salió del menú lateral (más espacio para los módulos): ahora es un botón del header
  const nuevaCita = useCallback(
    // Auditoría etapa 1 #5: sin modal registrado, abre la Agenda con «Nueva cita» (?nueva=1), no solo la Agenda
    () => (hayModalNuevaCita() ? abrirModalNuevaCita() : navegar(`${rutaDe(moduloPorClave.get('agenda') ?? { k: 'agenda', u: 'agenda' })}?nueva=1`)),
    [navegar],
  );

  const acciones = useMemo<Accion[]>(
    () => [
      ...(puede('puede_crear_citas')
        ? [{ key: 'a-cita', label: 'Nueva cita', icon: 'calendar-plus', kw: 'agendar crear cita', run: nuevaCita }]
        : []),
      // Documentos médicos (ya migrados): se crean aquí mismo, en su módulo
      ...(puede('puede_crear_indicaciones')
        ? [
            { key: 'a-receta', label: 'Nueva receta', icon: 'pill', kw: 'receta prescribir medicamento crear', run: () => navegar('/recetas?nueva=receta') },
            { key: 'a-orden', label: 'Nueva orden de estudio o laboratorio', icon: 'clipboard-list', kw: 'orden estudio imagen laboratorio analisis crear', run: () => navegar('/ordenes?nueva=1') },
            { key: 'a-ref', label: 'Nuevo referimiento', icon: 'send', kw: 'referimiento interconsulta referir referencia crear', run: () => navegar('/ordenes?nueva=1') },
          ]
        : []),
      ...(puede('puede_crear_certificados')
        ? [{ key: 'a-cert', label: 'Nuevo certificado', icon: 'scroll-text', kw: 'certificado medico crear emitir', run: () => navegar('/certificados?nuevo=1') }]
        : []),
      { key: 'a-tema', label: 'Cambiar tema claro / oscuro', icon: 'sun-moon', kw: 'oscuro claro dark modo', run: () => alternarTemaGota() },
      { key: 'a-menu', label: 'Fijar o soltar el menú lateral', icon: 'panel-left', kw: 'sidebar menu fijar', run: alternarFijado },
      { key: 'a-atajo', label: 'Atajos de teclado', icon: 'keyboard', kw: 'teclas atajos shortcuts', run: abrirAtajos },
      { key: 'a-out', label: 'Cerrar sesión', icon: 'log-out', kw: 'salir logout', danger: true, run: () => void salir() },
    ],
    [puede, nuevaCita, alternarFijado, salir, navegar],
  );

  return (
    <header
      className="crm-content-header @container sticky top-0 z-100 mb-6 flex border-b border-border/80 transition-[background-color,box-shadow,border-radius,border-color] duration-300 in-[.crm-hdr-stuck]:rounded-b-2xl in-[.crm-hdr-stuck]:border-transparent in-[.crm-hdr-stuck]:bg-fondo-pagina/80 in-[.crm-hdr-stuck]:shadow-cabecera in-[.crm-hdr-stuck]:backdrop-blur-lg in-[.crm-hdr-stuck]:backdrop-saturate-150 dark:in-[.crm-hdr-stuck]:shadow-cabecera-oscuro in-[[data-glass=off].crm-hdr-stuck]:bg-fondo-pagina in-[[data-glass=off].crm-hdr-stuck]:backdrop-blur-none print:shadow-none flex-nowrap items-center justify-between gap-4 px-1 py-4 max-md:py-3 max-sm:py-2.5 in-data-[density=amplia]:mb-8 in-data-[density=compacta]:mb-3.5 in-data-[density=compacta]:py-2 print:mb-4"
      id="crmHeader"
    >
      <div className="header-title-section flex min-w-0 shrink items-center gap-4 @max-lg:grow @max-lg:gap-3">
        <div className="header-page-id flex min-w-0 items-center gap-2.5 xxs:gap-1">
          <button
            className={cn(
              BOTON_CAB,
              'header-menu-toggle max-sm:size-8 aria-pressed:border-primary/45 aria-pressed:bg-accent aria-pressed:text-primary dark:aria-pressed:border-primary-claro/40 dark:aria-pressed:text-primary-claro animable:transition-transform animable:hover:scale-110 animable:active:scale-95 [&_svg]:transition-transform [&_svg]:duration-300 aria-pressed:[&_svg]:-scale-x-100',
            )}
            id="sidebarPin"
            title="Fijar menú"
            aria-label="Fijar/desfijar menú lateral"
            aria-pressed={fijo}
            type="button"
            onClick={alternarFijado}
          >
            <IconoLucide n="panel-left" className="crm-ico" />
          </button>
          {/* Solo el área (Inicio, Operaciones, Módulos clínicos…): el título del módulo ya está en su página (Carlos, 19-nov) */}
          <div className="header-page-texts flex min-w-0 flex-col">
            <p className="header-page-title m-0 truncate text-xl leading-tight font-extrabold tracking-tight text-foreground @max-lg:line-clamp-2 @max-lg:text-sm @max-lg:whitespace-normal">
              <span
                className="header-page-dot relative mx-2 inline-block size-1.75 rounded-full bg-primary align-middle ring-3 ring-primary/20 after:absolute after:inset-0 after:rounded-full after:bg-inherit after:content-[''] animable:after:animate-ping dark:bg-primary-claro dark:ring-primary-claro/20"
                aria-hidden="true"
              />
              {actual ? actual.g : 'Ecognia'}
            </p>
          </div>
        </div>
      </div>

      <Buscador modulos={modulos} acciones={acciones} actual={actual?.k ?? ''} abiertoMovil={buscadorMovil} setAbiertoMovil={setBuscadorMovil} />

      <div className="crm-header-actions flex shrink-0 flex-nowrap items-center gap-3 max-sm:gap-2 xxs:gap-1 [&>.eco-cuenta-btn]:mr-2">
        <Ambiente />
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
        <Notificaciones contadores={datos?.contadores ?? null} verLogs={puede('puede_ver_logs')} cuota={datos?.avisosCuota} ncf={datos?.avisosNcf} avisosPos={datos?.avisosPos} />
        <Personalizar />
        <InterruptorTema oscuro={tema === 'dark'} />
        <BotonCuenta />
      </div>
    </header>
  );
}
