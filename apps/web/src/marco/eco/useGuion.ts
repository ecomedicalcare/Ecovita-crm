import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/kit';
import { sinMovimiento } from './escena';
import type { ModoEsfera } from './esfera';
import { callar, leer, vozLocal } from './voz';

const PASO = 110;
/**
 * Lo que Eco dice: la frase aparece palabra por palabra mientras la esfera habla y, si la persona encendió la voz, se lee
 * con la del equipo. `modo` mueve la esfera y da el estado escrito («Hablando», «Buscando», «Listo»).
 */
export function useGuion(alCambiar: (m: ModoEsfera) => void, voz: boolean, setVoz: (v: boolean) => void) {
  const [frase, setFrase] = useState(''), [dichas, setDichas] = useState(0), [modo, setModo] = useState<ModoEsfera>('reposo');
  const turno = useRef(0), reloj = useRef(0), avisar = useRef(alCambiar);
  avisar.current = alCambiar;
  const poner = useCallback((m: ModoEsfera) => { setModo(m); avisar.current(m); }, []);
  const parar = useCallback(() => { turno.current++; clearInterval(reloj.current); callar(); }, []);
  useEffect(() => parar, [parar]);

  const decir = useCallback((texto: string, conVoz: boolean, enPantalla = true) => {
    parar();
    const id = turno.current, palabras = texto.split(' ').length;
    const acabar = () => { if (id === turno.current) poner('reposo'); };
    poner('habla');
    if (enPantalla) { setFrase(texto); setDichas(sinMovimiento() ? palabras : 0); }
    if (conVoz) leer(texto, acabar);
    let van = 0;
    reloj.current = window.setInterval(() => {
      if (enPantalla) setDichas((x) => Math.max(x, van + 1));
      if (++van < palabras) return;
      clearInterval(reloj.current);
      if (!conVoz) acabar();
    }, PASO);
  }, [parar, poner]);

  return {
    frase, dichas, modo, decir,
    pensar: useCallback(() => { parar(); poner('piensa'); }, [parar, poner]),
    reposar: useCallback(() => { parar(); poner('reposo'); setDichas(Infinity); }, [parar, poner]),
    /** Enciende o apaga la voz; devuelve si quedó encendida. */
    alternarVoz: () => {
      if (voz) { callar(); setVoz(false); poner('reposo'); return false; }
      if (!vozLocal()) { toast('error', 'Este equipo no tiene una voz en español instalada. Eco sigue por escrito.'); return false; }
      setVoz(true);
      return true;
    },
  };
}
