import { useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';
import { atajosDe } from '../catalogo';
import { useBarra } from '../estado';
import { useNavegacion } from '../navegacion';
import { useMarco } from '../useDatosMarco';
import { Atajos } from './Atajos';
import { Marca } from './Marca';
import { PieBarra } from './Extremos';
import { Navegacion } from './Navegacion';
import { TooltipMenu } from './Tooltip';

/**
 * Menú lateral = includes/sidebar.php (v5.0) + assets/js/sidebar.js + la parte del menú de crm-nav.js. Mismas clases e
 * IDs que el CRM (ganchos de JS y de Personalizar); estilos con Tailwind (plan CSS propio, fase B3). `crm-sidebar-wrapper`
 * queda como gancho del vidrio (fondo, borde, sombra y radio) hasta la fase B4. Celular: panel encima con capa oscura; se cierra con la capa, con Esc o deslizando a la izquierda.
 */
/**
 * La isla de vidrio del menú (fase B4): degradado de las variables del vidrio, desenfoque, borde, brillo y sombra.
 * Personalizar: «vidrio fuerte» (88 %), «sin vidrio» (fondo sólido; el marino conserva su azul), más contraste y menos
 * transparencia del sistema. Su color propio de Personalizar (estilos.ts) sigue ganando con !important.
 */
const ISLA = cn(
  'crm-sidebar-wrapper relative z-1 isolate m-2 flex min-h-0 flex-1 flex-col overflow-hidden',
  // ui-marco-1 (S1, Carlos 16-dic-2026): 8 px parejos a los 4 lados y radio 16 = 8 del ítem + 8 de separación
  'rounded-2xl border border-barra-vidrio-borde bg-linear-to-b from-vidrio-1 to-vidrio-2 shadow-vidrio backdrop-blur-xl backdrop-saturate-160 transition-[border-radius,background-color,border-color] duration-400 ease-suave',
  'in-data-[glass=on]:from-vidrio-1/88 in-data-[glass=on]:to-vidrio-2/88',
  'in-data-[side=marino]:from-marino-1 in-data-[side=marino]:to-marino-2',
  'in-[[data-glass=off]:not([data-side=marino])]:bg-white in-[[data-glass=off]:not([data-side=marino])]:bg-none dark:in-[[data-glass=off]:not([data-side=marino])]:bg-card in-data-[glass=off]:backdrop-blur-none',
  'contrast-more:border-2 contrast-more:border-current [@media(prefers-reduced-transparency:reduce)]:bg-card [@media(prefers-reduced-transparency:reduce)]:bg-none [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none',
);

export function BarraLateral() {
  const { usuario } = useAuth();
  const barra = useBarra();
  const datos = useMarco();
  const aside = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const atajos = useMemo(() => atajosDe(acceso), [acceso]);
  const { cerrar, abierto, movil } = barra;
  // Vista aplicaciones (map-1): en tablet y escritorio no hay barra lateral; en el celular sigue siendo el cajón
  const enApps = useNavegacion() === 'apps';
  // En celular, el panel se cierra al cambiar de página (en el CRM, la página nueva lo trae cerrado)
  useEffect(() => cerrar(), [pathname, cerrar]);

  // Esc cierra el panel abierto; en el celular el foco entra al cajón y no sale mientras está abierto (NAV-003)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && abierto && cerrar();
    const el = aside.current;
    let soltar: (() => void) | undefined, vivo = true;
    if (movil && abierto && el) void import('./focoCajon').then((m) => vivo && (soltar = m.atraparFoco(el)));
    document.addEventListener('keydown', esc);
    return () => {
      vivo = false;
      soltar?.();
      document.removeEventListener('keydown', esc);
    };
  }, [movil, abierto, cerrar]);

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

  const { pinned, collapsed, open } = barra.clases;

  return (
    <>
      <aside
        ref={aside}
        className={cn(
          'crm-sidebar peer/barra fixed inset-y-0 left-0 z-999 isolate flex w-cajon flex-col pb-[env(safe-area-inset-bottom)] text-barra transition-[width,translate] duration-400 ease-suave motion-reduce:transition-none md:z-1000 md:w-65 md:translate-x-0 print:hidden',
          pinned && 'pinned md:w-58 lg:w-61.5 xl:w-65 2xl:w-71.25',
          collapsed && 'collapsed md:w-21',
          open ? 'open' : 'max-md:-translate-x-full',
          enApps && 'md:hidden',
        )}
        id="crmSidebar"
        data-tour="menu"
        // NAV-002: el cajón cerrado del celular no recibe el foco (sus enlaces no se ven)
        inert={movil && !open}
      >
        <div className={ISLA}>
          <Marca clinica={datos?.clinica ?? null} abierto={!collapsed} />
          <Navegacion acceso={acceso} contadores={datos?.contadores ?? null} />
          <Atajos atajos={atajos} />
          <PieBarra acceso={acceso} />
        </div>
      </aside>
      <TooltipMenu aside={aside} activo={collapsed && !movil} version={barra.version} />
      <div
        className={cn(
          'crm-sidebar-overlay fixed inset-0 z-998 bg-black/50 backdrop-blur-xs transition-opacity dur-entrada motion-reduce:transition-none print:hidden',
          open ? 'active block opacity-100' : 'hidden opacity-0',
        )}
        id="mobileOverlay"
        role="presentation"
        onClick={cerrar}
      />
    </>
  );
}
