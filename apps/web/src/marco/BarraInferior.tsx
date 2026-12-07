import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { IconoLucide } from '@/kit';
import { cn } from '@/lib/utils';
import { abrirBuscador } from './barra/Extremos';
import { moduloPorClave, puedeVer, rutaDeClave } from './catalogo';
import { useBarra } from './estado';

/**
 * Barra inferior del celular, con la forma que pidió Carlos (6-dic-2026): isla flotante con el botón central elevado
 * sobre una joroba del mismo fondo. Agenda · Pacientes · [Inicio] · Buscar · Más (abre el menú completo).
 * El activo lleva una sombra suave detrás, con el texto y el ícono en su color normal. Claro y oscuro con los tokens del kit.
 */
const BOTON =
  'group/bi relative flex min-h-16 min-w-0 flex-1 flex-col items-center apaisado:min-h-11 apaisado:flex-row xxs:[&>span:last-child]:sr-only justify-center gap-1 border-0 bg-transparent px-1 text-2xs font-medium text-muted-foreground no-underline outline-none transition-colors duration-150 focus-visible:text-foreground [&_svg]:size-5.5 aria-[current=page]:text-foreground';
/** Activo: una sombra suave detrás (sin pintar letras ni íconos de color, Carlos 6-dic-2026). */
const SOMBRA =
  'absolute inset-x-1 inset-y-1.5 -z-1 rounded-2xl bg-muted opacity-0 shadow-sm transition-opacity duration-150 group-aria-[current=page]/bi:opacity-100';

export function BarraInferior() {
  const { usuario } = useAuth();
  const { pathname } = useLocation();
  const { alternarPanel, abierto } = useBarra();
  const acceso = { permisos: usuario?.permisos ?? [], rol: usuario?.rol };
  const enInicio = pathname === '/' || pathname === '/inicio';
  const enlace = (k: string, icono: string, texto: string) => {
    const m = moduloPorClave.get(k);
    if (!m || !puedeVer(m, acceso)) return null;
    return (
      <NavLink to={rutaDeClave(k)} className={BOTON}>
        <span className={SOMBRA} aria-hidden="true" />
        <IconoLucide n={icono} />
        <span className="truncate">{texto}</span>
      </NavLink>
    );
  };
  return (
    <nav aria-label="Navegación inferior" className="eco-barra-inferior fixed inset-x-3 bottom-3 z-997 apaisado:bottom-1.5 mb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
      {/* Joroba: un círculo del mismo fondo detrás del botón central */}
      <span className="absolute -top-6 left-1/2 size-20 -translate-x-1/2 rounded-full bg-card shadow-lg apaisado:hidden" aria-hidden="true" />
      <div className="relative isolate flex items-stretch rounded-3xl bg-card px-1 shadow-lg">
        {enlace('agenda', 'calendar-days', 'Agenda')}
        {enlace('pacientes', 'users', 'Pacientes')}
        <NavLink to="/" end className={cn(BOTON, 'justify-end pb-2 apaisado:justify-center apaisado:pb-0')}>
          <span
            className={cn(
              'absolute -top-3 grid size-14 place-items-center rounded-full apaisado:static apaisado:size-9 apaisado:[&_svg]:size-4.5 bg-primary bg-degradado text-primary-foreground shadow-boton transition-transform duration-150 group-active/bi:scale-95 [&_svg]:size-6',
              enInicio && 'ring-4 ring-primary/20',
            )}
          >
            <IconoLucide n="layout-dashboard" />
          </span>
          <span>Inicio</span>
        </NavLink>
        <button type="button" className={BOTON} onClick={abrirBuscador}>
          <IconoLucide n="search" />
          <span>Buscar</span>
        </button>
        <button type="button" className={cn(BOTON, abierto && 'text-foreground')} aria-expanded={abierto} aria-controls="crmSidebar" onClick={alternarPanel}>
          <IconoLucide n="menu" />
          <span>Más</span>
        </button>
      </div>
    </nav>
  );
}
