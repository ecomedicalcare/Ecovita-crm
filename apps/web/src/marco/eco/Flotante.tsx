import { useEffect } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { abrirEco } from './abrir';
import { Globo } from './Globo';
import { useNombreEco, useViveEn } from './identidad';
import { useMio, useTraje } from './traje';
import { prepararVoz } from './voz';
import { vozApagada } from './voz/encendida';

/**
 * eco-10 (Carlos, 26-dic-2026) · La esfera abajo a la derecha, en los equipos que se eligieron en Configuraciones, y su
 * globito. `data-eco-abajo` le dice a la página que está, para que deje sitio (tokens-eco.css).
 */
export function Flotante({ conGlobo }: { conGlobo: boolean }) {
  const nombre = useNombreEco(), abajo = useViveEn('abajo');
  useTraje();
  // La voz viene encendida (eco-15) y Safari solo deja sonar lo que empezó con un toque: este aviso llega dentro del que abre a Eco
  const uid = useAuth().usuario?.id ?? 0, { callada } = useMio();
  useEffect(() => {
    const al = () => { if (!callada && !vozApagada(uid)) prepararVoz(); };
    window.addEventListener('eco:asistente', al);
    return () => window.removeEventListener('eco:asistente', al);
  }, [uid, callada]);
  useEffect(() => {
    if (!abajo) return;
    const h = document.documentElement;
    h.dataset.ecoAbajo = '';
    return () => { delete h.dataset.ecoAbajo; };
  }, [abajo]);
  return (
    <>
      {abajo && (
        <button type="button" title={`Preguntarle a ${nombre}`} aria-label={`Preguntarle a ${nombre}`} aria-haspopup="dialog" onClick={abrirEco}
          className="eco-boton eco-flotante eco-lado fixed grid cursor-pointer place-items-center rounded-full bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:hidden">
          <span aria-hidden="true" className="eco-orbe eco-lado-orbe relative block animable:animate-eco-flota"><i className="eco-orbe-luz absolute inset-0 animable:animate-eco-orbe" /></span>
        </button>
      )}
      {conGlobo && <Globo />}
    </>
  );
}
