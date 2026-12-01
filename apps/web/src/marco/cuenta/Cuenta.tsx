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
      <button
        ref={m.ancla}
        type="button"
        className="eco-cuenta-btn group/cta relative m-0 cursor-pointer rounded-full border-0 bg-transparent p-0.75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring animable:transition-transform animable:duration-200 animable:ease-rebote animable:hover:scale-105 animable:active:scale-96 xxs:size-8.5 aria-expanded:[&_.eco-burbuja]:ring-primary/45"
        aria-haspopup="menu" aria-expanded={m.abierto} aria-label={`Tu cuenta: ${nombre}`} title={nombre} onClick={m.alternar}>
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
        className="eco-cuenta-fila mt-2 mb-2.5 flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl border-0 bg-transparent px-2 py-1.75 text-left text-inherit transition-colors duration-200 hover:bg-barra/7 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-expanded:bg-barra/7 md:in-[.collapsed]:justify-center md:in-[.collapsed]:px-0 md:in-[.collapsed]:py-1.5"
        aria-haspopup="menu"
        aria-expanded={m.abierto}
        title={`${nombre} — ${etiquetaRol(usuario?.rol || 'usuario')}`}
        data-tour="menu.perfil"
        onClick={m.alternar}
      >
        <Burbuja nombre={nombre} foto={foto} tamano="size-8 text-xs" />
        <span className="grid min-w-0 flex-1 leading-tight md:in-[.collapsed]:hidden">
          <b className="truncate text-xs font-semibold text-barra/92">{nombre}</b>
          <small className="truncate text-2xs text-barra/50">{etiquetaRol(usuario?.rol || 'usuario')} · En línea</small>
        </span>
        <span className="shrink-0 text-barra/45 md:in-[.collapsed]:hidden [&_svg]:size-4" aria-hidden="true">
          <Icono n="chevrons-up-down" />
        </span>
      </button>
      {m.abierto && <MenuCuenta ancla={m.ancla} lado={lado} cerrar={m.cerrar} />}
    </>
  );
}
