import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { etiquetaRol } from '../catalogo';
import { useBarra } from '../estado';
import { useMarco } from '../useDatosMarco';
import { Burbuja } from './Burbuja';
import { MenuCuenta } from './MenuCuenta';

/** Abre / cierra el menú y devuelve el foco a quien lo abrió. */
function useMenu() {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback((foco: boolean) => {
    setAbierto(false);
    if (foco) ancla.current?.focus();
  }, []);
  return { ancla, abierto, alternar: () => setAbierto((a) => !a), cerrar };
}

/** Header: solo la burbuja; al tocarla se despliega el menú de la cuenta. */
export function BotonCuenta() {
  const { usuario } = useAuth();
  const foto = useMarco()?.foto ?? '';
  const m = useMenu();
  const nombre = usuario?.nombreCompleto || 'Usuario';
  return (
    <>
      <button ref={m.ancla} type="button" className="eco-cuenta-btn" aria-haspopup="menu" aria-expanded={m.abierto} aria-label={`Tu cuenta: ${nombre}`} title={nombre} onClick={m.alternar}>
        <Burbuja nombre={nombre} foto={foto} />
      </button>
      {m.abierto && <MenuCuenta ancla={m.ancla} lado="abajo" cerrar={m.cerrar} />}
    </>
  );
}

/** Sidebar: fila compacta (burbuja + nombre + rol); con el menú colapsado, solo la burbuja. */
export function FilaCuenta() {
  const { usuario } = useAuth();
  const foto = useMarco()?.foto ?? '';
  const { clases, movil } = useBarra();
  const m = useMenu();
  const nombre = usuario?.nombreCompleto || 'Usuario';
  const lado = clases.collapsed && !movil ? 'derecha' : 'arriba';
  return (
    <>
      <button
        ref={m.ancla}
        type="button"
        className="eco-cuenta-fila"
        aria-haspopup="menu"
        aria-expanded={m.abierto}
        title={`${nombre} — ${etiquetaRol(usuario?.rol || 'usuario')}`}
        data-tour="menu.perfil"
        onClick={m.alternar}
      >
        <Burbuja nombre={nombre} foto={foto} />
        <span className="eco-cuenta-fila__txt">
          <b>{nombre}</b>
          <small>{etiquetaRol(usuario?.rol || 'usuario')} · En línea</small>
        </span>
        <span className="eco-cuenta-fila__mas" aria-hidden="true">
          <Icono n="chevrons-up-down" />
        </span>
      </button>
      {m.abierto && <MenuCuenta ancla={m.ancla} lado={lado} cerrar={m.cerrar} />}
    </>
  );
}
