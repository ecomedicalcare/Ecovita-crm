import { useCallback, useRef, useState } from 'react';
import type { PreguntarEco, RespuestaEco, TemaEco } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from './api';

/** Un turno de la conversación: lo que se preguntó y lo que contestó Eco (o el error, con su reintento). */
export interface Turno {
  id: number;
  pregunta: string;
  /** Lo que escribió la persona (si tocó un botón, la pregunta de la que salió): se manda si dice que no le sirvió. */
  escrita: string;
  pedido: PreguntarEco;
  respuesta: RespuestaEco | null;
  error: string | null;
  opinion: boolean | null;
}

/** La conversación con Eco. Solo en memoria: nunca en el navegador, por los datos de pacientes. */
export function useEco(pagina: string) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const sig = useRef(0);
  const poner = useCallback((id: number, c: Partial<Turno>) => setTurnos((x) => x.map((t) => (t.id === id ? { ...t, ...c } : t))), []);

  const pedir = useCallback(
    async (id: number, pedido: PreguntarEco) => {
      try {
        poner(id, { respuesta: await api.preguntar(pedido) });
      } catch (e) {
        poner(id, { error: (e as Error).message || 'No se pudo preguntar.' });
      }
    },
    [poner],
  );
  const agregar = (pregunta: string, escrita: string, pedido: PreguntarEco) => {
    const id = ++sig.current;
    setTurnos((x) => [...x, { id, pregunta, escrita, pedido, respuesta: null, error: null, opinion: null }]);
    void pedir(id, pedido);
  };

  return {
    turnos,
    pensando: turnos.some((t) => !t.respuesta && !t.error),
    escribir: (texto: string) => agregar(texto, texto, { texto, pagina }),
    /** Tocar un tema. `de` = el turno que lo ofreció al dudar: así se sabe qué quería decir esa pregunta. */
    tocar: (tema: TemaEco, de?: Turno) => {
      const eligio = de?.respuesta && de.respuesta.resultado === 'opciones' ? de : undefined;
      agregar(tema.titulo, eligio?.escrita ?? '', { tema: tema.id, turno: eligio?.respuesta?.turno ?? null, pagina });
    },
    reintentar: (t: Turno) => {
      poner(t.id, { error: null });
      void pedir(t.id, t.pedido);
    },
    opinar: (t: Turno, sirvio: boolean) => {
      if (!t.respuesta?.turno) return;
      poner(t.id, { opinion: sirvio });
      // Si no se pudo guardar, la opinión vuelve a quedar por dar
      api.opinar(t.respuesta.turno, sirvio, sirvio ? '' : t.escrita).catch(() => { poner(t.id, { opinion: null }); toast('error', 'No se guardó tu respuesta. Tócala otra vez.'); });
    },
    limpiar: () => setTurnos([]),
  };
}
