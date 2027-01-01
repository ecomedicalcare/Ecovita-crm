import { useCallback, useEffect, useRef, useState } from 'react';
import { escuchar as dictar } from '@/lib/dictado';
import { ErrorApi } from '@/lib/api';
import { anotarFalla, entender, juntar, modoOido, type ModoOido } from './index';
import { grabar } from './microfono';

export type FaseOido = 'reposo' | 'permiso' | 'escucha' | 'entiende';
const DICTA_MS = 25_000, CIERRA_MS = 2000;
const SIN_PERMISO = 'No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.', NO_OI = 'No te oí. Acércate al micrófono e inténtalo otra vez.';
const alGrabar = (e: unknown) => {
  const n = (e as { name?: string }).name;
  if (n === 'NotAllowedError') return SIN_PERMISO;
  if (n === 'NotFoundError') return 'Este equipo no tiene micrófono.';
  if (n === 'NotReadableError') return 'Otro programa está usando el micrófono. Ciérralo e inténtalo otra vez.';
  if (e instanceof ErrorApi && (e.codigo === 'limite' || e.codigo === 'oido_largo')) return e.message;
  // Lo que ya dijo no se puede pasar al dictado: hay que decirlo otra vez
  return modoOido(true) === 'dictado' ? `${e instanceof ErrorApi && e.codigo === 'oido_tope' ? 'Se acabaron los minutos de ElevenLabs de este mes.' : 'No pude entenderte con ElevenLabs.'} Toca el micrófono y dilo otra vez: ahora te entiende el navegador.` : 'No pude entenderte ahora. Inténtalo otra vez o escríbelo.';
};
/** Los códigos del dictado del navegador. */
const AL_DICTAR: Record<string, string> = {
  'not-allowed': SIN_PERMISO, 'no-speech': NO_OI, 'audio-capture': 'Este equipo no tiene micrófono.', network: 'El dictado necesita internet. Revisa tu conexión.',
  'service-not-allowed': 'Este equipo tiene apagado el dictado. Enciéndelo en sus ajustes o escríbelo.', 'language-not-supported': 'Este navegador no entiende español. Escríbelo.',
};
interface Toma { terminar: () => void; cancelar: () => void }

/** eco-13 · El micrófono de Eco: pide permiso, escucha hasta que la persona se calla y devuelve lo que dijo. */
export function useOido({ modo, alOir, alCambiar, alNivel }: { modo: ModoOido | null; alOir: (texto: string) => void; alCambiar: (f: FaseOido) => void; alNivel: (n: number) => void }) {
  const [fase, setFase] = useState<FaseOido>('reposo'), [aviso, setAviso] = useState('');
  const turno = useRef(0), toma = useRef<Toma | null>(null), manda = useRef({ alOir, alCambiar, alNivel });
  manda.current = { alOir, alCambiar, alNivel };
  const poner = useCallback((f: FaseOido) => { setFase(f); manda.current.alCambiar(f); }, []);
  const soltar = useCallback(() => { turno.current++; toma.current?.cancelar(); toma.current = null; }, []);
  // Al cerrar a Eco, el micrófono se apaga
  useEffect(() => soltar, [soltar]);
  // Y también al usar cualquier otra cosa: cambiar de vista, tocar una pregunta, «Sí, hazlo»…
  useEffect(() => {
    if (fase === 'reposo') return;
    const otro = (e: Event) => { const b = (e.target as Element).closest?.('button, a, label, [role=radio]'); if (b && !b.closest('[data-oido]')) { soltar(); poner('reposo'); } };
    document.addEventListener('click', otro, true);
    return () => document.removeEventListener('click', otro, true);
  }, [fase, soltar, poner]);

  const acabar = (texto: string) => {
    poner('reposo');
    if (/\p{L}|\d/u.test(texto)) manda.current.alOir(texto); else setAviso('No te entendí. Dilo otra vez, un poco más despacio.');
  };
  const conNube = async (vale: () => boolean) => {
    try {
      const g = await grabar((n) => { if (vale()) manda.current.alNivel(n); });
      if (!vale()) return g.cancelar();
      toma.current = g; poner('escucha');
      const muestras = await g.fin;
      if (!vale()) return;
      toma.current = null;
      if (!muestras) { setAviso(NO_OI); return poner('reposo'); }
      poner('entiende');
      const texto = await entender(muestras);
      if (vale()) acabar(texto);
    } catch (e) { anotarFalla(e); if (vale()) { toma.current = null; setAviso(alGrabar(e)); poner('reposo'); } }
  };
  const conDictado = (vale: () => boolean) => {
    let dicho = '', reloj: ReturnType<typeof setTimeout> | undefined;
    const fin = (codigo?: string) => {
      clearTimeout(reloj);
      if (!vale()) return;
      turno.current++; toma.current = null;
      // Con un error, lo que llegó está a medias: no se manda
      if (dicho && (!codigo || codigo === 'no-speech')) return acabar(juntar(dicho));
      setAviso(AL_DICTAR[codigo ?? 'no-speech'] ?? 'No pude entenderte ahora. Inténtalo otra vez o escríbelo.'); poner('reposo');
    };
    try {
      const d = dictar((t) => { dicho = t; }, (_, codigo) => fin(codigo), { seguido: false, alEmpezar: () => {
        if (!vale()) return;
        poner('escucha');
        // Algunos navegadores no avisan cuando la persona se calla
        reloj = setTimeout(() => toma.current?.terminar(), DICTA_MS);
      } });
      // Ni cuando terminan: se les da un momento para el texto final y se cierra
      const terminar = () => { clearTimeout(reloj); d.parar(); reloj = setTimeout(() => { d.cancelar(); fin(); }, CIERRA_MS); };
      toma.current = { terminar, cancelar: () => { clearTimeout(reloj); d.cancelar(); } };
    } catch { fin('otro'); }
  };
  const empezar = () => {
    // Se mira otra vez: ElevenLabs pudo fallar desde que se dibujó la pantalla
    const como = modo && modoOido(modo === 'nube'), id = ++turno.current, vale = () => id === turno.current;
    setAviso('');
    if (!como) return;
    poner('permiso');
    if (como === 'nube') void conNube(vale); else conDictado(vale);
  };

  return {
    fase, aviso,
    /** Un toque empieza; otro, mientras escucha, termina y manda lo dicho. */
    tocar: () => { if (fase === 'escucha') toma.current?.terminar(); else if (fase === 'reposo') empezar(); },
    cancelar: () => { soltar(); setAviso(''); if (fase !== 'reposo') poner('reposo'); },
  };
}
