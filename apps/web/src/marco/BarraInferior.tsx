import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { IconoLucide } from '@/kit';
import { cn } from '@/lib/utils';
import { moduloPorClave, puedeVer, rutaDeClave } from './catalogo';
import { abrirCrear, accionesCrear } from './crear';

/**
 * Barra inferior del celular (app-2, plan-vista-app.md; igual para todos, Carlos 12-dic-2026):
 * Inicio · Agenda · [ + ] · Pacientes · Apps. Se queda la isla flotante con joroba del 6-dic; el + del centro abre la
 * hoja «Crear». Una pestaña sin permiso no sale. Dentro de un módulo abierto desde Apps, la marcada es Apps.
 * aria-current solo en la página real; el resaltado de Apps dentro de un módulo es visual (data-activo).
 * El activo lleva una sombra suave detrás, con el texto y el ícono en su color normal.
 */
const BOTON =
  'group/bi relative flex min-h-16 min-w-0 flex-1 flex-col items-center apaisado:min-h-11 apaisado:flex-row xxs:[&>span:last-child]:sr-only justify-center gap-1 border-0 bg-transparent px-1 text-2xs font-medium text-muted-foreground no-underline outline-none transition-colors duration-150 focus-visible:text-foreground [&_svg]:size-5.5 data-activo:text-foreground';
/** Activo: una sombra suave detrás (sin pintar letras ni íconos de color, Carlos 6-dic-2026). */
const SOMBRA =
  'absolute inset-x-1 inset-y-1.5 -z-1 rounded-2xl bg-muted opacity-0 shadow-sm transition-opacity duration-150 group-data-activo/bi:opacity-100';

const sinBarra = (p: string) => p.replace(/(.)\/+$/, '$1');

export function BarraInferior() {
  const { usuario } = useAuth();
  const pathname = sinBarra(useLocation().pathname);
  const acceso = { permisos: usuario?.permisos ?? [], rol: usuario?.rol };
  const agenda = moduloPorClave.get('agenda');
  const pacientes = moduloPorClave.get('pacientes');
  const conAgenda = !!agenda && puedeVer(agenda, acceso);
  const conPacientes = !!pacientes && puedeVer(pacientes, acceso);
  const rAgenda = rutaDeClave('agenda');
  const rPacientes = rutaDeClave('pacientes');
  const enInicio = pathname === '/' || pathname === '/inicio';
  const crea = accionesCrear(acceso).length > 0;

  const en = (r: string) => pathname === r || pathname.startsWith(`${r}/`);
  const pestana = (ruta: string, icono: string, texto: string, activo: boolean) => (
    <Link to={ruta} className={BOTON} data-activo={activo || undefined} aria-current={activo && (ruta === pathname || (ruta !== '/apps' && en(ruta))) ? 'page' : undefined}>
      <span className={SOMBRA} aria-hidden="true" />
      <IconoLucide n={icono} />
      <span className="truncate">{texto}</span>
    </Link>
  );

  return (
    <nav aria-label="Navegación inferior" className="eco-barra-inferior fixed inset-x-3 bottom-3 z-997 apaisado:bottom-1.5 mb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
      {/* Joroba: un círculo del mismo fondo detrás del botón central */}
      {crea && <span className="absolute -top-6 left-1/2 size-20 -translate-x-1/2 rounded-full bg-card shadow-lg apaisado:hidden" aria-hidden="true" />}
      <div className="relative isolate flex items-stretch rounded-3xl bg-card px-1 shadow-lg">
        {pestana('/', 'layout-dashboard', 'Inicio', enInicio)}
        {conAgenda && pestana(rAgenda, 'calendar-days', 'Agenda', en(rAgenda))}
        {crea && (
          <button type="button" className={cn(BOTON, 'justify-end pb-2 apaisado:justify-center apaisado:pb-0')} onClick={abrirCrear} aria-haspopup="dialog">
            <span className="absolute -top-3 grid size-14 place-items-center rounded-full apaisado:static apaisado:size-9 apaisado:[&_svg]:size-4.5 bg-primary bg-degradado text-primary-foreground shadow-boton transition-transform duration-150 group-active/bi:scale-95 [&_svg]:size-6">
              <IconoLucide n="plus" />
            </span>
            <span>Crear</span>
          </button>
        )}
        {conPacientes && pestana(rPacientes, 'users', 'Pacientes', en(rPacientes))}
        {/* Apps queda marcada en /apps y en todo lo que no es Inicio, Agenda ni Pacientes (se abrió desde Apps) */}
        {pestana('/apps', 'layout-grid', 'Apps', !enInicio && !en(rAgenda) && !en(rPacientes))}
      </div>
    </nav>
  );
}
