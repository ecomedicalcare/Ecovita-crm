import { useCallback, useEffect, useRef, useState } from 'react';
import { calentarOido, dejarDeBajar, entender, faltaBajar, preparar, useCarga } from './index';
import { grabar, type Grabacion } from './microfono';

/** `bajar`: la primera vez en este equipo, se pregunta antes de gastar los datos de la persona. */
export type FaseOido = 'reposo' | 'bajar' | 'permiso' | 'escucha' | 'entiende';
const motivo = (e: unknown) => {
  const n = (e as { name?: string }).name;
  if (n === 'NotAllowedError') return 'No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.';
  if (n === 'NotFoundError') return 'Este equipo no tiene micrófono.';
  if (n === 'NotReadableError') return 'Otro programa está usando el micrófono. Ciérralo e inténtalo otra vez.';
  return 'No pude entenderte en este equipo. Escribe tu pregunta.';
};

/** eco-13 · El micrófono de Eco: pide permiso, escucha hasta que la persona se calla y devuelve lo que dijo. */
export function useOido({ alOir, alCambiar, alNivel }: { alOir: (texto: string) => void; alCambiar: (f: FaseOido) => void; alNivel: (n: number) => void }) {
  const [fase, setFase] = useState<FaseOido>('reposo'), [aviso, setAviso] = useState(''), [mb, setMb] = useState(0), carga = useCarga();
  const turno = useRef(0), graba = useRef<Grabacion | null>(null), manda = useRef({ alOir, alCambiar, alNivel });
  manda.current = { alOir, alCambiar, alNivel };
  const poner = useCallback((f: FaseOido) => { setFase(f); manda.current.alCambiar(f); }, []);
  const soltar = useCallback(() => { turno.current++; graba.current?.cancelar(); graba.current = null; }, []);
  // Al cerrar a Eco, el micrófono se apaga
  useEffect(() => soltar, [soltar]);
  // Y también al usar cualquier otra cosa: cambiar de vista, tocar una pregunta, «Sí, hazlo»…
  useEffect(() => {
    if (fase === 'reposo' || fase === 'bajar') return;
    const otro = (e: Event) => { const b = (e.target as Element).closest?.('button, a, label, [role=radio]'); if (b && !b.closest('[data-oido]')) { soltar(); poner('reposo'); } };
    document.addEventListener('click', otro, true);
    return () => document.removeEventListener('click', otro, true);
  }, [fase, soltar, poner]);

  const escuchar = async () => {
    const id = ++turno.current, vale = () => id === turno.current;
    setAviso(''); poner('permiso');
    try {
      const falta = await faltaBajar();
      if (!vale()) return;
      if (falta) { setMb(falta); return poner('bajar'); }
      const g = await grabar((n) => { if (vale()) manda.current.alNivel(n); });
      if (!vale()) return g.cancelar();
      graba.current = g; poner('escucha'); calentarOido();
      const muestras = await g.fin;
      if (!vale()) return;
      graba.current = null;
      if (!muestras) { setAviso('No te oí. Acércate al micrófono e inténtalo otra vez.'); return poner('reposo'); }
      poner('entiende');
      const texto = await entender(muestras);
      if (!vale()) return;
      poner('reposo');
      if (/\p{L}|\d/u.test(texto)) manda.current.alOir(texto); else setAviso('No te entendí. Dilo otra vez, un poco más despacio.');
    } catch (e) { if (vale()) { graba.current = null; setAviso(motivo(e)); poner('reposo'); } }
  };

  return {
    fase, aviso, mb, carga,
    /** Un toque empieza; otro, mientras escucha, termina y manda lo dicho. */
    tocar: () => { if (fase === 'escucha') graba.current?.terminar(); else if (fase === 'reposo') void escuchar(); },
    cancelar: () => { soltar(); setAviso(''); if (fase !== 'reposo') poner('reposo'); },
    bajar: async () => {
      poner('reposo');
      try { setAviso((await preparar()) ? 'Listo. Toca el micrófono y háblame.' : 'Listo, háblame. Este navegador no pudo guardarlo: habrá que descargarlo otra vez al recargar.'); }
      catch (e) { setAviso((e as Error).message === 'cancelado' ? '' : 'No se pudo descargar. Revisa tu internet e inténtalo otra vez.'); }
    },
    dejarDeBajar,
  };
}
