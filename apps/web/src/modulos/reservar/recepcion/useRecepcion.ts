import { enIngles, idioma, t } from '../idioma';
import { useRef, useState } from 'react';
import type { ConfigReserva, ContextoRecepcion, RespuestaRecepcion } from '@ecovita/shared';
import { api } from '@/lib/api';

/** eco-8 · La conversación vive solo en esta página: no se guarda en el equipo ni en el servidor. */
export type Turno = { id: number; mio: true; texto: string } | { id: number; mio: false; r: RespuestaRecepcion; error?: boolean; cita?: CitaHecha };
/** Ronda 5: la hora que tocó y la cita que quedó hecha. */
export interface TurnoElegido { item: number; fecha: string; hora: string }
export interface CitaHecha { codigo: string; preparacion: string }
const VACIO: ContextoRecepcion = { item: 0, fecha: '', turno: '' };
const R = '/api/publico/recepcion';

export const enviarMensaje = (d: Record<string, unknown>) =>
  api<{ ok: true; urgente: boolean; texto: string }>(`${R}/mensaje`, { method: 'POST', body: JSON.stringify(d) });

export const enviarCita = (d: Record<string, unknown>) => api<{ ok: true; codigo: string; estado: string }>(`${R}/cita`, { method: 'POST', body: JSON.stringify(d) });

export function useRecepcion(cfg: ConfigReserva) {
  const n = useRef(1);
  const contexto = useRef(VACIO);
  const [ocupada, setOcupada] = useState(false);
  const [turnos, setTurnos] = useState<Turno[]>(() => [
    {
      id: 0,
      mio: false,
      r: {
        // El saludo propio de la clínica está en español: en inglés va el de siempre, traducido
        texto: (!enIngles() && cfg.recepcion?.saludo) || t('¡Hola! Le ayudo a encontrar un turno y a resolver sus dudas sobre los servicios, los precios y el horario. ¿Qué necesita?'),
        opciones: ['Quiero una cita', '¿Qué servicios tienen?', '¿Cuál es su horario?', '¿Con qué seguros trabajan?'].map((o) => t(o)),
        contexto: VACIO,
      },
    },
  ]);
  const agregar = (r: RespuestaRecepcion, error = false, cita?: CitaHecha) => {
    contexto.current = r.contexto;
    setTurnos((t) => [...t, { id: n.current++, mio: false, r, error, cita }]);
  };
  const preguntar = async (texto: string, elige = 0) => {
    if (ocupada || !texto.trim()) return;
    setTurnos((t) => [...t, { id: n.current++, mio: true, texto: texto.trim() }]);
    setOcupada(true);
    try {
      const r = await api<RespuestaRecepcion>(R, { method: 'POST', body: JSON.stringify({ texto: texto.trim(), elige, contexto: contexto.current, idioma: idioma() }) });
      agregar(r);
    } catch (e) {
      agregar({ texto: t((e as Error).message || 'No pude contestar. Revise su conexión e inténtelo de nuevo.'), contacto: true, opciones: elige ? [] : [texto.trim()], contexto: contexto.current }, true);
    } finally {
      setOcupada(false);
    }
  };
  return { turnos, ocupada, preguntar, agregar };
}
export type Conversacion = ReturnType<typeof useRecepcion>;
