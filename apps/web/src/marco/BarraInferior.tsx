import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { IconoLucide } from '@/kit';
import { cn } from '@/lib/utils';
import { moduloPorClave, puedeVer, rutaDeClave } from './catalogo';
import { abrirCrear, accionesCrear } from './crear';
import { useCruce } from './cruce';
import { useBarra } from './estado';
import { useNavegacion } from './navegacion';

/**
 * Barra inferior del celular (app-2, plan-vista-app.md; igual para todos, Carlos 12-dic-2026):
 * Inicio · Agenda · [ + ] · Pacientes · Apps. Se queda la isla flotante con joroba del 6-dic; el + del centro abre la
 * hoja «Crear». Una pestaña sin permiso no sale. Dentro de un módulo abierto desde Apps, la marcada es Apps.
 * aria-current solo en la página real; el resaltado de Apps dentro de un módulo es visual (data-activo).
 * El ícono activo se eleva sobre la barra en una pastilla con el degradado del logo (Carlos, 12-dic-2026); en
 * horizontal no sube. Isla a 8 px de los bordes e íconos de 24 px (ESP-5…8).
 * map-1 (Carlos, 30-dic-2026): con el menú lateral como forma de navegar, la quinta pestaña es «Menú» y abre el menú
 * lateral; con la vista aplicaciones es «Apps». Inicio lleva la casa para no confundirse con la cuadrícula de Apps.
 */
const BOTON =
  'group/bi relative flex min-h-16 min-w-0 flex-1 flex-col items-center apaisado:min-h-12 apaisado:flex-row xxs:[&>span:last-child]:sr-only justify-center gap-1 border-0 bg-transparent px-0 text-2xs font-medium text-muted-foreground no-underline outline-none transition-colors dur-control focus-visible:text-foreground [&_svg]:size-6 data-activo:text-foreground';
/** El ícono en su pastilla: invisible en reposo; en la pestaña activa sube 20 px con el degradado y su sombra. */
const ICONO =
  'grid place-items-center rounded-2xl p-2 -my-2 animable:transition-transform animable:dur-panel group-data-activo/bi:-translate-y-6 group-data-activo/bi:bg-degradado group-data-activo/bi:text-primary-foreground group-data-activo/bi:shadow-boton apaisado:group-data-activo/bi:translate-y-0 apaisado:p-1 apaisado:-my-1';

const sinBarra = (p: string) => p.replace(/(.)\/+$/, '$1');

export function BarraInferior() {
  const { usuario } = useAuth();
  const pathname = sinBarra(useLocation().pathname);
  const cruce = useCruce();
  const nav = useNavegacion();
  const { abierto, alternarPanel } = useBarra();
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
    <Link
      to={ruta}
      onClick={(e) => cruce(e, ruta)}
      className={BOTON}
      data-activo={activo || undefined}
      aria-current={activo && (ruta === pathname || (ruta !== '/apps' && en(ruta))) ? 'page' : undefined}
    >
      <span className={ICONO} aria-hidden="true">
        <IconoLucide n={icono} />
      </span>
      <span className="truncate">{texto}</span>
    </Link>
  );

  return (
    <nav
      aria-label="Navegación inferior"
      className="eco-barra-inferior fixed inset-x-2 xxs:inset-x-1 bottom-2 z-997 mb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      {/* Joroba: un círculo del mismo fondo detrás del botón central */}
      {crea && (
        <span
          className="absolute -top-6 left-1/2 size-20 -translate-x-1/2 rounded-full bg-card shadow-lg apaisado:hidden"
          aria-hidden="true"
        />
      )}
      <div className="relative isolate flex items-stretch rounded-3xl bg-card px-2 shadow-lg xxs:px-0">
        {pestana('/', 'house', 'Inicio', enInicio)}
        {conAgenda && pestana(rAgenda, 'calendar-days', 'Agenda', en(rAgenda))}
        {crea && (
          <button
            type="button"
            className={cn(BOTON, 'justify-end pb-2 apaisado:justify-center apaisado:pb-0')}
            onClick={abrirCrear}
            aria-haspopup="dialog"
          >
            <span className="absolute -top-3 grid size-14 xxs:size-11 place-items-center rounded-full bg-primary bg-degradado text-primary-foreground shadow-boton transition-transform dur-control group-active/bi:scale-95 apaisado:static apaisado:size-10 [&_svg]:size-6 apaisado:[&_svg]:size-5">
              <IconoLucide n="plus" />
            </span>
            <span>Crear</span>
          </button>
        )}
        {conPacientes && pestana(rPacientes, 'users', 'Pacientes', en(rPacientes))}
        {nav === 'apps' ? (
          // Apps queda marcada en /apps y en todo lo que no es Inicio, Agenda ni Pacientes (se abrió desde Apps)
          pestana('/apps', 'layout-grid', 'Apps', !enInicio && !en(rAgenda) && !en(rPacientes))
        ) : (
          <button
            type="button"
            className={BOTON}
            onClick={alternarPanel}
            aria-expanded={abierto}
            aria-controls="crmSidebar"
            // NAV-004: dentro de un módulo que no está en la barra, «Menú» queda marcada (como «Apps» en la vista aplicaciones)
            data-activo={abierto || (!enInicio && !en(rAgenda) && !en(rPacientes)) || undefined}
          >
            <span className={ICONO} aria-hidden="true">
              <IconoLucide n="menu" />
            </span>
            <span className="truncate">Menú</span>
          </button>
        )}
      </div>
    </nav>
  );
}
