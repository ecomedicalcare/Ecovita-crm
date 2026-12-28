import { useCallback, useEffect, useRef, useState } from 'react';
import { sinMovimiento } from './escena';
import type { ModoEsfera } from './esfera';
import { avance } from './voz/avance';
import { callar, leer, prepararVoz, type Dicho } from './voz';

const PASO = 110;
/** Lo que se espera a que empiece la voz antes de escribir sin ella. */
const ESPERA_VOZ = 2000;
/** Entre una frase y la siguiente el equipo puede tardar en prepararla: el texto la espera, para no adelantarse a la voz. */
const ESPERA_FRASE = 9000;
/**
 * Lo que Eco dice: la frase se escribe palabra por palabra al paso de la voz (eco-17) y, salvo que la persona apague la voz, se lee
 * con la elegida en Configuraciones. `modo` mueve la esfera y da el estado escrito («Hablando», «Buscando», «Escuchando», «Listo»).
 */
export function useGuion(alCambiar: (m: ModoEsfera) => void, voz: boolean, setVoz: (v: boolean) => void) {
  const [frase, setFrase] = useState(''), [dichas, setDichas] = useState(0), [modo, setModo] = useState<ModoEsfera>('reposo');
  /** eco-13 · Con el micrófono abierto Eco no habla: se oiría a sí mismo. */
  const oyendo = useRef(false), pidio = useRef(false);
  const turno = useRef(0), reloj = useRef(0), avisar = useRef(alCambiar);
  avisar.current = alCambiar;
  const poner = useCallback((m: ModoEsfera) => { oyendo.current = m === 'escucha'; setModo(m); avisar.current(m); }, []);
  const parar = useCallback(() => { turno.current++; clearInterval(reloj.current); callar(); }, []);
  useEffect(() => parar, [parar]);
  // Se apagó por otro lado (la persona silenció la voz): lo que suena o venía en camino se corta
  const antes = useRef(voz);
  useEffect(() => { if (antes.current && !voz) { callar(); poner('reposo'); } antes.current = voz; }, [voz, poner]);

  /** `escrito`: lo que se escribe mientras habla; si no es lo mismo que dice (o `false`, nada). */
  const decir = useCallback((que: string | Dicho, conVoz: boolean, escrito: boolean | string = true) => {
    const enPantalla = escrito !== false, letrero = typeof escrito === 'string' ? escrito : typeof que === 'string' ? que : que.texto;
    if (oyendo.current) { if (enPantalla) { setFrase(letrero); setDichas(Infinity); } return; }
    parar();
    const d = typeof que === 'string' ? { texto: que } : que, id = turno.current, palabras = letrero.split(' ').length;
    let suena = conVoz;
    const acabar = () => { if (id === turno.current) { setDichas(Infinity); poner('reposo'); } };
    poner('habla');
    if (enPantalla) { setFrase(letrero); setDichas(sinMovimiento() ? palabras : 0); }
    let van = 0, hasta = performance.now() + ESPERA_VOZ;
    if (conVoz) {
      // Si ninguna voz pudo, se sigue escribiendo a su propio paso
      void leer(d, (leido) => { suena = false; if (leido) { clearInterval(reloj.current); acabar(); } else if (van >= palabras) acabar(); }, pidio.current); pidio.current = false; }
    reloj.current = window.setInterval(() => {
      const va = suena ? avance() : null;
      if (va !== null) { van = Math.max(van, Math.ceil(va * palabras)); hasta = performance.now() + ESPERA_FRASE; }
      else if (suena && performance.now() < hasta) return;
      else van++;
      if (enPantalla) setDichas((x) => Math.max(x, van));
      if (van < palabras) return;
      clearInterval(reloj.current);
      if (!suena) acabar();
    }, PASO);
  }, [parar, poner]);

  return {
    frase, dichas, modo, decir,
    pensar: useCallback(() => { parar(); poner('piensa'); }, [parar, poner]),
    reposar: useCallback(() => { parar(); poner('reposo'); setDichas(Infinity); }, [parar, poner]),
    escuchar: useCallback(() => { parar(); poner('escucha'); setDichas(Infinity); }, [parar, poner]),
    /** Enciende o apaga la voz; devuelve si quedó encendida. */
    alternarVoz: () => {
      if (voz) { callar(); setVoz(false); poner('reposo'); return false; }
      prepararVoz();
      pidio.current = true;
      setVoz(true);
      return true;
    },
  };
}
