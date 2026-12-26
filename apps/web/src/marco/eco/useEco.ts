import { useCallback, useRef, useState } from 'react';
import type { ElegirEco, HacerEco, HechoEco, PreguntarEco, PreguntarIaEco, RespuestaEco, TemaEco } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from './api';

/** Un turno de la conversación: lo que se preguntó y lo que contestó Eco (o el error, con su reintento). */
export interface Turno {
  id: number;
  pregunta: string;
  /** Lo que escribió la persona (si tocó un botón, la pregunta de la que salió): se manda si dice que no le sirvió. */
  escrita: string;
  pedido: PreguntarEco | { ia: PreguntarIaEco };
  respuesta: RespuestaEco | null;
  error: string | null;
  opinion: boolean | null;
  /** eco-6 · Lo que pasó con lo que Eco propuso. */
  haciendo?: boolean;
  hecho?: HechoEco | null;
  falla?: string;
  /** eco-7 · Ya se le preguntó a la IA de pago. */
  aIa?: boolean;
}

/** «Sí, hazlo» y «no» también se pueden escribir, pero solo contestan a una propuesta que está esperando. */
const SI = /^(si|si,? hazlo|hazlo|dale|ok|confirmo|adelante)[.!]*$/, NO = /^(no|no,? dejalo|dejalo|cancela|no lo hagas)[.!]*$/;
const NADA: HechoEco = { texto: 'Está bien, no hice nada.', accion: null, deshacer: null };

/** La conversación con Eco. Solo en memoria: nunca en el navegador, por los datos de pacientes. */
export function useEco(pagina: string) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const sig = useRef(0);
  const poner = useCallback((id: number, c: Partial<Turno>) => setTurnos((x) => x.map((t) => (t.id === id ? { ...t, ...c } : t))), []);

  const pedir = useCallback(
    async (id: number, pedido: Turno['pedido']) => {
      try {
        poner(id, { respuesta: await ('ia' in pedido ? api.preguntarIa(pedido.ia) : api.preguntar(pedido)) });
      } catch (e) {
        poner(id, { error: (e as Error).message || 'No se pudo preguntar.' });
      }
    },
    [poner],
  );
  const agregar = (pregunta: string, escrita: string, pedido: Turno['pedido']) => {
    const id = ++sig.current;
    setTurnos((x) => [...x, { id, pregunta, escrita, pedido, respuesta: null, error: null, opinion: null }]);
    void pedir(id, pedido);
  };

  const correr = async (t: Turno, que: HacerEco) => {
    if (t.haciendo) return;
    poner(t.id, { haciendo: true, falla: '' });
    try { poner(t.id, { hecho: await api.hacer(que), haciendo: false }); }
    catch (e) { poner(t.id, { haciendo: false, falla: (e as Error).message || 'No se pudo hacer. Inténtalo otra vez.' }); }
  };
  const hazlo = (t: Turno) => { const p = t.respuesta?.propuesta; if (p && !t.hecho) void correr(t, { pedido: p.pedido }); };
  const dejalo = (t: Turno) => poner(t.id, { hecho: NADA, falla: '' });
  const escribir = (texto: string) => {
    const u = turnos.at(-1), n = texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
    if (u?.respuesta?.propuesta && !u.hecho) { if (SI.test(n)) return hazlo(u); if (NO.test(n)) return dejalo(u); }
    agregar(texto, texto, { texto, pagina });
  };

  return {
    turnos,
    pensando: turnos.some((t) => !t.respuesta && !t.error),
    escribir, hazlo, dejalo,
    deshacer: (t: Turno) => { if (t.hecho?.deshacer) void correr(t, { deshacer: t.hecho.deshacer }); },
    elegir: (e: ElegirEco) => agregar(e.txt, '', { pedido: e.pedido, pagina }),
    /** eco-7 · Lo que Eco no supo, a la IA de pago. */
    aLaIa: (t: Turno) => { poner(t.id, { aIa: true }); agregar(t.escrita, '', { ia: { texto: t.escrita, pagina, turno: t.respuesta?.turno ?? null } }); },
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
