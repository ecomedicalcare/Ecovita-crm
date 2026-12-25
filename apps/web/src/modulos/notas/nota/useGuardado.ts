import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { GuardarNota } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { ErrorApi } from '@/lib/api';
import * as api from './api';

/**
 * Guardar el borrador de la nota (25-dic-2026): un guardado a la vez (dos Ctrl+S en una nota nueva creaban dos borradores),
 * lo que se escribe mientras se guarda queda pendiente, el autoguardado reintenta si falló y, si otra persona guardó la
 * misma nota, pregunta antes de reemplazar lo suyo. Con cambios sin guardar, salir pregunta.
 */
export type EstadoGuardado = 'nueva' | 'guardado' | 'sucio' | 'guardando' | 'error';
const ahora = () => new Date().toTimeString().slice(0, 5);
const AUTO_MS = 45_000;

export function useGuardado(inicial: { id: number; version?: string }, pedido: () => Omit<GuardarNota, 'id' | 'version'>, revisar: () => string | null, creada: (codigo: string) => void) {
  const [id, setId] = useState(inicial.id), [estado, setEstado] = useState<EstadoGuardado>(inicial.id ? 'guardado' : 'nueva'), [hora, setHora] = useState(''), [manual, setManual] = useState(false);
  const [pendiente, setPendiente] = useState(false); // hay algo escrito que no está en la base
  const idRef = useRef(inicial.id), version = useRef(inicial.version), cambios = useRef(0), guardados = useRef(0), vuelo = useRef<Promise<number | null> | null>(null), ultimoError = useRef('');
  const fn = useRef({ pedido, revisar, creada }); fn.current = { pedido, revisar, creada };
  useSalirSinGuardar(pendiente);

  const tocar = useCallback(() => { cambios.current++; setPendiente(true); setEstado((e) => (e === 'guardando' ? e : 'sucio')); }, []);

  const enviar = async (auto: boolean, encima = false): Promise<number | null> => {
    const desde = cambios.current;
    setEstado('guardando');
    try {
      const mal = fn.current.revisar();
      if (mal) throw new Error(mal);
      const r = await api.guardar({ ...fn.current.pedido(), id: idRef.current, version: encima ? undefined : version.current });
      version.current = r.version; guardados.current = desde; ultimoError.current = '';
      if (!idRef.current) { idRef.current = r.id; setId(r.id); fn.current.creada(r.codigo); window.history.replaceState(window.history.state, '', api.rutas.nota(r.id)); }
      const limpio = cambios.current === desde;
      setHora(ahora()); setPendiente(!limpio); setEstado(limpio ? 'guardado' : 'sucio');
      if (!auto) toast('ok', r.msg);
      return r.id;
    } catch (e) {
      setEstado('error'); setPendiente(true);
      const m = (e as Error).message;
      if (e instanceof ErrorApi && e.codigo === 'cambio_ajeno') {
        const c = await confirmar({ title: 'Otra persona guardó esta nota', icon: 'warning', text: 'Cambió mientras la editabas. Si guardas encima, lo tuyo reemplaza lo suyo.', confirmButtonText: 'Guardar encima', cancelButtonText: 'Seguir editando' });
        return c.isConfirmed ? enviar(auto, true) : null;
      }
      if (!auto || m !== ultimoError.current) toast('error', m); // el autoguardado no repite el mismo aviso
      ultimoError.current = m;
      return null;
    }
  };
  /** Devuelve el id de la nota con todo lo escrito guardado, o null si no se pudo. */
  const guardar = async (auto = false): Promise<number | null> => {
    if (vuelo.current) { await vuelo.current; if (cambios.current === guardados.current) return idRef.current || null; if (vuelo.current) return vuelo.current; }
    if (!auto) setManual(true);
    vuelo.current = enviar(auto).finally(() => { vuelo.current = null; setManual(false); });
    return vuelo.current;
  };
  const ref = useRef(guardar); ref.current = guardar;
  useEffect(() => { // autoguardado en borradores ya creados; si falló, lo intenta otra vez
    if ((estado !== 'sucio' && estado !== 'error') || !id) return;
    const t = window.setTimeout(() => void ref.current(true), AUTO_MS); return () => window.clearTimeout(t);
  }, [estado, id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void ref.current(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  /** Ya firmada: antes de navegar no queda nada que preguntar. */
  const cerrar = () => flushSync(() => { setPendiente(false); setEstado('guardado'); });
  return { id, estado, hora, manual, tocar, guardar, cerrar };
}
