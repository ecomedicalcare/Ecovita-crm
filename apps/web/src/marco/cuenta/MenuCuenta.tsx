import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { etiquetaRol, rutaDeClave } from '../catalogo';
import { useMarco } from '../useDatosMarco';
import { Burbuja } from './Burbuja';
import { abrirAtajos } from '../barra/Atajos';

/**
 * Menú de la cuenta (nuevo, pedido de Carlos): quién eres (foto o iniciales, nombre, rol y clínica) y los accesos
 * de siempre: Mi perfil, Configuración (puede_configurar_sistema), Mis actividades (puede_ver_logs), Centro de ayuda
 * y Cerrar sesión. Lo abren la burbuja del header y la fila del sidebar. Se cierra al tocar fuera, con Esc o al
 * elegir; ↑ ↓ recorren las opciones.
 */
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
    <Link to={ruta} className="eco-cuenta-menu__item" role="menuitem" onClick={() => cerrar(false)}>
      <Icono n={icono} />
      <span>{texto}</span>
    </Link>
  );

  return createPortal(
    <div
      ref={caja}
      className="eco-cuenta-menu"
      role="menu"
      aria-label="Tu cuenta"
      onKeyDown={flechas}
      style={pos ? { top: pos.top, left: pos.left, ['--origen' as string]: pos.origen } : { visibility: 'hidden', top: 0, left: 0 }}
    >
      <div className="eco-cuenta-menu__head">
        <Burbuja nombre={nombre} foto={datos?.foto ?? ''} />
        <div className="eco-cuenta-menu__quien">
          <b>{nombre}</b>
          <small>{datos?.pie.marca ?? usuario?.email}</small>
          <span className="eco-cuenta-menu__rol">{etiquetaRol(usuario?.rol || 'usuario')}</span>
        </div>
      </div>
      <hr />
      {item('/perfil', 'user-round', 'Mi perfil')}
      {puede('puede_configurar_sistema') && item(rutaDeClave('configuracion'), 'settings', 'Configuración')}
      {puede('puede_ver_logs') && puede('puede_ver_configuracion') && item('/configuracion/seguridad?s=bitacora', 'clipboard-list', 'Mis actividades')}
      {item('/ayuda', 'life-buoy', 'Centro de ayuda')}
      <button type="button" className="eco-cuenta-menu__item" role="menuitem" onClick={() => { cerrar(false); abrirAtajos(); }}>
        <Icono n="keyboard" />
        <span>Atajos de teclado</span>
        <kbd className="eco-cuenta-menu__tecla">?</kbd>
      </button>
      <hr />
      <button
        type="button"
        className="eco-cuenta-menu__item eco-cuenta-menu__item--salir"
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
