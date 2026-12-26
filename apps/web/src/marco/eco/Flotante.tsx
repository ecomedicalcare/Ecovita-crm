import { useEffect } from 'react';
import { EQUIPOS_ECO } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { abrirEco } from './abrir';
import { Globo } from './Globo';
import { useNombreEco, useSitioEco, viveEn } from './identidad';

/**
 * eco-10 (Carlos, 26-dic-2026) · La esfera abajo a la derecha, en los equipos que se eligieron en Configuraciones, y su
 * globito. `data-eco-abajo` le dice a la página en cuáles está, para que deje sitio (tokens-eco.css).
 */
export function Flotante({ conGlobo }: { conGlobo: boolean }) {
  const nombre = useNombreEco(), sitio = useSitioEco(), donde = EQUIPOS_ECO.filter((e) => viveEn(sitio, 'abajo', e)), marca = donde.join(' ');
  useEffect(() => {
    const h = document.documentElement;
    h.dataset.ecoAbajo = marca;
    return () => { delete h.dataset.ecoAbajo; };
  }, [marca]);
  return (
    <>
      {donde.length > 0 && (
        <button type="button" title={`Preguntarle a ${nombre}`} aria-label={`Preguntarle a ${nombre}`} aria-haspopup="dialog" onClick={abrirEco}
          className={cn('eco-boton eco-flotante fixed grid size-14 cursor-pointer place-items-center rounded-full bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:hidden',
            !donde.includes('celular') && 'max-md:hidden', !donde.includes('tablet') && 'md:max-xl:hidden', !donde.includes('computadora') && 'xl:hidden')}>
          <span aria-hidden="true" className="eco-orbe relative block size-12"><i className="eco-orbe-luz absolute inset-0 animable:animate-eco-orbe" /></span>
        </button>
      )}
      {conGlobo && <Globo />}
    </>
  );
}
