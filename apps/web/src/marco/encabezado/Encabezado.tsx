import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { alternarTema, Icono, IconoLucide, useTema } from '@/kit';
import { moduloDeRuta, moduloPorClave, MODULOS_MENU, puedeVer, rutaDe } from '../catalogo';
import { useBarra } from '../estado';
import { abrirModalNuevaCita, hayModalNuevaCita } from '../nuevaCita';
import { useMarco } from '../useDatosMarco';
import { Ambiente } from './Ambiente';
import { avisoHeader } from './avisoHeader';
import { Buscador, registrarReciente, type Accion } from './Buscador';
import { MenuUsuario } from './MenuUsuario';
import { Notificaciones } from './Notificaciones';
import { Personalizar } from './Personalizar';

/**
 * Header del CRM = includes/header-crm.php (v6.0): fijar menú (#sidebarPin) + breadcrumb (grupo) y título; buscador /
 * paleta de comandos; clima y reloj; lupa (celular); notificaciones; Personalizar; interruptor de tema; menú de usuario.
 * Arriba del todo va integrado; al bajar toma vidrio esmerilado (html.crm-hdr-stuck, Ronda 61b).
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

  const acciones = useMemo<Accion[]>(
    () => [
      ...(puede('puede_crear_citas')
        ? [{ key: 'a-cita', label: 'Nueva cita', icon: 'calendar-plus', kw: 'agendar crear cita', run: () => (hayModalNuevaCita() ? abrirModalNuevaCita() : navegar(rutaDe(moduloPorClave.get('agenda') ?? { k: 'agenda', u: 'agenda' }))) }]
        : []),
      { key: 'a-tema', label: 'Cambiar tema claro / oscuro', icon: 'sun-moon', kw: 'oscuro claro dark modo', run: alternarTema },
      { key: 'a-menu', label: 'Fijar o soltar el menú lateral', icon: 'panel-left', kw: 'sidebar menu fijar', run: alternarFijado },
      { key: 'a-atajo', label: 'Atajos de teclado', icon: 'keyboard', kw: 'teclas atajos shortcuts', run: () => navegar('/ayuda#atajos') },
      { key: 'a-out', label: 'Cerrar sesión', icon: 'log-out', kw: 'salir logout', danger: true, run: () => void salir() },
    ],
    [puede, navegar, alternarFijado, salir],
  );

  return (
    <header className="crm-content-header" id="crmHeader">
      <span className="crm-flow" aria-hidden="true" />
      <div className="header-title-section">
        <div className="header-page-id">
          <button className={`header-menu-toggle${fijo ? ' is-pinned' : ''}`} id="sidebarPin" title="Fijar menú" aria-label="Fijar/desfijar menú lateral" aria-pressed={fijo} type="button" onClick={alternarFijado}>
            <IconoLucide n="panel-left" className="crm-ico" />
          </button>
          <div className="header-page-texts">
            <span className="header-page-breadcrumb">{actual ? actual.g : 'CRM'}</span>
            <h1 className="header-page-title">{actual?.l ?? 'Dashboard'}</h1>
          </div>
        </div>
      </div>

      <Buscador modulos={modulos} acciones={acciones} actual={actual?.k ?? ''} abiertoMovil={buscadorMovil} setAbiertoMovil={setBuscadorMovil} />

      <div className="crm-header-actions">
        <Ambiente />
        <button
          className="crm-header-notif-btn hdr-search-btn"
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
        <Notificaciones contadores={datos?.contadores ?? null} verLogs={puede('puede_ver_logs')} />
        <Personalizar />
        <button onClick={alternarTema} className="theme-toggle" role="switch" aria-checked={tema === 'dark'} title="Cambiar tema" aria-label="Cambiar tema" type="button">
          <span className="theme-knob">
            <span className="theme-icon hdr-sr">{tema === 'dark' ? '☀️' : '🌙'}</span>
            <IconoLucide n="sun" className="crm-ico hdr-ico-sun" />
            <IconoLucide n="moon" className="crm-ico hdr-ico-moon" />
          </span>
        </button>
        <MenuUsuario
          nombre={usuario?.nombreCompleto || 'Usuario'}
          rol={usuario?.rol || 'usuario'}
          foto={datos?.foto ?? ''}
          marca={datos?.pie.marca ?? 'Ecomedicc'}
          configurar={puede('puede_configurar_sistema')}
          verLogs={puede('puede_ver_logs')}
          salir={() => void salir()}
        />
      </div>
    </header>
  );
}
