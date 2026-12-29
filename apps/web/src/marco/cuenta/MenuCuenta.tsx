import { cn } from '@/lib/utils';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { alternarTemaGota, Icono, useTema } from '@/kit';
import { etiquetaRol, rutaDeClave } from '../catalogo';
import { useMarco } from '../useDatosMarco';
import { Burbuja } from './Burbuja';
import { abrirEco } from '../eco/abrir';
import { useNombreEco } from '../eco/identidad';
import { abrirAtajos } from '../barra/Atajos';
import { abrirAvisoPrivacidad } from '../legal/AvisoPrivacidad';
import { abrirPersonalizar } from '../encabezado/Personalizar';
import { useNovedadesNuevas } from '../novedades';

/**
 * Menú de la cuenta (nuevo, pedido de Carlos): quién eres (foto o iniciales, nombre, rol y clínica) y los accesos
 * de siempre: Mi perfil, Configuración (puede_configurar_sistema), Mis actividades (puede_ver_logs), Centro de ayuda,
 * Privacidad y legal (desde que se quitó el pie, 5-dic-2026) y Cerrar sesión. Lo abren la burbuja del header y la fila del sidebar. Se cierra al tocar fuera, con Esc o al
 * elegir; ↑ ↓ recorren las opciones.
 */
/** Opción del menú de la cuenta (estilos con Tailwind, fase B3). `eco-cuenta-menu__item` queda para las flechas. */
const ITEM_CUENTA =
  'eco-cuenta-menu__item flex w-full cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-2 py-2 text-left text-sm leading-tight font-medium pointer-coarse:min-h-12 text-inherit no-underline outline-none transition-colors dur-control hover:bg-primary/9 focus-visible:bg-primary/9 [&_svg]:size-4.25 [&_svg]:text-muted-foreground [&_svg]:transition-colors hover:[&_svg]:text-foreground focus-visible:[&_svg]:text-foreground ';

export type Lado = 'abajo' | 'derecha' | 'arriba';

interface Props {
  ancla: RefObject<HTMLElement | null>;
  lado: Lado;
  cerrar: (devolverFoco: boolean) => void;
}

export function MenuCuenta({ ancla, lado, cerrar }: Props) {
  const { usuario, puede, salir } = useAuth();
  const datos = useMarco();
  const caja = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; origen: string } | null>(null);
  const nombre = usuario?.nombreCompleto || 'Usuario';
  const oscuro = useTema().tema === 'dark';
  const nuevas = useNovedadesNuevas();

  // Posición junto a quien lo abrió, sin salirse de la pantalla
  useLayoutEffect(() => {
    const a = ancla.current?.getBoundingClientRect();
    const m = caja.current;
    if (!a || !m) return;
    const w = m.offsetWidth;
    const h = m.offsetHeight;
    const dentro = (x: number, max: number, t: number) => Math.max(12, Math.min(x, max - t - 12));
    if (lado === 'abajo') setPos({ top: a.bottom + 10, left: dentro(a.right - w, innerWidth, w), origen: 'top right' });
    else if (lado === 'derecha') setPos({ top: dentro(a.bottom - h, innerHeight, h), left: a.right + 12, origen: 'bottom left' });
    else setPos({ top: dentro(a.top - h - 10, innerHeight, h), left: dentro(a.left, innerWidth, w), origen: 'bottom left' });
  }, [ancla, lado]);

  useEffect(() => {
    caja.current?.querySelector<HTMLElement>('.eco-cuenta-menu__item')?.focus({ preventScroll: true });
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!caja.current?.contains(t) && !ancla.current?.contains(t)) cerrar(false);
    };
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && cerrar(true);
    const alMover = () => cerrar(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', alMover);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('resize', alMover);
    };
  }, [ancla, cerrar]);

  const flechas = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(caja.current?.querySelectorAll<HTMLElement>('.eco-cuenta-menu__item') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const sig = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[sig]?.focus();
  };

  const item = (ruta: string, icono: string, texto: string) => (
    <Link to={ruta} className={ITEM_CUENTA} role="menuitem" onClick={() => cerrar(false)}>
      <Icono n={icono} />
      <span>{texto}</span>
    </Link>
  );

  return createPortal(
    <div
      ref={caja}
      className="eco-cuenta-menu fixed z-1200 w-68 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-97 slide-in-from-top-1 dur-panel motion-reduce:animate-none in-data-[motion=off]:animate-none [&>hr]:mx-1.5 [&>hr]:my-1 [&>hr]:h-px [&>hr]:border-0 [&>hr]:bg-border"
      role="menu"
      aria-label="Tu cuenta"
      onKeyDown={flechas}
      style={pos ? { top: pos.top, left: pos.left, transformOrigin: pos.origen } : { visibility: 'hidden', top: 0, left: 0 }}
    >
      <div className="flex items-center gap-3 px-2.5 pt-2.5 pb-3">
        <Burbuja nombre={nombre} foto={datos?.foto ?? ''} tamano="size-10.5 text-base" />
        <div className="grid min-w-0 gap-0.75">
          <b className="truncate text-sm">{nombre}</b>
          <small className="truncate text-xs text-muted-foreground">{datos?.pie.marca ?? usuario?.email}</small>
          <small className="truncate text-xs text-muted-foreground">{etiquetaRol(usuario?.rol || 'usuario')}</small>
        </div>
      </div>
      <hr />
      {item('/perfil', 'user-round', 'Mi perfil')}
      {puede('puede_configurar_sistema') && item(rutaDeClave('configuracion'), 'settings', 'Configuración')}
      {puede('puede_ver_logs') && puede('puede_ver_configuracion') && item('/configuracion/seguridad?s=bitacora', 'clipboard-list', 'Mis actividades')}
      {/* En el celular Personalizar y el tema salen del encabezado y viven aquí (vista app, app-1); a 48 px en táctil (MAR-006) */}
      <button type="button" className={cn(ITEM_CUENTA, 'min-h-12 md:hidden')} role="menuitem" onClick={() => { cerrar(false); abrirPersonalizar(ancla.current); }}>
        <Icono n="palette" />
        <span>Personalizar</span>
      </button>
      {/* Hasta 1024 px: entre 768 y ~945 px el interruptor del encabezado ya no cabe (MAR-004) */}
      <button type="button" className={cn(ITEM_CUENTA, 'min-h-12 lg:hidden')} role="menuitemcheckbox" aria-checked={oscuro} onClick={(e) => { cerrar(false); alternarTemaGota(e.currentTarget); }}>
        <Icono n={oscuro ? 'moon' : 'sun'} />
        <span>Modo oscuro</span>
        <span className="ml-auto text-xs text-muted-foreground">{oscuro ? 'Activado' : 'Desactivado'}</span>
      </button>
      <button type="button" className={cn(ITEM_CUENTA, 'max-md:hidden')} role="menuitem" onClick={() => { cerrar(false); abrirAtajos(); }}>
        <Icono n="keyboard" />
        <span>Atajos de teclado</span>
        <kbd className="ml-auto rounded-md border border-current/25 px-1.5 py-0.75 font-mono text-2xs font-semibold opacity-70">?</kbd>
      </button>
      <hr />
      <button type="button" className={ITEM_CUENTA} role="menuitem" onClick={() => { cerrar(false); abrirEco(); }}>
        <Icono n="message-circle-question" />
        <span>Preguntarle a {useNombreEco()}</span>
      </button>
      {item('/ayuda', 'life-buoy', 'Centro de ayuda')}
      {/* Novedades (Carlos, 29-dic-2026): con la cuenta de lo publicado desde la última visita */}
      <Link to="/novedades" className={ITEM_CUENTA} role="menuitem" onClick={() => cerrar(false)}>
        <Icono n="sparkles" />
        <span>Novedades</span>
        {nuevas > 0 && <span className="ml-auto rounded-full bg-info/10 px-2 py-0.5 text-xs font-semibold text-info">{nuevas} {nuevas === 1 ? 'nueva' : 'nuevas'}</span>}
      </Link>
      {item('/privacidad', 'shield-check', 'Privacidad y legal')}
      <button type="button" className={ITEM_CUENTA} role="menuitem" onClick={() => { cerrar(false); abrirAvisoPrivacidad(); }}>
        <Icono n="cookie" />
        <span>Privacidad y cookies</span>
      </button>
      <hr />
      <button
        type="button"
        className={cn(ITEM_CUENTA, 'text-destructive-texto hover:bg-destructive/9 focus-visible:bg-destructive/9 [&_svg]:text-current hover:[&_svg]:text-current focus-visible:[&_svg]:text-current')}
        role="menuitem"
        onClick={() => {
          cerrar(false);
          void salir();
        }}
      >
        <Icono n="log-out" />
        <span>Cerrar sesión</span>
      </button>
    </div>,
    document.body,
  );
}
