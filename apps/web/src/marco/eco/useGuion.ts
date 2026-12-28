import { useCallback, useEffect, useRef, useState } from 'react';
import { sinMovimiento } from './escena';
import type { ModoEsfera } from './esfera';
import { callar, leer, prepararVoz, type Dicho } from './voz';

const PASO = 110;
/**
 * Lo que Eco dice: la frase aparece palabra por palabra mientras la esfera habla y, salvo que la persona apague la voz, se lee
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

  const decir = useCallback((que: string | Dicho, conVoz: boolean, enPantalla = true) => {
    if (oyendo.current) { if (enPantalla) { setFrase(typeof que === 'string' ? que : que.texto); setDichas(Infinity); } return; }
    parar();
    const d = typeof que === 'string' ? { texto: que } : que, { texto } = d, id = turno.current, palabras = texto.split(' ').length;
    const acabar = () => { if (id === turno.current) poner('reposo'); };
    poner('habla');
    if (enPantalla) { setFrase(texto); setDichas(sinMovimiento() ? palabras : 0); }
    if (conVoz) { void leer(d, acabar, pidio.current); pidio.current = false; }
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
