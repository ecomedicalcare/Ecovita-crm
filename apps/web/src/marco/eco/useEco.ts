import { useCallback, useRef, useState } from 'react';
import { ECO_IA_HILO, type ElegirEco, type HacerEco, type HechoEco, type PreguntarEco, type PreguntarIaEco, type RespuestaEco, type TemaEco, type TurnoHiloEco } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from './api';
import { contesta, contextoDe } from './contexto';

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
  /** eco-7b · La imagen que creó la IA, o por qué no se pudo. Solo en memoria. */
  imagen?: string;
  fallaImagen?: string;
}

/** Lo hablado con la IA, para que recuerde. Lo que contestó Ecognia no va: puede traer cifras o pacientes. */
function hiloDe(turnos: readonly Turno[]): TurnoHiloEco[] {
  return turnos.flatMap((t): TurnoHiloEco[] => {
    const r = t.respuesta;
    if (!('ia' in t.pedido) || !r) return [];
    const dijo = r.ia !== 'texto' ? (r.plan ? `<ecognia>${r.plan}</ecognia>` : '(Esto lo contestó Ecognia con sus propios datos.)')
      : [r.texto, r.documento && `<documento titulo="${r.documento.titulo}">\n${r.documento.contenido}\n</documento>`, r.imagen && `<imagen forma="${r.imagen.forma}">${r.imagen.descripcion}</imagen>`].filter(Boolean).join('\n\n');
    return [{ rol: 'user', texto: t.pedido.ia.texto }, { rol: 'assistant', texto: dijo.slice(0, 20_000) }];
  }).slice(-ECO_IA_HILO.turnos);
}

const NADA: HechoEco = { texto: 'Está bien, no hice nada.', accion: null, deshacer: null };

/** La conversación con Eco. Solo en memoria: nunca en el navegador, por los datos de pacientes. */
export function useEco(pagina: string) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  /** eco-7b · A quién se le escribe: a Eco (sin costo) o a la IA de pago. */
  const [modo, setModo] = useState<'eco' | 'ia'>('eco');
  const sig = useRef(0), previos = useRef(turnos);
  previos.current = turnos;
  const poner = useCallback((id: number, c: Partial<Turno>) => setTurnos((x) => x.map((t) => (t.id === id ? { ...t, ...c } : t))), []);

  const pintar = useCallback(async (id: number, i: NonNullable<RespuestaEco['imagen']>) => {
    poner(id, { fallaImagen: undefined });
    try { poner(id, { imagen: await api.imagen(i) }); }
    catch (e) { poner(id, { fallaImagen: (e as Error).message || 'No se pudo crear la imagen.' }); }
  }, [poner]);

  const pedir = useCallback(
    async (id: number, pedido: Turno['pedido']) => {
      try {
        let respuesta = await ('ia' in pedido ? api.preguntarIa(pedido.ia) : api.preguntar(pedido));
        // eco-18: lo que Eco no entendió pasa a la IA; si ella no puede (tope, sin conexión), vale lo de Eco
        if (respuesta.aIa && 'texto' in pedido) {
          const ia: PreguntarIaEco = { texto: pedido.texto, pagina, turno: respuesta.turno, hilo: hiloDe(previos.current.filter((t) => t.id < id)) };
          const r = await api.preguntarIa(ia).catch(() => null);
          if (r) { respuesta = r; poner(id, { pedido: { ia }, aIa: true }); }
        }
        poner(id, { respuesta });
        if (respuesta.imagen) void pintar(id, respuesta.imagen);
      } catch (e) {
        poner(id, { error: (e as Error).message || 'No se pudo preguntar.' });
      }
    },
    [poner, pintar, pagina],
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
  /** `hablado`: lo dijo con el micrófono. */
  const escribir = (texto: string, hablado = false) => {
    const u = turnos.at(-1);
    if (u?.haciendo) return void toast('info', 'Un momento, lo estoy haciendo.');
    if (u?.respuesta?.propuesta && !u.hecho) {
      const c = contesta(texto, hablado);
      if (c === 'casi') return void toast('info', 'Di «sí, hazlo» o toca el botón.');
      if (c) return c === 'si' ? hazlo(u) : dejalo(u);
    }
    if (modo === 'ia') return agregar(texto, '', { ia: { texto, pagina, hilo: hiloDe(turnos) } });
    agregar(texto, texto, { texto, pagina, contexto: contextoDe(turnos) });
  };

  return {
    turnos, modo, setModo,
    pensando: turnos.some((t) => !t.respuesta && !t.error),
    escribir, hazlo, dejalo,
    /** eco-10 · La pregunta que trae el globito: siempre a Eco, nunca a la IA de pago. */
    consultar: (texto: string) => { setModo('eco'); agregar(texto, texto, { texto, pagina }); },
    deshacer: (t: Turno) => { if (t.hecho?.deshacer) void correr(t, { deshacer: t.hecho.deshacer }); },
    elegir: (e: ElegirEco) => agregar(e.txt, '', { pedido: e.pedido, pagina }),
    /** eco-7 · Lo que Eco no supo, a la IA de pago. */
    aLaIa: (t: Turno) => { poner(t.id, { aIa: true }); setModo('ia'); agregar(t.escrita, '', { ia: { texto: t.escrita, pagina, turno: t.respuesta?.turno ?? null, hilo: hiloDe(turnos) } }); },
    crearImagen: (t: Turno) => { if (t.respuesta?.imagen) void pintar(t.id, t.respuesta.imagen); },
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
