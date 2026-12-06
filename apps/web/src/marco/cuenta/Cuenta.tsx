import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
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
