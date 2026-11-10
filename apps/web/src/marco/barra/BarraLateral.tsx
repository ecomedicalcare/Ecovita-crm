import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { IconoLucide } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { atajosDe, moduloPorClave, rutaDe } from '../catalogo';
import { useBarra } from '../estado';
import { abrirModalNuevaCita, hayModalNuevaCita } from '../nuevaCita';
import { useDatosMarco } from '../useDatosMarco';
import { Atajos } from './Atajos';
import { Marca } from './Marca';
import { MiniPerfil } from './MiniPerfil';
import { Navegacion } from './Navegacion';
import { Roadmap } from './Roadmap';
import { TooltipMenu } from './Tooltip';

/**
 * Menú lateral = includes/sidebar.php (v5.0) + assets/js/sidebar.js + la parte del menú de crm-nav.js. Mismas clases e
 * IDs que el CRM, así el CSS copiado tal cual (sidebar.css, sidebar-responsive.css, shell-glass.css, shell-v2.css)
 * se ve igual. Celular: panel encima con capa oscura; se cierra con la capa, con Esc o deslizando a la izquierda.
 */
export function BarraLateral() {
  const { usuario, puede, salir } = useAuth();
  const barra = useBarra();
  const datos = useDatosMarco();
  const aside = useRef<HTMLElement>(null);
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const atajos = useMemo(() => atajosDe(acceso), [acceso]);
  const { cerrar, abierto, movil } = barra;

  // En celular, el panel se cierra al cambiar de página (en el CRM, la página nueva lo trae cerrado)
  useEffect(() => cerrar(), [pathname, cerrar]);

  // Esc cierra el panel abierto
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && abierto && cerrar();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [abierto, cerrar]);

  // Celular: cerrar deslizando el dedo hacia la izquierda (setupSwipe)
  useEffect(() => {
    const sb = aside.current;
    if (!sb) return;
    let x0: number | null = null;
    let y0 = 0;
    const ini = (e: TouchEvent) => {
      if (!movil || !abierto) return;
      x0 = e.touches[0]!.clientX;
      y0 = e.touches[0]!.clientY;
    };
    const mov = (e: TouchEvent) => {
      if (x0 === null) return;
      const dx = e.touches[0]!.clientX - x0;
      const dy = e.touches[0]!.clientY - y0;
      if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        x0 = null;
        cerrar();
      }
    };
    const fin = () => (x0 = null);
    sb.addEventListener('touchstart', ini, { passive: true });
    sb.addEventListener('touchmove', mov, { passive: true });
    sb.addEventListener('touchend', fin, { passive: true });
    return () => {
      sb.removeEventListener('touchstart', ini);
      sb.removeEventListener('touchmove', mov);
      sb.removeEventListener('touchend', fin);
    };
  }, [movil, abierto, cerrar]);

  const nuevaCita = () => {
    if (hayModalNuevaCita()) abrirModalNuevaCita();
    else navegar(rutaDe(moduloPorClave.get('agenda') ?? { k: 'agenda', u: 'agenda' }));
  };
  const { pinned, collapsed, open } = barra.clases;

  return (
    <>
      <aside
        ref={aside}
        className={`crm-sidebar${pinned ? ' pinned' : ''}${collapsed ? ' collapsed' : ''}${open ? ' open' : ''}`}
        id="crmSidebar"
        role="navigation"
        aria-label="Menú principal"
        data-tour="menu"
      >
        <div className="crm-sidebar-wrapper">
          <Marca clinica={datos?.clinica ?? null} />
          {puede('puede_crear_citas') && (
            <button type="button" className="crm-btn-create" onClick={nuevaCita} aria-label="Crear nueva cita">
              <IconoLucide n="calendar-plus" className="icon" />
              <span className="text">Nueva Cita</span>
            </button>
          )}
          <Navegacion acceso={acceso} contadores={datos?.contadores ?? null} />
          <Roadmap />
          <Atajos atajos={atajos} />
          <MiniPerfil nombre={usuario?.nombreCompleto || 'Usuario'} rol={usuario?.rol || 'usuario'} foto={datos?.foto ?? ''} salir={() => void salir()} />
        </div>
      </aside>
      <TooltipMenu aside={aside} activo={collapsed && !movil} version={barra.version} />
      <div className={`crm-sidebar-overlay${open ? ' active' : ''}`} id="mobileOverlay" role="presentation" onClick={cerrar} />
    </>
  );
}
