import { useLocation, useNavigate } from 'react-router-dom';
import { IconoLucide } from '@/kit';
import { MARCA } from '../marca';
import { rutaDe, rutaDeClave, tituloDeRuta, type ModuloCrm } from '../catalogo';
import { IconoApp } from '../apps/IconoApp';
import { nombreCorto } from '../apps/nombres';
import { BOTON_CAB } from './clases';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthContext';
import { useNavegacion } from '../navegacion';
import { CON_MENU_PROPIO } from '../apps/conMenu';

/** Pestañas de la barra inferior: llevan la E de Ecognia y su título; lo demás lleva Atrás (plan-vista-app §app-1). */
export const PRINCIPALES: ReadonlySet<string> = new Set([
  '/',
  '/inicio',
  '/apps',
  rutaDeClave('agenda'),
  rutaDeClave('pacientes'),
]);

/**
 * Lado izquierdo del encabezado en el celular (app-1, Carlos 12-dic-2026). En las pestañas de la barra: la E sola, sin
 * contenedor, y el título de la sección. Dentro de un módulo: Atrás, el ícono del módulo con su color y el título. El
 * nombre de la clínica no va aquí: sale en el saludo del Inicio y en el menú de la cuenta.
 */
export function TituloMovil({ actual }: { actual: ModuloCrm | null }) {
  const pathname = useLocation().pathname.replace(/(.)\/+$/, '$1');
  const navegar = useNavigate();
  const { usuario } = useAuth();
  const enApps = useNavegacion() === 'apps';
  const titulo =
    pathname === '/' || pathname === '/inicio'
      ? 'Inicio'
      : pathname === '/apps'
        ? 'Apps'
        : actual
          ? nombreCorto(actual.k, actual.l)
          : tituloDeRuta(pathname, actual);
  // RES-004 (map-final): a 240-320 px sin logo ni ícono, el nombre entero o en dos líneas en vez de «P…»
  const clase = 'm-0 min-w-0 line-clamp-2 text-lg xxs:text-base leading-tight font-bold text-foreground';
  // map-4: en la vista aplicaciones el título de un módulo con menú propio lo abre (también en Agenda, que va en la barra)
  const nombre =
    enApps && actual && CON_MENU_PROPIO.has(actual.k) ? (
      <button
        type="button"
        aria-haspopup="menu"
        aria-label={`Menú de ${titulo}`}
        className="flex min-h-12 min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-foreground"
        onClick={(ev) => {
          const btn = ev.currentTarget;
          void import('../apps/abrirMenuModulo').then((m) =>
            m.abrirMenuModulo(btn, actual, { permisos: usuario?.permisos ?? [], rol: usuario?.rol }),
          );
        }}
      >
        <span className={clase}>{titulo}</span>
        <IconoLucide n="chevron-down" className="size-4 shrink-0" />
      </button>
    ) : (
      <p className={clase}>{titulo}</p>
    );
  if (PRINCIPALES.has(pathname)) {
    return (
      <div className="flex min-w-0 items-center gap-2 md:hidden">
        <img src={MARCA.letra} alt={MARCA.nombre} className="size-8 shrink-0 dark:hidden xxs:hidden" />
        <img src={MARCA.letraOscuro} alt={MARCA.nombre} className="hidden size-8 shrink-0 dark:block xxs:dark:hidden" />
        {nombre}
      </div>
    );
  }
  // Atrás vuelve a la pantalla anterior; si se entró directo (enlace, recarga), a la raíz del módulo o a Apps (app-4)
  const raiz = actual ? rutaDe(actual) : '/apps';
  const atras = () =>
    (window.history.state as { idx?: number } | null)?.idx ? navegar(-1) : navegar(pathname !== raiz ? raiz : '/apps');
  return (
    <div className="flex min-w-0 items-center gap-2 md:hidden">
      <button
        type="button"
        onClick={atras}
        aria-label="Atrás"
        title="Atrás"
        className={cn(BOTON_CAB, '-ml-2 text-foreground')}
      >
        <IconoLucide n="chevron-left" />
      </button>
      {actual && (
        <span className="contents xxs:hidden">
          <IconoApp clave={actual.k} icono={actual.i} chico />
        </span>
      )}
      {nombre}
    </div>
  );
}
