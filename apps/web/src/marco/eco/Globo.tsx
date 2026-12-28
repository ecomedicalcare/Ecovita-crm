import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DichoGlobo } from '@ecovita/shared';
import { Icono } from '@/kit';
import { abrirEco, pedirEco } from './abrir';
import { useNombreEco } from './identidad';
import { OndasBoton } from './OndasBoton';
import { botonDe, useGlobo } from './useGlobo';

const TEXTO = 'm-0 min-w-0 flex-1 py-4 pl-4 text-left text-sm leading-snug font-medium text-pretty break-words';

/** Los de la clínica que ya se anunciaron en esta visita. */
const anunciados = new Set<string>();

/**
 * eco-10 (Carlos, 26-dic-2026) · Lo que Eco dice en su globito, como en el CRM anterior: sale junto a la esfera, abajo o en la
 * cabecera, y al tocarlo hace lo que ofrece. No mueve el foco ni lo lee solo un lector de pantalla: es una invitación, no un aviso.
 * Lo que escribió la clínica sí se anuncia, una sola vez.
 */
export function Globo() {
  const nombre = useNombreEco(), { dicho, soltar, callar } = useGlobo(), caja = useRef<HTMLElement>(null), [anuncio, setAnuncio] = useState('');
  const ancla = dicho?.ancla, id = dicho?.d.id;
  useLayoutEffect(() => {
    if (!ancla) return;
    const poner = () => {
      const r = botonDe(ancla)?.getBoundingClientRect(), c = caja.current;
      if (!r || !c) return;
      // El ancho donde se apoya `right`: con el scroll escondido del kit no siempre es el de la ventana
      const W = c.offsetLeft + c.offsetWidth + parseFloat(getComputedStyle(c).right), centro = W - r.left - r.width / 2;
      // Un celular acostado no tiene alto para ponerlo encima: va a la izquierda de la esfera
      const alLado = ancla === 'abajo' && r.top < c.offsetHeight + 16;
      const der = alLado ? W - r.left + 8 : Math.max(8, Math.min(ancla === 'abajo' ? W - r.right : centro - 28, W - c.offsetWidth - 8));
      c.toggleAttribute('data-lado', alLado);
      c.style.setProperty('--eco-der', `${der}px`);
      c.style.setProperty('--eco-pico', `${centro - der}px`);
      c.style.setProperty('--eco-alto', alLado ? `${Math.max(8, Math.min(innerHeight - r.bottom, innerHeight - c.offsetHeight - 8))}px` : ancla === 'abajo' ? `${innerHeight - r.top + 8}px` : `${r.bottom + 8}px`);
    };
    poner();
    window.addEventListener('resize', poner);
    window.addEventListener('scroll', poner, { passive: true });
    return () => { window.removeEventListener('resize', poner); window.removeEventListener('scroll', poner); };
  }, [ancla, id]);
  useEffect(() => {
    if (dicho?.d.de !== 'clinica' || anunciados.has(dicho.d.id)) return;
    anunciados.add(dicho.d.id);
    setAnuncio(dicho.d.texto);
  }, [dicho]);
  // La región va siempre puesta: un lector de pantalla solo anuncia lo que cambia dentro de una que ya conocía
  const voz = <p className="sr-only" aria-live="polite">{anuncio}</p>;
  if (!dicho) return voz;

  const { d } = dicho;
  const tocar = (x: DichoGlobo) => {
    const a = x.accion;
    soltar();
    if (a.tipo === 'pregunta') pedirEco({ pregunta: a.texto });
    else if (a.tipo === 'recorrido') pedirEco({ recorrido: a.clave });
    else abrirEco();
  };
  const cerrar = () => { const b = botonDe(dicho.ancla); callar(); b?.focus({ preventScroll: true }); };
  return (<>{voz}
    <OndasBoton boton={() => botonDe(dicho.ancla)} />
    <aside key={d.id} ref={caja} aria-label={`Mensaje de ${nombre}`} data-ancla={dicho.ancla}
      className="eco-globo fixed flex items-start gap-2 rounded-2xl border border-border bg-popover text-popover-foreground shadow-lg animable:animate-eco-globo print:hidden">
      {d.accion.tipo === 'nada' ? <p className={TEXTO}>{d.texto}</p> : <button type="button" onClick={() => tocar(d)} className={`${TEXTO} cursor-pointer rounded-l-2xl bg-transparent hover:text-primary focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-12`}>{d.texto}</button>}
      <button type="button" title="Cerrar. Vuelve en 15 minutos" aria-label="Cerrar el mensaje por 15 minutos" onClick={cerrar}
        className="grid size-10 flex-none cursor-pointer place-items-center rounded-2xl bg-transparent text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-12"><Icono n="x" className="size-4" /></button>
    </aside>
  </>);
}
